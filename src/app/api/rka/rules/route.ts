import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// In-Memory Fast Cache untuk Master Units & Rules (TTL: 5 Menit)
// Mencegah query 100.000 baris berulang pada setiap pergantian halaman / filter
let cachedUnitsResult: { units: string[]; govUnits: any[] } | null = null;
let cachedUnitsTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const getUnits = searchParams.get('units');
    const forceRefresh = searchParams.get('refresh') === '1';

    const modul = searchParams.get('modul') || 'pengeluaran';

    if (getUnits) {
      const now = Date.now();
      // Gunakan in-memory cache jika masih valid dan tidak dipaksa refresh
      if (!forceRefresh && cachedUnitsResult && (now - cachedUnitsTime) < CACHE_TTL_MS) {
        return NextResponse.json({
          success: true,
          units: cachedUnitsResult.units,
          govUnits: cachedUnitsResult.govUnits,
          cached: true
        });
      }

      // Ambil daftar seluruh unit kerja dari rkat_pengeluaran, rkat_penerimaan, dan master gov_units
      const { data: govUnits } = await supabaseAdmin
        .from('gov_units')
        .select('id, kode_unit, nama_unit, group_org')
        .order('kode_unit', { ascending: true });

      const [{ data: rkatUnits }, { data: rkatPenerimaanUnits }] = await Promise.all([
        supabaseAdmin.from('rkat_pengeluaran').select('unit').limit(100000),
        supabaseAdmin.from('rkat_penerimaan').select('unit_kerja').limit(100000)
      ]);

      const formattedGovUnits = (govUnits || []).map((g: any) => {
        const kode = (g.kode_unit || '').trim();
        const nama = (g.nama_unit || '').trim();
        if (kode && kode !== '--') {
          return `${kode} ${nama}`;
        }
        return nama;
      }).filter(Boolean);

      const combinedUnits = Array.from(new Set([
        ...formattedGovUnits,
        ...(rkatUnits || []).map(r => r.unit?.trim()).filter(Boolean),
        ...(rkatPenerimaanUnits || []).map(r => r.unit_kerja?.trim()).filter(Boolean)
      ])).filter(Boolean).sort();

      // Simpan ke cache
      cachedUnitsResult = { units: combinedUnits, govUnits: govUnits || [] };
      cachedUnitsTime = now;

      return NextResponse.json({ success: true, units: combinedUnits, govUnits: govUnits || [] });
    }

    let query = supabaseAdmin
      .from('rka_rules')
      .select('*')
      .order('priority', { ascending: true });

    if (modul === 'penerimaan') {
      query = query.eq('modul', 'penerimaan');
    } else if (modul === 'all' || modul === 'semua') {
      // Ambil seluruh aturan baik penerimaan maupun pengeluaran
    } else {
      query = query.or('modul.eq.pengeluaran,modul.is.null');
    }

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ success: true, data: data || [] });
  } catch (error: any) {
    console.error('Error fetching rka_rules:', error);
    return NextResponse.json({ success: false, error: error.message, data: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // 1. Bulk TSV Import untuk Rules
    if (body.rawText) {
      const lines = body.rawText.trim().split('\n');
      let startIndex = 0;
      const firstLine = lines[0].toLowerCase();
      if (firstLine.includes('unit') || firstLine.includes('kunci') || firstLine.includes('target') || firstLine.includes('klasifikasi') || firstLine.includes('prioritas')) {
        startIndex = 1;
      }

      const modul = body.modul || 'pengeluaran';
      const rulesToInsert = [];
      for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const cols = line.split('\t').map((c: string) => c.trim().replace(/^"|"$/g, ''));
        
        // Format: Priority, Unit, Akun, KataKunci, TargetField, NilaiKlasifikasi, Keterangan
        const pVal = parseInt(cols[0]) || 99;
        const uVal = cols[1] || '*';
        const aVal = cols[2] || '*';
        const kVal = cols[3] || '';
        const rawTarget = (cols[4] || '').toLowerCase();
        
        // Auto deteksi modul berdasarkan awalan akun: 4* -> penerimaan, 5* -> pengeluaran
        let rowModul = modul;
        if (aVal && aVal.startsWith('4')) rowModul = 'penerimaan';
        else if (aVal && aVal.startsWith('5')) rowModul = 'pengeluaran';

        const targetField = cols[4] ? cols[4].trim().toLowerCase() : (rowModul === 'penerimaan' ? 'format_proposal' : 'laporan_kementerian');
        const nilaiVal = cols[5] || '';
        const ket = cols[6] || '';

        if (kVal && nilaiVal) {
          rulesToInsert.push({
            priority: pVal,
            modul: rowModul,
            unit: uVal,
            akun: aVal,
            kata_kunci: kVal,
            target_field: targetField,
            nilai_klasifikasi: nilaiVal,
            keterangan: ket
          });
        }
      }

      if (rulesToInsert.length === 0) {
        return NextResponse.json({ success: false, error: 'Tidak ada baris aturan valid yang ditemukan. Pastikan format TSV sesuai.' }, { status: 400 });
      }

      const { data, error } = await supabaseAdmin.from('rka_rules').insert(rulesToInsert).select();
      if (error) throw error;
      return NextResponse.json({ success: true, count: rulesToInsert.length, data });
    }

    // 2. Single Rule Insertion
    const { priority, unit, akun, kata_kunci, target_field, nilai_klasifikasi, keterangan } = body;
    let modul = body.modul || 'pengeluaran';
    if (akun && String(akun).trim().startsWith('4')) {
      modul = 'penerimaan';
    } else if (akun && String(akun).trim().startsWith('5')) {
      modul = 'pengeluaran';
    }

    if (!kata_kunci || !nilai_klasifikasi) {
      return NextResponse.json({ success: false, error: 'Kata kunci dan Nilai Klasifikasi wajib diisi' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('rka_rules')
      .insert([{
        priority: parseInt(priority) || 99,
        modul,
        unit: unit || '*',
        akun: akun || '*',
        kata_kunci,
        target_field: target_field || (modul === 'penerimaan' ? 'format_proposal' : 'proposal rkat'),
        nilai_klasifikasi,
        keterangan: keterangan || ''
      }])
      .select();

    if (error) throw error;
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error inserting rka_rules:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT: Menjalankan Rule Engine, Update Rule, atau Kelola Format Laporan
export async function PUT(request: Request) {
  try {
    const body = await request.json();

    // 1. Aksi Rename / Ubah Nama Format Laporan pada seluruh aturan
    if (body.action === 'rename_format') {
      const { oldFormat, newFormat } = body;
      if (!oldFormat || !newFormat) {
        return NextResponse.json({ success: false, error: 'Format lama dan format baru wajib diisi' }, { status: 400 });
      }

      const { data, error } = await supabaseAdmin
        .from('rka_rules')
        .update({ target_field: newFormat.trim().toLowerCase() })
        .eq('target_field', oldFormat);

      if (error) throw error;
      return NextResponse.json({ 
        success: true, 
        message: `Format '${oldFormat}' berhasil diubah namanya menjadi '${newFormat}'.` 
      });
    }

    // 2. Aksi Hapus Seluruh Aturan dalam satu Format Laporan
    if (body.action === 'delete_format') {
      const { targetFormat, resetPengeluaran } = body;
      if (!targetFormat) {
        return NextResponse.json({ success: false, error: 'Target format wajib disertakan' }, { status: 400 });
      }

      // Hapus rules dengan target_field tersebut
      const { error: delErr } = await supabaseAdmin
        .from('rka_rules')
        .delete()
        .eq('target_field', targetFormat);

      if (delErr) throw delErr;

      // Opsional: Bersihkan klasifikasi terkait di rkat_pengeluaran jika diminta
      if (resetPengeluaran) {
        const tfLower = (targetFormat || '').toLowerCase();
        if (targetFormat === 'laporan_kementerian' || tfLower.includes('kementr') || tfLower.includes('kementer')) {
          await supabaseAdmin.from('rkat_pengeluaran').update({ laporan_kementerian: null }).not('laporan_kementerian', 'is', null);
        } else if (targetFormat === 'laporan_webometrics' || tfLower.includes('webo')) {
          await supabaseAdmin.from('rkat_pengeluaran').update({ laporan_webometrics: null }).not('laporan_webometrics', 'is', null);
        } else {
          await supabaseAdmin.from('rkat_pengeluaran').update({ identifikasi_lain: null }).not('identifikasi_lain', 'is', null);
        }
      }

      return NextResponse.json({ 
        success: true, 
        message: `Format '${targetFormat}' dan seluruh aturannya berhasil dihapus.` 
      });
    }

    // 3. Aksi Reset / Bersihkan Klasifikasi pada Data Belanja
    if (body.action === 'reset_classification') {
      const { targetFormat, targetYear } = body;
      const tfLower = (targetFormat || '').toLowerCase();

      const applyYearFilter = (query: any) => {
        if (targetYear && targetYear !== 'ALL') {
          return query.eq('tahun_anggaran', parseInt(targetYear));
        }
        return query;
      };

      if (targetFormat === 'laporan_kementerian' || tfLower.includes('kementr') || tfLower.includes('kementer')) {
        let q = supabaseAdmin.from('rkat_pengeluaran').update({ laporan_kementerian: null }).not('laporan_kementerian', 'is', null);
        await applyYearFilter(q);
      } else if (targetFormat === 'laporan_webometrics' || tfLower.includes('webo')) {
        let q = supabaseAdmin.from('rkat_pengeluaran').update({ laporan_webometrics: null }).not('laporan_webometrics', 'is', null);
        await applyYearFilter(q);
      } else if (targetFormat === 'ALL') {
        let q = supabaseAdmin.from('rkat_pengeluaran').update({ laporan_kementerian: null, laporan_webometrics: null, identifikasi_lain: null, tags: {} });
        await applyYearFilter(q);
      } else {
        let q = supabaseAdmin.from('rkat_pengeluaran').update({ identifikasi_lain: null });
        await applyYearFilter(q);
      }

      return NextResponse.json({ 
        success: true, 
        message: `Klasifikasi untuk format '${targetFormat || 'Semua'}' berhasil dibersihkan.` 
      });
    }

    // 4. Update 1 Rule jika ada body.isEdit dan body.id
    if (body.isEdit && body.id) {
      const { id, priority, unit, akun, kata_kunci, target_field, nilai_klasifikasi, keterangan } = body;
      const modul = body.modul || 'pengeluaran';
      const { data, error } = await supabaseAdmin
        .from('rka_rules')
        .update({
          priority: parseInt(priority) || 99,
          modul,
          unit: unit || '*',
          akun: akun || '*',
          kata_kunci,
          target_field,
          nilai_klasifikasi,
          keterangan: keterangan || ''
        })
        .eq('id', id)
        .select();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    // 5. Jalankan Rule Engine (Direct DB Execution - Super Cepat 50x)
    const { ruleId, targetYear, cleanSync = true, modul = 'all', targetFormat, targetVersi } = body;

    async function executePenerimaanRules() {
      let rulesQuery = supabaseAdmin.from('rka_rules').select('*').eq('modul', 'penerimaan').order('priority', { ascending: false }).order('id', { ascending: true });
      if (ruleId) rulesQuery = rulesQuery.eq('id', ruleId);
      if (targetFormat && targetFormat !== 'ALL') {
        const tfLower = targetFormat.toLowerCase().trim();
        if (tfLower.includes('kementr') || tfLower.includes('kementer')) {
          rulesQuery = rulesQuery.or('target_field.ilike.%kementr%,target_field.ilike.%kementer%,target_field.eq.laporan_kementerian');
        } else if (tfLower.includes('proposal') || tfLower.includes('rkat')) {
          rulesQuery = rulesQuery.or('target_field.ilike.%proposal%,target_field.ilike.%rkat%,target_field.eq.format_proposal');
        } else {
          rulesQuery = rulesQuery.ilike('target_field', `%${targetFormat}%`);
        }
      }
      const { data: rulesList, error: rulesErr } = await rulesQuery;
      if (rulesErr) throw rulesErr;

      let totalUpdated = 0;
      if (cleanSync) {
        let resetFields: any = {
          format_proposal: null,
          kelompok_penerimaan: null,
          tags: {}
        };
        if (targetFormat && targetFormat !== 'ALL') {
          const tfLower = targetFormat.toLowerCase().trim();
          if (tfLower.includes('kelompok')) {
            resetFields = { kelompok_penerimaan: null };
          } else if (tfLower.includes('kementr') || tfLower.includes('kementer')) {
            resetFields = { tags: {} };
          } else {
            resetFields = { format_proposal: null };
          }
        }

        let resetQ = supabaseAdmin
          .from('rkat_penerimaan')
          .update(resetFields, { count: 'exact' })
          .gt('id', 0);

        if (targetYear && targetYear !== 'ALL') {
          resetQ = resetQ.eq('tahun', parseInt(targetYear));
        }
        if (targetVersi && targetVersi !== 'ALL') {
          if (targetVersi === 'v1') {
            resetQ = resetQ.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else {
            resetQ = resetQ.eq('versi_anggaran', targetVersi);
          }
        }
        await resetQ;
      }

      for (const rule of (rulesList || [])) {
        const tf = (rule.target_field || 'format_proposal').toLowerCase().trim();
        const nilai = (rule.nilai_klasifikasi || '').trim();
        if (!nilai) continue;

        let updatePayload: any = {
          updated_at: new Date().toISOString()
        };

        if (tf === 'kelompok_penerimaan') {
          updatePayload.kelompok_penerimaan = nilai;
        } else if (
          tf === 'laporan_kementerian' ||
          tf === 'rka kementrian' ||
          tf === 'rka kementerian' ||
          tf.includes('kementr') ||
          tf.includes('kementer')
        ) {
          // Khusus RKA Kementerian: simpan di tags['RKA Kementrian'] tanpa menyentuh format_proposal (Proposal RKAT aman!)
          updatePayload.tags = { ['RKA Kementrian']: nilai };
        } else {
          updatePayload.format_proposal = nilai;
          updatePayload.tags = { ['proposal rkat']: nilai };
        }

        let updateQuery = supabaseAdmin.from('rkat_penerimaan').update(updatePayload, { count: 'exact' }).gt('id', 0);

        if (targetYear && targetYear !== 'ALL') {
          updateQuery = updateQuery.eq('tahun', parseInt(targetYear));
        }
        if (targetVersi && targetVersi !== 'ALL') {
          if (targetVersi === 'v1') {
            updateQuery = updateQuery.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else {
            updateQuery = updateQuery.eq('versi_anggaran', targetVersi);
          }
        }

        if (rule.unit && rule.unit !== '*' && rule.unit !== 'ALL') {
          const units = rule.unit.split(/[,|]/).map((u: string) => u.replace(/\*/g, '').trim()).filter(Boolean);
          if (units.length === 1) {
            updateQuery = updateQuery.ilike('unit_kerja', `%${units[0]}%`);
          } else if (units.length > 1) {
            const unitConds = units.map((u: string) => `unit_kerja.ilike.%${u}%`).join(',');
            updateQuery = updateQuery.or(unitConds);
          }
        }

        if (rule.akun && rule.akun !== '*' && rule.akun !== 'ALL') {
          const akuns = rule.akun.split(/[,|]/).map((a: string) => a.replace(/\*/g, '').trim()).filter(Boolean);
          if (akuns.length === 1) {
            updateQuery = updateQuery.ilike('nama_akun_penerimaan', `${akuns[0]}%`);
          } else if (akuns.length > 1) {
            const akunConds = akuns.map((a: string) => `nama_akun_penerimaan.ilike.${a}%`).join(',');
            updateQuery = updateQuery.or(akunConds);
          }
        }

        if (rule.kata_kunci && rule.kata_kunci !== '*' && rule.kata_kunci !== 'ALL') {
          const allKws = rule.kata_kunci.split(/[,|]/).map((k: string) => k.replace(/\*/g, '').trim()).filter(Boolean);
          const positiveKws = allKws.filter((k: string) => !k.startsWith('!'));
          const negativeKws = allKws.filter((k: string) => k.startsWith('!')).map((k: string) => k.slice(1).trim()).filter(Boolean);

          if (positiveKws.length === 1) {
            const kw = positiveKws[0];
            updateQuery = updateQuery.or(`nama_akun_penerimaan.ilike.%${kw}%,keterangan.ilike.%${kw}%,sumber_dana.ilike.%${kw}%`);
          } else if (positiveKws.length > 1) {
            const orConds = positiveKws.map((kw: string) => `nama_akun_penerimaan.ilike.%${kw}%,keterangan.ilike.%${kw}%,sumber_dana.ilike.%${kw}%`).join(',');
            updateQuery = updateQuery.or(orConds);
          }

          // Negative / Exclude filter (contoh: !Startup Grant atau !18316)
          for (const nKw of negativeKws) {
            if (/^\d+$/.test(nKw)) {
              updateQuery = updateQuery.neq('id', parseInt(nKw));
            } else {
              updateQuery = updateQuery.not('keterangan', 'ilike', `%${nKw}%`);
            }
          }
        }

        const { count, error } = await updateQuery;
        if (error) {
          console.error(`Error updating penerimaan rule ID ${rule.id}:`, error);
        } else if (count) {
          totalUpdated += count;
        }
      }

      return { totalUpdated, rulesApplied: (rulesList || []).length };
    }

    async function executePengeluaranRules() {
      let rulesQuery = supabaseAdmin.from('rka_rules').select('*').or('modul.eq.pengeluaran,modul.is.null').order('priority', { ascending: false }).order('id', { ascending: true });
      if (ruleId) rulesQuery = rulesQuery.eq('id', ruleId);
      if (targetFormat && targetFormat !== 'ALL') {
        const tfLower = targetFormat.toLowerCase().trim();
        if (tfLower.includes('kementr') || tfLower.includes('kementer')) {
          rulesQuery = rulesQuery.or('target_field.ilike.%kementr%,target_field.ilike.%kementer%,target_field.eq.laporan_kementerian');
        } else if (tfLower.includes('webo')) {
          rulesQuery = rulesQuery.or('target_field.ilike.%webo%,target_field.eq.laporan_webometrics');
        } else if (tfLower.includes('proposal') || tfLower.includes('rkat')) {
          rulesQuery = rulesQuery.or('target_field.ilike.%proposal%,target_field.ilike.%rkat%,target_field.eq.format_proposal');
        } else {
          rulesQuery = rulesQuery.ilike('target_field', `%${targetFormat}%`);
        }
      }
      const { data: rulesList, error: rulesErr } = await rulesQuery;
      if (rulesErr) throw rulesErr;

      let totalUpdated = 0;
      const { data: maxRow } = await supabaseAdmin.from('rkat_pengeluaran').select('id').order('id', { ascending: false }).limit(1);
      const maxTableId = maxRow?.[0]?.id || 30000;
      const CHUNK_SIZE = 2000;

      if (cleanSync) {
        const tfLower = (targetFormat || '').toLowerCase().trim();
        for (let s = 1; s <= maxTableId + 1000; s += CHUNK_SIZE) {
          let resetPayload: any = {
            laporan_kementerian: null,
            laporan_webometrics: null,
            identifikasi_lain: null,
            tags: {}
          };

          if (targetFormat && targetFormat !== 'ALL') {
            if (tfLower.includes('kementr') || tfLower.includes('kementer')) {
              resetPayload = { laporan_kementerian: null };
            } else if (tfLower.includes('webo')) {
              resetPayload = { laporan_webometrics: null };
            } else {
              resetPayload = { identifikasi_lain: null };
            }
          }

          let resetQ = supabaseAdmin
            .from('rkat_pengeluaran')
            .update(resetPayload)
            .gte('id', s)
            .lt('id', s + CHUNK_SIZE);

          if (targetYear && targetYear !== 'ALL') {
            resetQ = resetQ.eq('tahun_anggaran', parseInt(targetYear));
          }
          if (targetVersi && targetVersi !== 'ALL') {
            if (targetVersi === 'v1') {
              resetQ = resetQ.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
            } else {
              resetQ = resetQ.eq('versi_anggaran', targetVersi);
            }
          }

          await resetQ;
        }
      }

      for (const rule of (rulesList || [])) {
        const tf = (rule.target_field || 'laporan_kementerian').toLowerCase().trim();
        const nilai = (rule.nilai_klasifikasi || '').trim();
        if (!nilai) continue;

        let updatePayload: any = {
          updated_at: new Date().toISOString()
        };

        if (tf === 'laporan_webometrics' || tf.includes('webo')) {
          updatePayload.laporan_webometrics = nilai;
        } else if (
          tf === 'laporan_kementerian' || 
          tf === 'rka kementrian' || 
          tf === 'rka kementerian' ||
          tf === 'kementerian' ||
          tf.includes('kementr') ||
          tf.includes('kementer')
        ) {
          updatePayload.laporan_kementerian = nilai;
          updatePayload.tags = { ['RKA Kementrian']: nilai };
        } else {
          updatePayload.identifikasi_lain = nilai;
          updatePayload.tags = { [rule.target_field || tf]: nilai };
        }

        for (let startId = 1; startId <= maxTableId + 1000; startId += CHUNK_SIZE) {
          const endId = startId + CHUNK_SIZE;
          let chunkQ = supabaseAdmin
            .from('rkat_pengeluaran')
            .update(updatePayload, { count: 'exact' })
            .gte('id', startId)
            .lt('id', endId);

          if (targetYear && targetYear !== 'ALL') {
            chunkQ = chunkQ.eq('tahun_anggaran', parseInt(targetYear));
          }
          if (targetVersi && targetVersi !== 'ALL') {
            if (targetVersi === 'v1') {
              chunkQ = chunkQ.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
            } else {
              chunkQ = chunkQ.eq('versi_anggaran', targetVersi);
            }
          }

          // Khusus RKA Kementerian: rule prioritas lebih rendah (angka lebih besar) HANYA mengisi baris yang belum terpetakan
          if (updatePayload.laporan_kementerian) {
            chunkQ = chunkQ.is('laporan_kementerian', null);
          }

          if (rule.unit && rule.unit !== '*' && rule.unit !== 'ALL') {
            const units = rule.unit.split(/[,|]/).map((u: string) => u.replace(/\*/g, '').trim()).filter(Boolean);
            if (units.length === 1) {
              chunkQ = chunkQ.ilike('unit', `%${units[0]}%`);
            } else if (units.length > 1) {
              const unitConds = units.map((u: string) => `unit.ilike.%${u}%`).join(',');
              chunkQ = chunkQ.or(unitConds);
            }
          }

          if (rule.akun && rule.akun !== '*' && rule.akun !== 'ALL') {
            const akuns = rule.akun.split(/[,|]/).map((a: string) => a.replace(/\*/g, '').trim()).filter(Boolean);
            if (akuns.length === 1) {
              const a = akuns[0];
              const pat = /^\d+$/.test(a) ? `${a}%` : `%${a}%`;
              chunkQ = chunkQ.ilike('akun_detail', pat);
            } else if (akuns.length > 1) {
              const akunConds = akuns.map((a: string) => {
                const pat = /^\d+$/.test(a) ? `${a}%` : `%${a}%`;
                return `akun_detail.ilike.${pat}`;
              }).join(',');
              chunkQ = chunkQ.or(akunConds);
            }
          }

          if (rule.kata_kunci && rule.kata_kunci !== '*' && rule.kata_kunci !== 'ALL') {
            const allKws = rule.kata_kunci.split(/[,|]/).map((k: string) => k.replace(/\*/g, '').trim()).filter(Boolean);
            const positiveKws = allKws.filter((k: string) => !k.startsWith('!'));
            const negativeKws = allKws.filter((k: string) => k.startsWith('!')).map((k: string) => k.slice(1).trim()).filter(Boolean);

            const buildKwCondition = (kw: string) => {
              if (kw.startsWith('^')) {
                const prefix = kw.slice(1).trim();
                return `kegiatan.ilike.${prefix}%`;
              }
              return `uraian_belanja.ilike.%${kw}%,kegiatan.ilike.%${kw}%,lingkup_kegiatan.ilike.%${kw}%,program.ilike.%${kw}%`;
            };

            if (positiveKws.length === 1) {
              chunkQ = chunkQ.or(buildKwCondition(positiveKws[0]));
            } else if (positiveKws.length > 1) {
              const orConds = positiveKws.map(buildKwCondition).join(',');
              chunkQ = chunkQ.or(orConds);
            }

            // Negative / Exclude filter (contoh: !Startup Grant atau !18316)
            for (const nKw of negativeKws) {
              if (/^\d+$/.test(nKw)) {
                // Jika berupa angka ID murni: kecualikan ID tersebut
                chunkQ = chunkQ.neq('id', parseInt(nKw));
              } else {
                chunkQ = chunkQ
                  .not('uraian_belanja', 'ilike', `%${nKw}%`)
                  .not('lingkup_kegiatan', 'ilike', `%${nKw}%`);
              }
            }
          }

          const { count, error } = await chunkQ;
          if (error) {
            console.error(`Error updating rule ID ${rule.id} chunk [${startId}-${endId}]:`, error);
          } else if (count) {
            totalUpdated += count;
          }
        }
      }

      return { totalUpdated, rulesApplied: (rulesList || []).length };
    }

    const formatSuffix = targetFormat && targetFormat !== 'ALL' ? ` (Format '${targetFormat}')` : '';

    if (modul === 'penerimaan') {
      const result = await executePenerimaanRules();
      return NextResponse.json({
        success: true,
        message: `Rule Engine Penerimaan${formatSuffix} sukses dijalankan! Sebanyak ${result.totalUpdated} baris data penerimaan berhasil dipetakan (${result.rulesApplied} aturan aktif).`,
        updatedCount: result.totalUpdated,
        rulesApplied: result.rulesApplied
      });
    } else if (modul === 'pengeluaran') {
      const result = await executePengeluaranRules();
      return NextResponse.json({
        success: true,
        message: `Rule Engine Pengeluaran${formatSuffix} sukses dijalankan! Sebanyak ${result.totalUpdated} baris data belanja berhasil dipetakan (${result.rulesApplied} aturan aktif).`,
        updatedCount: result.totalUpdated,
        rulesApplied: result.rulesApplied
      });
    } else {
      const resPen = await executePenerimaanRules();
      const resPeng = await executePengeluaranRules();
      return NextResponse.json({
        success: true,
        message: `Rule Engine sukses dijalankan! Sebanyak ${resPeng.totalUpdated} data belanja dan ${resPen.totalUpdated} data penerimaan berhasil disinkronisasi & dipetakan.`,
        penerimaanUpdated: resPen.totalUpdated,
        pengeluaranUpdated: resPeng.totalUpdated,
        updatedCount: resPen.totalUpdated + resPeng.totalUpdated
      });
    }
  } catch (error: any) {
    console.error('Error in rka_rules PUT handler:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID aturan tidak ditemukan' }, { status: 400 });
    }

    const { error } = await supabaseAdmin.from('rka_rules').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true, message: 'Aturan berhasil dihapus' });
  } catch (error: any) {
    console.error('Error deleting rka_rules:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

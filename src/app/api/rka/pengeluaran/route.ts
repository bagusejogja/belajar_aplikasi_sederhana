import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Memoize schema probe in-memory untuk efisiensi roundtrip database
let cachedPengeluaranSchema: {
  selectFields: string;
  hasDbIdColumn: boolean;
  hasVersiColumn: boolean;
  hasNullVersiRows: boolean;
} | null = null;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tahun = searchParams.get('tahun');
    const unit = searchParams.get('unit');
    const search = searchParams.get('search');
    const kategoriLaporan = searchParams.get('kategori'); // 'kementerian' | 'webometrics' | 'semua'
    const onlyClassified = searchParams.get('only_classified'); // 'true' | 'false'
    const targetFormat = searchParams.get('format');
    const versiParam = searchParams.get('versi') || 'v1';
    const isSlim = searchParams.get('slim') === 'true';
    
    // Probe apakah kolom db_id dan versi_anggaran sudah ada di schema Supabase (hanya probe 1x saat runtime)
    let selectFields = 'id, db_id, unit, tahun_anggaran, tujuan, sasaran, kelompok_indikator_program, program, kegiatan, lingkup_kegiatan, uraian_belanja, akun_detail, prioritas, anggaran, realisasi, laporan_kementerian, laporan_webometrics, identifikasi_lain, tags, sumber_dana_nama, versi_anggaran';
    let hasDbIdColumn = true;
    let hasVersiColumn = true;
    let hasNullVersiRows = false;

    if (cachedPengeluaranSchema) {
      selectFields = cachedPengeluaranSchema.selectFields;
      hasDbIdColumn = cachedPengeluaranSchema.hasDbIdColumn;
      hasVersiColumn = cachedPengeluaranSchema.hasVersiColumn;
      hasNullVersiRows = cachedPengeluaranSchema.hasNullVersiRows;
    } else {
      const probe = await supabaseAdmin.from('rkat_pengeluaran').select('id, db_id, versi_anggaran').limit(1);
      if (probe.error) {
        if (probe.error.message.includes('versi_anggaran')) {
          hasVersiColumn = false;
          selectFields = selectFields.replace(', versi_anggaran', '');
        }
        if (probe.error.message.includes('db_id')) {
          hasDbIdColumn = false;
          selectFields = selectFields.replace('db_id, ', '');
        }
      }
      if (hasVersiColumn) {
        const nullProbe = await supabaseAdmin
          .from('rkat_pengeluaran')
          .select('id')
          .is('versi_anggaran', null)
          .limit(1);
        hasNullVersiRows = Boolean(!nullProbe.error && nullProbe.data && nullProbe.data.length > 0);
      }
      cachedPengeluaranSchema = { selectFields, hasDbIdColumn, hasVersiColumn, hasNullVersiRows };
    }

    // Mode slim khusus perbandingan pagu antar versi (tanpa kolom JSONB tags/program/lingkup -> 10x lebih ringan & cepat)
    if (isSlim) {
      selectFields = hasDbIdColumn
        ? 'id, db_id, unit, akun_detail, kegiatan, uraian_belanja, anggaran'
        : 'id, unit, akun_detail, kegiatan, uraian_belanja, anggaran';
    }

    const applyVersiFilter = (query: any) => {
      if (!hasVersiColumn || !versiParam || versiParam === 'ALL') return query;
      if (versiParam === 'v1' && hasNullVersiRows) {
        return query.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
      }
      return query.eq('versi_anggaran', versiParam);
    };

    // 1. Pencarian Cepat Teroptimasi (jika ada parameter search)
    if (search && search.trim()) {
      const qText = search.trim();
      let query = supabaseAdmin
        .from('rkat_pengeluaran')
        .select(selectFields)
        .order('id', { ascending: true })
        .limit(500);

      if (tahun && tahun !== 'ALL') {
        query = query.eq('tahun_anggaran', parseInt(tahun));
      }

      if (unit && unit !== 'ALL' && unit !== '*') {
        query = query.ilike('unit', `%${unit}%`);
      }

      query = applyVersiFilter(query);

      if (hasDbIdColumn) {
        query = query.or(`uraian_belanja.ilike.%${qText}%,kegiatan.ilike.%${qText}%,akun_detail.ilike.%${qText}%,db_id.ilike.%${qText}%`);
      } else {
        query = query.or(`uraian_belanja.ilike.%${qText}%,kegiatan.ilike.%${qText}%,akun_detail.ilike.%${qText}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return NextResponse.json({ success: true, data: data || [], hasDbIdColumn, hasVersiColumn, currentVersi: versiParam });
    }

    // 2. Fetch seluruh baris data dengan Composite-Index Keyset Pagination (Parallel Partition) + Fallback anti statement-timeout
    const applyBaseFilters = (q: any) => {
      if (tahun && tahun !== 'ALL') {
        q = q.eq('tahun_anggaran', parseInt(tahun));
      }
      if (unit && unit !== 'ALL' && unit !== '*') {
        q = q.ilike('unit', `%${unit}%`);
      }
      q = applyVersiFilter(q);
      return q;
    };

    // Filter onlyClassified dilakukan di memory Node.js agar query DB 100% murni memakai composite index (versi_anggaran, tahun_anggaran, id)
    const filterOnlyClassifiedInMemory = (rows: any[]) => {
      if (onlyClassified !== 'true') return rows;
      const tfLower = (targetFormat || '').toLowerCase().trim();
      const hasVal = (v: any) => v !== null && v !== undefined && String(v).trim() !== '';
      if (targetFormat === 'laporan_kementerian' || tfLower === 'rka kementrian' || tfLower.includes('kementr') || tfLower.includes('kementer')) {
        return rows.filter(r =>
          hasVal(r.laporan_kementerian) ||
          (r.tags && typeof r.tags === 'object' && (
            hasVal(r.tags['RKA Kementrian']) ||
            hasVal(r.tags['rka kementrian']) ||
            hasVal(r.tags['laporan_kementerian'])
          ))
        );
      } else if (targetFormat === 'laporan_webometrics' || tfLower.includes('webo')) {
        return rows.filter(r =>
          hasVal(r.laporan_webometrics) ||
          (r.tags && typeof r.tags === 'object' && hasVal(r.tags['laporan_webometrics']))
        );
      } else if (targetFormat && targetFormat !== 'ALL') {
        return rows.filter(r =>
          hasVal(r.identifikasi_lain) ||
          (r.tags && typeof r.tags === 'object' && (
            hasVal(r.tags[targetFormat]) ||
            hasVal(r.tags[tfLower]) ||
            (tfLower === 'proposal rkat' && (hasVal(r.tags['proposal rkat']) || hasVal(r.tags['Proposal RKAT'])))
          ))
        );
      }
      return rows.filter(r =>
        hasVal(r.laporan_kementerian) ||
        hasVal(r.laporan_webometrics) ||
        hasVal(r.identifikasi_lain) ||
        (r.tags && typeof r.tags === 'object' && Object.values(r.tags).some(hasVal))
      );
    };

    const useCompositeOrder = Boolean(
      hasVersiColumn && versiParam && versiParam !== 'ALL' && !(versiParam === 'v1' && hasNullVersiRows) && tahun && tahun !== 'ALL'
    );

    const applyIndexOrder = (q: any, ascending = true) => {
      if (useCompositeOrder) {
        return q
          .order('versi_anggaran', { ascending })
          .order('tahun_anggaran', { ascending })
          .order('id', { ascending });
      }
      return q.order('id', { ascending });
    };

    const fetchKeysetRange = async (startExclusive: number, endInclusive: number | null) => {
      let localPageSize = 1000;
      let curLastId = startExclusive;
      const collected: any[] = [];

      for (let pageIdx = 0; pageIdx < 400; pageIdx++) {
        let rows: any[] | null = null;
        let lastErr: any = null;

        for (let attempt = 0; attempt < 3; attempt++) {
          let q = applyBaseFilters(
            supabaseAdmin
              .from('rkat_pengeluaran')
              .select(selectFields)
              .gt('id', curLastId)
          );
          if (endInclusive !== null) {
            q = q.lte('id', endInclusive);
          }
          q = applyIndexOrder(q, true).limit(localPageSize);

          const res = await q;
          if (!res.error) {
            rows = res.data || [];
            lastErr = null;
            break;
          }

          lastErr = res.error;
          const msg = String(res.error.message || '').toLowerCase();
          const isTimeout = msg.includes('timeout') || res.error.code === '57014';
          if (!isTimeout) break;

          if (localPageSize > 250) {
            localPageSize = Math.max(250, Math.floor(localPageSize / 2));
          }
          await new Promise(r => setTimeout(r, 350 * (attempt + 1)));
        }

        if (lastErr) throw lastErr;
        if (!rows || rows.length === 0) break;
        collected.push(...rows);
        curLastId = rows[rows.length - 1].id;
        if (rows.length < localPageSize) break;
      }
      return collected;
    };

    let allData: any[] = [];
    let useOffsetFallback = false;

    try {
      // Jika composite index aktif & tanpa filter unit, pecah menjadi 4 partisi paralel berdasarkan [minId..maxId]
      if (useCompositeOrder && (!unit || unit === 'ALL' || unit === '*')) {
        const [minRes, maxRes] = await Promise.all([
          applyIndexOrder(applyBaseFilters(supabaseAdmin.from('rkat_pengeluaran').select('id')), true).limit(1),
          applyIndexOrder(applyBaseFilters(supabaseAdmin.from('rkat_pengeluaran').select('id')), false).limit(1),
        ]);

        if (!minRes.error && !maxRes.error && minRes.data?.length && maxRes.data?.length) {
          const minId = Number(minRes.data[0].id);
          const maxId = Number(maxRes.data[0].id);
          const span = maxId - minId + 1;
          const partitions = span > 4000 ? 4 : 1;
          const step = Math.ceil(span / partitions);

          const tasks: Promise<any[]>[] = [];
          for (let p = 0; p < partitions; p++) {
            const pStartExclusive = p === 0 ? minId - 1 : minId + p * step - 1;
            const pEndInclusive = p === partitions - 1 ? maxId : minId + (p + 1) * step - 1;
            tasks.push(fetchKeysetRange(pStartExclusive, pEndInclusive));
          }
          const parts = await Promise.all(tasks);
          allData = parts.flat();
        } else {
          allData = await fetchKeysetRange(0, null);
        }
      } else {
        allData = await fetchKeysetRange(0, null);
      }
    } catch (keysetErr: any) {
      const msg = String(keysetErr?.message || '').toLowerCase();
      if (msg.includes('timeout') || keysetErr?.code === '57014') {
        useOffsetFallback = true;
        allData = [];
      } else {
        throw keysetErr;
      }
    }

    // Fallback tanpa ORDER BY jika statement timeout
    if (useOffsetFallback) {
      const fallbackPageSize = 500;
      for (let pageIdx = 0; pageIdx < 200; pageIdx++) {
        const from = pageIdx * fallbackPageSize;
        const to = from + fallbackPageSize - 1;
        let rows: any[] = [];
        let retries = 2;
        while (retries >= 0) {
          const res = await applyBaseFilters(
            supabaseAdmin.from('rkat_pengeluaran').select(selectFields)
          ).range(from, to);
          if (!res.error) {
            rows = res.data || [];
            break;
          }
          if (retries === 0) throw res.error;
          retries--;
          await new Promise(r => setTimeout(r, 400));
        }
        if (rows.length === 0) break;
        allData.push(...rows);
        if (rows.length < fallbackPageSize) break;
      }
    }

    const finalData = filterOnlyClassifiedInMemory(allData);
    return NextResponse.json({ success: true, data: finalData, hasDbIdColumn, hasVersiColumn, currentVersi: versiParam });
  } catch (error: any) {
    console.error('Error fetching rkat_pengeluaran:', error);
    const errMsg = error?.message || error?.error_description || (typeof error === 'object' ? JSON.stringify(error) : String(error));
    return NextResponse.json({ success: false, error: errMsg, data: [] }, { status: 500 });
  }
}

// Helper Upsert Pintar Berbasis db_id: Update jika db_id sudah ada di database pada versi yang sama, Insert jika baru
async function processUpsertChunk(chunk: any[], initialDbIdMissing: boolean, targetVersi: string = 'v1') {
  let dbIdMissing = initialDbIdMissing;

  if (dbIdMissing) {
    const stripped = chunk.map(({ db_id, versi_anggaran, ...rest }: any) => rest);
    let { error } = await supabaseAdmin.from('rkat_pengeluaran').insert(chunk);
    if (error) {
      const retry = await supabaseAdmin.from('rkat_pengeluaran').insert(stripped);
      if (retry.error) throw retry.error;
    }
    return { inserted: chunk.length, updated: 0, dbIdMissing: true };
  }

  // 1. Kumpulkan semua db_id unik yang valid dari chunk ini
  const chunkDbIds = Array.from(new Set(chunk.map((r: any) => r.db_id).filter(Boolean)));
  let existingDbIds = new Set<string>();

  if (chunkDbIds.length > 0) {
    let query = supabaseAdmin
      .from('rkat_pengeluaran')
      .select('db_id')
      .in('db_id', chunkDbIds);

    // Filter pencarian eksisting HANYA pada versi_anggaran yang sama
    if (targetVersi === 'v1') {
      query = query.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
    } else {
      query = query.eq('versi_anggaran', targetVersi);
    }

    const { data: existingRows, error: findErr } = await query;

    if (findErr) {
      if (findErr.message?.includes('db_id') || findErr.message?.includes('versi_anggaran')) {
        dbIdMissing = true;
        const stripped = chunk.map(({ db_id, versi_anggaran, ...rest }: any) => rest);
        const { error: insErr } = await supabaseAdmin.from('rkat_pengeluaran').insert(stripped);
        if (insErr) throw insErr;
        return { inserted: chunk.length, updated: 0, dbIdMissing: true };
      }
      throw findErr;
    }

    if (existingRows) {
      existingRows.forEach((r: any) => {
        if (r.db_id) existingDbIds.add(String(r.db_id));
      });
    }
  }

  // 2. Pilah data: yang sudah ada di DB pada versi yang sama di-UPDATE, yang belum ada di-INSERT
  const toUpdate = chunk.filter((r: any) => r.db_id && existingDbIds.has(String(r.db_id)));
  const toInsert = chunk.filter((r: any) => !r.db_id || !existingDbIds.has(String(r.db_id)));

  // A. Eksekusi INSERT untuk baris baru (atau baris pada versi baru)
  if (toInsert.length > 0) {
    let { error: insErr } = await supabaseAdmin.from('rkat_pengeluaran').insert(toInsert);
    if (insErr) {
      if (insErr.message?.includes('db_id') || insErr.message?.includes('versi_anggaran')) {
        dbIdMissing = true;
        const stripped = toInsert.map(({ db_id, versi_anggaran, ...rest }: any) => rest);
        const retryRes = await supabaseAdmin.from('rkat_pengeluaran').insert(stripped);
        if (retryRes.error) throw retryRes.error;
        return { inserted: toInsert.length, updated: 0, dbIdMissing: true };
      }
      throw insErr;
    }
  }

  // B. Eksekusi UPDATE untuk baris yang sudah ada (berdasarkan db_id DAN versi_anggaran)
  if (toUpdate.length > 0) {
    const concurrency = 25;
    for (let j = 0; j < toUpdate.length; j += concurrency) {
      const batch = toUpdate.slice(j, j + concurrency);
      await Promise.all(
        batch.map((row: any) => {
          const { db_id, ...updatePayload } = row;
          let uQ = supabaseAdmin
            .from('rkat_pengeluaran')
            .update({ ...updatePayload, updated_at: new Date().toISOString() })
            .eq('db_id', db_id);

          if (targetVersi === 'v1') {
            uQ = uQ.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else {
            uQ = uQ.eq('versi_anggaran', targetVersi);
          }
          return uQ;
        })
      );
    }
  }

  return { inserted: toInsert.length, updated: toUpdate.length, dbIdMissing: false };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // 1. Bulk Paste Zone TSV / Excel Text Parser
    if (body.rawText) {
      const lines = body.rawText.trim().split('\n');
      if (lines.length === 0) {
        return NextResponse.json({ success: false, error: 'Data teks kosong' }, { status: 400 });
      }

      // Deteksi baris pertama apakah header (lewati jika chunk isHeaderless)
      let startIndex = 0;
      let dbIdIndex = -1;
      if (!body.isHeaderless && lines.length > 0) {
        const firstLine = lines[0].toLowerCase();
        if (
          firstLine.includes('tahun') || 
          firstLine.includes('unit') || 
          firstLine.includes('anggaran') || 
          firstLine.includes('uraian') ||
          firstLine.includes('akun')
        ) {
          startIndex = 1;
          const headers = lines[0].split('\t').map((h: string) => h.trim().toLowerCase().replace(/^"|"$/g, ''));
          dbIdIndex = headers.findIndex((h: string) => h === 'db_id' || h === 'dbid' || h === 'id_db' || h === 'id database');
        }
      }

      const rowsToInsert = [];

      for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Split berdasarkan tab delimiter
        const cols = line.split('\t').map((c: string) => c.trim().replace(/^"|"$/g, ''));

        const parseCleanNum = (val: any) => {
          if (!val || val === '\\N' || val === '-') return 0;
          const cleaned = val.toString().replace(/[^\d.,-]/g, '').replace(/,/g, '');
          const num = parseFloat(cleaned);
          return isNaN(num) ? 0 : num;
        };

        const cleanNull = (val: string | undefined) => {
          if (!val || val === '\\N' || val === 'null' || val === '-') return null;
          return val;
        };

        // Ekstraksi db_id dari kolom paling belakang atau index header jika terdeteksi
        let dbIdVal: string | null = null;
        if (dbIdIndex !== -1 && cols[dbIdIndex] !== undefined) {
          dbIdVal = cleanNull(cols[dbIdIndex]);
        } else if (cols.length > 21) {
          // Posisi di paling belakang (contoh 22 kolom: index 21)
          dbIdVal = cleanNull(cols[cols.length - 1]);
        }

        const is22Cols = cols.length === 22 && dbIdIndex === -1;

        const row: any = {
          tahun_anggaran: parseInt(cols[0]) || 2027,
          unit: cols[1] || 'Unit Kerja UGM',
          tujuan: cleanNull(cols[2]),
          sasaran: cleanNull(cols[3]),
          program: cleanNull(cols[4]),
          indikator_program: cleanNull(cols[5]),
          target: cols[6] ? parseCleanNum(cols[6]) : null,
          cascading_kinerja_target_satuan: cleanNull(cols[7]),
          kelompok_indikator_program: cleanNull(cols[8]),
          cascading_kinerja_iku: cleanNull(cols[9]),
          kegiatan: cleanNull(cols[10]),
          lingkup_kegiatan: cleanNull(cols[11]),
          sumber_dana_nama: cleanNull(cols[12]),
          prioritas: cleanNull(cols[13]),
          akun_utama: cleanNull(cols[14]),
          sub_akun: cleanNull(cols[15]),
          akun_detail: cleanNull(cols[16]),
          uraian_belanja: cols[17] || cleanNull(cols[10]) || 'Belanja',
          anggaran: parseCleanNum(cols[18]),
          realisasi: parseCleanNum(cols[19]),
          rncn_pengeluaran_is_aprove: cols[20] || 'Belum',
          db_id: dbIdVal,
          laporan_kementerian: is22Cols ? null : (cols[21] && cols[21] !== dbIdVal ? cols[21] : null),
          laporan_webometrics: is22Cols ? null : (cols[22] && cols[22] !== dbIdVal ? cols[22] : null),
          identifikasi_lain: is22Cols ? null : (cols[23] && cols[23] !== dbIdVal ? cols[23] : null),
          versi_anggaran: body.versi_anggaran || body.versi || 'v1'
        };

        rowsToInsert.push(row);
      }

      if (rowsToInsert.length === 0) {
        return NextResponse.json({ success: false, error: 'Tidak ada baris data valid untuk disimpan' }, { status: 400 });
      }

      const targetVersi = String(body.versi_anggaran || body.versi || 'v1').trim();

      // Chunk processing (200 baris per batch): Upsert pintar berbasis db_id
      const chunkSize = 200;
      let insertedCount = 0;
      let updatedCount = 0;
      let dbIdMissingInDb = false;

      for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
        const chunk = rowsToInsert.slice(i, i + chunkSize);
        const res = await processUpsertChunk(chunk, dbIdMissingInDb, targetVersi);
        insertedCount += res.inserted;
        updatedCount += res.updated;
        if (res.dbIdMissing) dbIdMissingInDb = true;
      }

      return NextResponse.json({
        success: true,
        count: insertedCount + updatedCount,
        insertedCount,
        updatedCount,
        dbIdMissingInDb
      });
    }

    // 2. Direct Array Bulk Insertion: { bulk: true, rows: [...] }
    if (body.bulk && Array.isArray(body.rows)) {
      const rows = body.rows;
      if (rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Tidak ada baris data untuk diimpor' }, { status: 400 });
      }

      const targetVersi = String(body.versi_anggaran || body.versi || 'v1').trim();
      const chunkSize = 200;
      let insertedCount = 0;
      let updatedCount = 0;
      let dbIdMissingInDb = false;

      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const res = await processUpsertChunk(chunk, dbIdMissingInDb, targetVersi);
        insertedCount += res.inserted;
        updatedCount += res.updated;
        if (res.dbIdMissing) dbIdMissingInDb = true;
      }

      return NextResponse.json({
        success: true,
        count: insertedCount + updatedCount,
        insertedCount,
        updatedCount,
        dbIdMissingInDb
      });
    }

    // 3. Single Insertion / Upsert
    if (body.db_id) {
      const { data: existing } = await supabaseAdmin
        .from('rkat_pengeluaran')
        .select('id')
        .eq('db_id', body.db_id)
        .limit(1);

      if (existing && existing.length > 0) {
        const { db_id, ...updatePayload } = body;
        const { data: updated, error: updErr } = await supabaseAdmin
          .from('rkat_pengeluaran')
          .update({ ...updatePayload, updated_at: new Date().toISOString() })
          .eq('db_id', body.db_id)
          .select();
        if (updErr) throw updErr;
        return NextResponse.json({ success: true, data: updated, updated: true });
      }
    }

    if (!body.versi_anggaran) {
      body.versi_anggaran = 'v1';
    }

    let { data, error } = await supabaseAdmin
      .from('rkat_pengeluaran')
      .insert([body])
      .select();

    if (error && (error.message.includes('db_id') || error.message.includes('versi_anggaran'))) {
      const { db_id, versi_anggaran, ...rest } = body;
      const retry = await supabaseAdmin
        .from('rkat_pengeluaran')
        .insert([rest])
        .select();
      if (retry.error) throw retry.error;
      data = retry.data;
    } else if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data, inserted: true });
  } catch (error: any) {
    console.error('Error inserting rkat_pengeluaran:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID tidak ditemukan' }, { status: 400 });
    }

    updateData.updated_at = new Date().toISOString();

    let { data, error } = await supabaseAdmin
      .from('rkat_pengeluaran')
      .update(updateData)
      .eq('id', id)
      .select();

    if (error && error.message.includes('db_id')) {
      const { db_id, ...rest } = updateData;
      const retry = await supabaseAdmin
        .from('rkat_pengeluaran')
        .update(rest)
        .eq('id', id)
        .select();
      if (retry.error) throw retry.error;
      data = retry.data;
    } else if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error updating rkat_pengeluaran:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID tidak ditemukan' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('rkat_pengeluaran')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true, message: 'Data berhasil dihapus' });
  } catch (error: any) {
    console.error('Error deleting rkat_pengeluaran:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

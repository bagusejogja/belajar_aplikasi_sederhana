import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { calculateRkaHierarchy } from '@/lib/rka-ppt-mapping';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// GET: Menghitung preview sinkronisasi Usulan RKA ke Komparasi Laporan
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tahunStr = searchParams.get('tahun') || '2027';
    const versi = searchParams.get('versi') || 'Final';
    const sumberVersi = searchParams.get('sumber_versi') || 'v1';
    const tahun = parseInt(tahunStr);

    // 1. Fetch akun master, data statis, daftar versi, dan probe apakah ada baris versi_anggaran IS NULL
    const [akunRes, statisRes, versiDbRes, nullPengProbe, nullPenProbe] = await Promise.all([
      supabaseAdmin.from('app_laporan_akun').select('*').order('urutan', { ascending: true }),
      supabaseAdmin.from('app_laporan_statis').select('*').eq('tahun', tahun).eq('versi', versi),
      supabaseAdmin.from('rka_versi_anggaran').select('kode_versi, nama_versi, tahun_anggaran, status, is_default').order('kode_versi', { ascending: true }).order('id', { ascending: true }),
      sumberVersi === 'v1'
        ? supabaseAdmin.from('rkat_pengeluaran').select('id').is('versi_anggaran', null).limit(1)
        : Promise.resolve({ data: [], error: null }),
      sumberVersi === 'v1'
        ? supabaseAdmin.from('rkat_penerimaan').select('id').is('versi_anggaran', null).limit(1)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (akunRes.error) throw akunRes.error;
    const akunList = akunRes.data || [];
    const statisList = statisRes.data || [];
    const versiList = versiDbRes.data || [];
    const hasNullPeng = Boolean(!nullPengProbe.error && nullPengProbe.data && nullPengProbe.data.length > 0);
    const hasNullPen = Boolean(!nullPenProbe.error && nullPenProbe.data && nullPenProbe.data.length > 0);

    // 2. Fetch seluruh data penerimaan (keyset pagination anti-drop) & pengeluaran (4-partisi composite index anti-timeout)
    const fetchAllPenerimaan = async () => {
      const collected: any[] = [];
      let lastId = 0;
      for (let pageIdx = 0; pageIdx < 100; pageIdx++) {
        let rows: any[] | null = null;
        let lastErr: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          let q = supabaseAdmin
            .from('rkat_penerimaan')
            .select('id, format_proposal, kelompok_penerimaan, renterima_pagu, tahun')
            .eq('tahun', tahun)
            .gt('id', lastId);
          if (sumberVersi === 'v1' && hasNullPen) {
            q = q.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else if (sumberVersi !== 'ALL') {
            q = q.eq('versi_anggaran', sumberVersi);
          }
          const res = await q.order('id', { ascending: true }).limit(1000);
          if (!res.error) {
            rows = res.data || [];
            lastErr = null;
            break;
          }
          lastErr = res.error;
          await new Promise(r => setTimeout(r, 350 * (attempt + 1)));
        }
        if (lastErr) throw lastErr;
        if (!rows || rows.length === 0) break;
        collected.push(...rows);
        lastId = rows[rows.length - 1].id;
        if (rows.length < 1000) break;
      }
      return collected;
    };

    const useCompositePeng = sumberVersi !== 'ALL' && !(sumberVersi === 'v1' && hasNullPeng);
    const applyPengFilters = (q: any) => {
      q = q.eq('tahun_anggaran', tahun);
      if (sumberVersi === 'v1' && hasNullPeng) {
        q = q.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
      } else if (sumberVersi !== 'ALL') {
        q = q.eq('versi_anggaran', sumberVersi);
      }
      return q;
    };
    const applyPengOrder = (q: any, ascending = true) => {
      if (useCompositePeng) {
        return q
          .order('versi_anggaran', { ascending })
          .order('tahun_anggaran', { ascending })
          .order('id', { ascending });
      }
      return q.order('id', { ascending });
    };

    const fetchPengRange = async (startExclusive: number, endInclusive: number | null) => {
      let localPageSize = 1000;
      let curLastId = startExclusive;
      const collected: any[] = [];
      for (let pageIdx = 0; pageIdx < 400; pageIdx++) {
        let rows: any[] | null = null;
        let lastErr: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          let q = applyPengFilters(
            supabaseAdmin
              .from('rkat_pengeluaran')
              .select('id, identifikasi_lain, tags, anggaran, tahun_anggaran')
              .gt('id', curLastId)
          );
          if (endInclusive !== null) q = q.lte('id', endInclusive);
          const res = await applyPengOrder(q, true).limit(localPageSize);
          if (!res.error) {
            rows = res.data || [];
            lastErr = null;
            break;
          }
          lastErr = res.error;
          if (localPageSize > 250) localPageSize = Math.max(250, Math.floor(localPageSize / 2));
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

    const fetchAllPengeluaran = async () => {
      if (useCompositePeng) {
        const [minRes, maxRes] = await Promise.all([
          applyPengOrder(applyPengFilters(supabaseAdmin.from('rkat_pengeluaran').select('id')), true).limit(1),
          applyPengOrder(applyPengFilters(supabaseAdmin.from('rkat_pengeluaran').select('id')), false).limit(1),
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
            tasks.push(fetchPengRange(pStartExclusive, pEndInclusive));
          }
          const parts = await Promise.all(tasks);
          return parts.flat();
        }
      }
      return fetchPengRange(0, null);
    };

    let adjQuery = supabaseAdmin
      .from('rkat_penyesuaian')
      .select('*')
      .eq('tahun_anggaran', tahun);
    if (sumberVersi === 'v1') {
      adjQuery = adjQuery.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
    } else if (sumberVersi !== 'ALL') {
      adjQuery = adjQuery.eq('versi_anggaran', sumberVersi);
    }

    const [penerimaanRows, pengeluaranRows, adjRes] = await Promise.all([
      fetchAllPenerimaan(),
      fetchAllPengeluaran(),
      adjQuery
    ]);

    const adjList: any[] = adjRes.data || [];

    // Gabungkan penyesuaian (SK/Pimpinan) ke penerimaan dan pengeluaran
    adjList.forEach((adj: any) => {
      const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
      const target = (adj.target_laporan || '').toLowerCase().trim();
      if (target && target !== 'semua' && target !== 'proposal rkat') return;

      if (adj.modul === 'penerimaan') {
        const label = adj.nama_akun || adj.uraian || 'Penerimaan Lainnya';
        penerimaanRows.push({
          id: `adj-pen-${adj.id}`,
          format_proposal: label,
          kelompok_penerimaan: label,
          renterima_pagu: val,
          tahun: adj.tahun_anggaran,
          is_penyesuaian: true
        });
      } else if (adj.modul === 'pengeluaran') {
        const label = adj.nama_akun || adj.uraian || 'Lainnya';
        pengeluaranRows.push({
          id: `adj-peng-${adj.id}`,
          identifikasi_lain: label,
          tags: { 'proposal rkat': label },
          kategori_belanja: label,
          anggaran: val,
          tahun_anggaran: adj.tahun_anggaran,
          is_penyesuaian: true
        });
      }
    });

    const currentMap = new Map<number, { id?: number; anggaran: number; realisasi: number }>();
    (statisList || []).forEach((row: any) => {
      currentMap.set(row.akun_id, {
        id: row.id,
        anggaran: Number(row.anggaran) || 0,
        realisasi: Number(row.realisasi) || 0
      });
    });

    // 5. Hitung hierarki RKA dengan modul mapping terpadu (satu sumber)
    const calcResult = calculateRkaHierarchy({
      penerimaanRows,
      pengeluaranRows,
      akunList: akunList || []
    });

    // Hitung ulang bottom-up sum untuk baris is_sum pada data eksisting agar nilai induk eksisting konsisten dengan anak-anaknya
    for (let i = calcResult.rowValues.length - 1; i >= 0; i--) {
      const item = calcResult.rowValues[i];
      if (item.is_sum && item.level > 0) {
        const directChildren = calcResult.rowValues.filter(c => c.parent_id === item.id);
        if (directChildren.length > 0) {
          const sumAnggaran = directChildren.reduce((acc, c) => {
            const curChild = currentMap.get(c.id);
            return acc + (curChild ? curChild.anggaran : 0);
          }, 0);
          const curItem = currentMap.get(item.id);
          if (curItem) {
            curItem.anggaran = sumAnggaran;
          } else {
            currentMap.set(item.id, { anggaran: sumAnggaran, realisasi: 0 });
          }
        }
      }
    }

    // Hitung level 0 eksisting (JUMLAH PENERIMAAN, JUMLAH PENGELUARAN, SURPLUS)
    let curTotalPen = 0;
    let curTotalPeng = 0;
    calcResult.rowValues.forEach(r => {
      if (r.level === 1 && r.type === 'penerimaan') {
        const c = currentMap.get(r.id);
        curTotalPen += c ? c.anggaran : 0;
      } else if (r.level === 1 && r.type === 'pengeluaran') {
        const c = currentMap.get(r.id);
        curTotalPeng += c ? c.anggaran : 0;
      }
    });

    calcResult.rowValues.forEach(r => {
      const norm = r.keterangan?.trim().toUpperCase() || '';
      if (norm === 'JUMLAH PENERIMAAN') {
        const cur = currentMap.get(r.id);
        if (cur) cur.anggaran = curTotalPen;
      } else if (norm === 'JUMLAH PENGELUARAN') {
        const cur = currentMap.get(r.id);
        if (cur) cur.anggaran = curTotalPeng;
      } else if (norm.includes('SURPLUS/(DEFISIT) ANGGARAN') && !norm.includes('SEBELUMNYA')) {
        const cur = currentMap.get(r.id);
        if (cur) cur.anggaran = curTotalPen - curTotalPeng;
      }
    });

    // 6. Susun preview perbandingan baris demi baris
    let changedCount = 0;
    const previewRows = calcResult.rowValues.map(row => {
      const current = currentMap.get(row.id);
      const currentVal = current ? current.anggaran : 0;
      const newVal = row.pagu;
      const selisih = newVal - currentVal;
      const isChanged = selisih !== 0;
      if (isChanged) changedCount++;

      return {
        akun_id: row.id,
        keterangan: row.keterangan,
        level: row.level,
        is_sum: row.is_sum,
        is_bold: row.is_bold,
        parent_id: row.parent_id,
        matchCount: row.matchCount,
        nilai_saat_ini: currentVal,
        nilai_usulan_rka: newVal,
        selisih,
        status: !current ? 'new' : (isChanged ? 'changed' : 'same')
      };
    });

    // 7. Ambil daftar tahun yang tersedia di data RKA
    const [pYearsRes, eYearsRes] = await Promise.all([
      supabaseAdmin.from('rkat_penerimaan').select('tahun').limit(100),
      supabaseAdmin.from('rkat_pengeluaran').select('tahun_anggaran').limit(100)
    ]);
    const availableRkaYears = Array.from(new Set([
      ...(pYearsRes.data || []).map((x: any) => x.tahun),
      ...(eYearsRes.data || []).map((x: any) => x.tahun_anggaran)
    ])).filter(Boolean).sort().reverse();

    const matchedYearVersions = (versiList || []).filter((v: any) => Number(v.tahun_anggaran) === tahun);
    const sourceVersionRows = matchedYearVersions.length > 0 ? matchedYearVersions : (versiList || []);
    const uniqueVersionsMap = new Map<string, { kode: string; nama: string; isActive: boolean }>();
    sourceVersionRows.forEach((v: any) => {
      if (!v.kode_versi || uniqueVersionsMap.has(v.kode_versi)) return;
      uniqueVersionsMap.set(v.kode_versi, {
        kode: v.kode_versi,
        nama: v.nama_versi || v.kode_versi.toUpperCase(),
        isActive: v.status === 'aktif' || Boolean(v.is_default)
      });
    });

    const availableVersions = uniqueVersionsMap.size > 0
      ? Array.from(uniqueVersionsMap.values())
      : [
          { kode: 'v1', nama: 'v1 - Penetapan Awal', isActive: false },
          { kode: 'v2', nama: 'v2 - Telaah SA / Revisi', isActive: true }
        ];

    return NextResponse.json({
      success: true,
      tahun,
      versi,
      sumberVersi,
      availableVersions,
      availableRkaYears: availableRkaYears.length > 0 ? availableRkaYears : [2027, 2026, 2025],
      counts: {
        penerimaan: penerimaanRows.length,
        pengeluaran: pengeluaranRows.length,
        totalAccounts: (akunList || []).length,
        changedAccounts: changedCount
      },
      summary: {
        totalPenerimaan: calcResult.totalPenerimaan,
        totalPengeluaran: calcResult.totalPengeluaran,
        surplusDefisit: calcResult.surplusDefisit
      },
      auditStats: calcResult.auditStats,
      unmappedList: [
        ...calcResult.unmappedPenerimaan,
        ...calcResult.unmappedPengeluaran
      ],
      previewRows
    });
  } catch (err: any) {
    console.error('Error in GET /api/rka/komparasi-sync:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// POST: Terapkan / Simpan data hasil perhitungan RKA ke app_laporan_statis (dengan snapshot cadangan)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tahun, versi = 'Final', updates, isRollback = false, rollbackTimestamp } = body;

    if (!tahun || !Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ success: false, error: 'Parameter tahun dan updates wajib diisi' }, { status: 400 });
    }

    // 1. Ambil data nilai yang sudah ada saat ini untuk tahun & versi tersebut sebagai cadangan snapshot
    const { data: existingRows, error: exErr } = await supabaseAdmin
      .from('app_laporan_statis')
      .select('id, akun_id, anggaran, realisasi')
      .eq('tahun', tahun)
      .eq('versi', versi);
    if (exErr) throw exErr;

    const previousSnapshot = (existingRows || []).map((r: any) => ({
      akun_id: r.akun_id,
      anggaran: Number(r.anggaran) || 0,
      realisasi: Number(r.realisasi) || 0
    }));

    const existingMap = new Map<number, { id: number; realisasi: number }>();
    (existingRows || []).forEach((row: any) => {
      existingMap.set(row.akun_id, { id: row.id, realisasi: Number(row.realisasi) || 0 });
    });

    const toUpdate: any[] = [];
    const toInsert: any[] = [];

    updates.forEach((item: { akun_id: number; anggaran: number }) => {
      const exist = existingMap.get(item.akun_id);
      if (exist) {
        toUpdate.push({
          id: exist.id,
          akun_id: item.akun_id,
          tahun,
          versi,
          anggaran: item.anggaran,
          realisasi: exist.realisasi
        });
      } else {
        toInsert.push({
          akun_id: item.akun_id,
          tahun,
          versi,
          anggaran: item.anggaran,
          realisasi: 0
        });
      }
    });

    // 2. Eksekusi updates secara bertahap / upsert
    if (toUpdate.length > 0) {
      const { error: updErr } = await supabaseAdmin
        .from('app_laporan_statis')
        .upsert(toUpdate);
      if (updErr) throw updErr;
    }

    if (toInsert.length > 0) {
      const { error: insErr } = await supabaseAdmin
        .from('app_laporan_statis')
        .insert(toInsert);
      if (insErr) throw insErr;
    }

    return NextResponse.json({
      success: true,
      message: isRollback
        ? `Rollback Berhasil! Data telah dipulihkan ke versi sebelum penarikan (${rollbackTimestamp || 'sebelumnya'}).`
        : `Berhasil memperbarui ${updates.length} nilai anggaran untuk tahun ${tahun} (${versi})`,
      updated: toUpdate.length,
      inserted: toInsert.length,
      isRollback,
      snapshot: {
        id: `snap_${tahun}_${versi}_${Date.now()}`,
        timestamp: new Date().toISOString(),
        tahun,
        versi,
        totalUpdated: updates.length,
        previousSnapshot
      }
    });
  } catch (err: any) {
    console.error('Error in POST /api/rka/komparasi-sync:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

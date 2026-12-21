import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import {
  DEFAULT_EFISIENSI_CONFIG,
  EfisiensiConfig,
  evaluateRowEfisiensi,
} from '@/lib/rka/efisiensiHelper';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/rka/versi/efisiensi
 * Kloning versi RKA Kementerian (misal v3 -> v4) dengan penerapan efisiensi (%) di level baris
 * sesuai kriteria pengecualian (MAK 51*, honor, tunjangan/insentif, BPPTNBH, kata kunci kustom).
 * Versi sumber (v1/v3) tidak diubah sama sekali.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      source_versi = 'v3',
      target_kode_versi,
      target_nama_versi,
      tahun_anggaran = 2027,
      keterangan = '',
      config: rawConfig,
    } = body;

    if (!target_kode_versi || !target_nama_versi) {
      return NextResponse.json(
        { success: false, error: 'Kode versi dan Nama versi target wajib diisi!' },
        { status: 400 }
      );
    }

    const sourceKode = String(source_versi).trim().toLowerCase();
    const targetKode = String(target_kode_versi).trim().toLowerCase().replace(/\s+/g, '_');
    const targetNama = String(target_nama_versi).trim();
    const cleanTahun = parseInt(String(tahun_anggaran)) || 2027;

    if (sourceKode === targetKode) {
      return NextResponse.json(
        { success: false, error: 'Kode versi target tidak boleh sama dengan versi sumber!' },
        { status: 400 }
      );
    }

    const config: EfisiensiConfig = {
      ...DEFAULT_EFISIENSI_CONFIG,
      ...(rawConfig || {}),
    };
    const excludedSet = new Set(
      (config.excludedAccounts || []).map(a => String(a).trim().toLowerCase()).filter(Boolean)
    );
    const excludedSumberDanaSet = new Set(
      (config.excludedSumberDana || []).map(s => String(s).trim().toLowerCase()).filter(Boolean)
    );

    // 1. Daftarkan versi baru di rka_versi_anggaran
    const autoDesc =
      keterangan.trim() ||
      `Kloning dari ${sourceKode} dengan efisiensi ${config.persenEfisiensi}% per baris (${excludedSet.size} akun & ${excludedSumberDanaSet.size} sumber dana dikecualikan${
        config.kecualikanBpptnbh ? ', BPPTNBH dilindungi' : ''
      }${config.kecualikanKataKunci ? `, kata kunci: ${config.kecualikanKataKunci}` : ''})`;

    const { data: insertedVersi, error: insErr } = await supabaseAdmin
      .from('rka_versi_anggaran')
      .insert({
        kode_versi: targetKode,
        nama_versi: targetNama,
        tahun_anggaran: cleanTahun,
        modul: 'all',
        status: 'aktif',
        keterangan: autoDesc,
        is_default: false,
      })
      .select()
      .single();

    if (insErr) {
      if (insErr.message.includes('unique') || insErr.message.includes('duplicate')) {
        return NextResponse.json(
          { success: false, error: `Versi '${targetKode}' untuk tahun ${cleanTahun} sudah ada! Gunakan kode versi lain.` },
          { status: 400 }
        );
      }
      throw insErr;
    }

    // 1b. Jalur Cepat (Atomik di Postgres ~2-3 detik via RPC clone_rka_versi_fast)
    const excludedKeywordsArr = String(config.kecualikanKataKunci || '')
      .split(',')
      .map(k => k.trim().toLowerCase())
      .filter(Boolean);

    const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc('clone_rka_versi_fast', {
      p_source_versi: sourceKode,
      p_target_versi: targetKode,
      p_tahun: cleanTahun,
      p_persen_efisiensi: Math.max(0, Math.min(100, Number(config.persenEfisiensi) || 0)),
      p_excluded_accounts: Array.from(excludedSet),
      p_excluded_sumber_dana: Array.from(excludedSumberDanaSet),
      p_kecualikan_bpptnbh: Boolean(config.kecualikanBpptnbh),
      p_kecualikan_keywords: excludedKeywordsArr,
    });

    if (!rpcErr && rpcData) {
      return NextResponse.json({
        success: true,
        partial: false,
        fastRpc: true,
        data: insertedVersi,
        summary: {
          sourceVersi: sourceKode,
          targetVersi: targetKode,
          totalRows: Number(rpcData.total_rows) || 0,
          clonedOkPengeluaran: Number(rpcData.cloned_pengeluaran) || 0,
          affectedRows: Number(rpcData.affected_rows) || 0,
          protectedRows: Number(rpcData.protected_rows) || 0,
          totalSebelum: Number(rpcData.total_sebelum) || 0,
          totalSesudah: Number(rpcData.total_sesudah) || 0,
          totalEfisiensi: Number(rpcData.total_efisiensi) || 0,
          clonedPenerimaan: Number(rpcData.cloned_penerimaan) || 0,
          clonedPenyesuaian: Number(rpcData.cloned_penyesuaian) || 0,
        },
      });
    }

    // Jika RPC sudah terpasang tapi gagal (bukan function not found), batalkan metadata versi agar bersih
    const isRpcMissing =
      rpcErr?.code === '42883' ||
      rpcErr?.code === 'PGRST202' ||
      String(rpcErr?.message || '').toLowerCase().includes('could not find the function') ||
      String(rpcErr?.message || '').toLowerCase().includes('does not exist');

    if (rpcErr && !isRpcMissing) {
      await supabaseAdmin
        .from('rka_versi_anggaran')
        .delete()
        .eq('kode_versi', targetKode)
        .eq('tahun_anggaran', cleanTahun);
      return NextResponse.json(
        { success: false, error: `Gagal kloning versi (RPC): ${rpcErr.message}` },
        { status: 500 }
      );
    }

    // 2. Fallback: Kloning rkat_pengeluaran per baris jika RPC belum dipasang di Supabase
    const PAGE_SIZE = 1000;
    let lastId = 0;
    let totalRows = 0;
    let affectedRows = 0;
    let protectedRows = 0;
    let totalSebelum = 0;
    let totalSesudah = 0;
    let clonedOkPengeluaran = 0;
    const failedChunkMessages: string[] = [];

    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const insertChunkWithRetry = async (table: string, rows: any[], maxAttempts = 3) => {
      let lastErr: any = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const { error } = await supabaseAdmin.from(table).insert(rows);
        if (!error) return { ok: true, count: rows.length, error: null };
        lastErr = error;
        if (attempt < maxAttempts) await sleep(400 * attempt);
      }
      return { ok: false, count: 0, error: lastErr?.message || 'insert chunk error' };
    };

    const useCompositeOrder = sourceKode !== 'v1';

    for (let pageIdx = 0; pageIdx < 400; pageIdx++) {
      let sourcePeng: any[] | null = null;
      let srcErr: any = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        let q = supabaseAdmin
          .from('rkat_pengeluaran')
          .select('*')
          .eq('tahun_anggaran', cleanTahun)
          .gt('id', lastId);

        if (sourceKode === 'v1') {
          q = q.or('versi_anggaran.eq.v1,versi_anggaran.is.null').order('id', { ascending: true });
        } else {
          q = q.eq('versi_anggaran', sourceKode);
          if (useCompositeOrder) {
            q = q
              .order('versi_anggaran', { ascending: true })
              .order('tahun_anggaran', { ascending: true })
              .order('id', { ascending: true });
          } else {
            q = q.order('id', { ascending: true });
          }
        }

        const res = await q.limit(PAGE_SIZE);
        if (!res.error) {
          sourcePeng = res.data || [];
          srcErr = null;
          break;
        }
        srcErr = res.error;
        if (attempt < 3) await sleep(400 * attempt);
      }

      if (srcErr) {
        failedChunkMessages.push(`Read error (pengeluaran page ${pageIdx + 1}): ${srcErr.message}`);
        break;
      }
      if (!sourcePeng || sourcePeng.length === 0) break;

      const CHUNK_SIZE = 500;
      const chunks: any[][] = [];
      for (let i = 0; i < sourcePeng.length; i += CHUNK_SIZE) {
        const chunk = sourcePeng.slice(i, i + CHUNK_SIZE).map((row: any) => {
          const { id, created_at, updated_at, ...rest } = row;
          const ev = evaluateRowEfisiensi(row, config, excludedSet, excludedSumberDanaSet);
          totalRows++;
          totalSebelum += ev.originalAnggaran;
          totalSesudah += ev.newAnggaran;
          if (ev.affected) affectedRows++;
          else protectedRows++;

          return {
            ...rest,
            anggaran: ev.newAnggaran,
            versi_anggaran: targetKode,
          };
        });
        chunks.push(chunk);
      }

      const chunkResults = await Promise.all(
        chunks.map(chunk => insertChunkWithRetry('rkat_pengeluaran', chunk))
      );
      for (const r of chunkResults) {
        if (r.ok) clonedOkPengeluaran += r.count;
        else failedChunkMessages.push(`Pengeluaran: ${r.error}`);
      }

      lastId = sourcePeng[sourcePeng.length - 1].id;
      if (sourcePeng.length < PAGE_SIZE) break;
    }

    // 3. Kloning rkat_penerimaan dari versi sumber secara penuh (keyset pagination, utuh tidak dipotong)
    let clonedPenerimaan = 0;
    try {
      let lastPenId = 0;
      for (let pageIdx = 0; pageIdx < 100; pageIdx++) {
        let qPen = supabaseAdmin
          .from('rkat_penerimaan')
          .select('*')
          .eq('tahun', cleanTahun)
          .gt('id', lastPenId);
        qPen = sourceKode === 'v1'
          ? qPen.or('versi_anggaran.eq.v1,versi_anggaran.is.null')
          : qPen.eq('versi_anggaran', sourceKode);
        const { data: srcPen, error: penReadErr } = await qPen.order('id', { ascending: true }).limit(1000);
        if (penReadErr) {
          failedChunkMessages.push(`Read error (penerimaan): ${penReadErr.message}`);
          break;
        }
        if (!srcPen || srcPen.length === 0) break;

        const penChunks: any[][] = [];
        for (let i = 0; i < srcPen.length; i += 500) {
          penChunks.push(
            srcPen.slice(i, i + 500).map((row: any) => {
              const { id, created_at, updated_at, ...rest } = row;
              return { ...rest, versi_anggaran: targetKode };
            })
          );
        }
        const penRes = await Promise.all(
          penChunks.map(c => insertChunkWithRetry('rkat_penerimaan', c))
        );
        for (const r of penRes) {
          if (r.ok) clonedPenerimaan += r.count;
          else failedChunkMessages.push(`Penerimaan: ${r.error}`);
        }

        lastPenId = srcPen[srcPen.length - 1].id;
        if (srcPen.length < 1000) break;
      }
    } catch (e: any) {
      failedChunkMessages.push(`Penerimaan exception: ${e?.message || e}`);
    }

    // 4. Kloning rkat_penyesuaian dari versi sumber (utuh: RM, Penelitian, Equity)
    let clonedPenyesuaian = 0;
    try {
      let lastAdjId = 0;
      for (let pageIdx = 0; pageIdx < 20; pageIdx++) {
        let qAdj = supabaseAdmin
          .from('rkat_penyesuaian')
          .select('*')
          .eq('tahun_anggaran', cleanTahun)
          .gt('id', lastAdjId);
        qAdj = sourceKode === 'v1'
          ? qAdj.or('versi_anggaran.eq.v1,versi_anggaran.is.null')
          : qAdj.eq('versi_anggaran', sourceKode);
        const { data: srcAdj, error: adjReadErr } = await qAdj.order('id', { ascending: true }).limit(1000);
        if (adjReadErr) {
          failedChunkMessages.push(`Read error (penyesuaian): ${adjReadErr.message}`);
          break;
        }
        if (!srcAdj || srcAdj.length === 0) break;

        const chunk = srcAdj.map((row: any) => {
          const { id, created_at, updated_at, ...rest } = row;
          return { ...rest, versi_anggaran: targetKode };
        });
        const adjRes = await insertChunkWithRetry('rkat_penyesuaian', chunk);
        if (adjRes.ok) clonedPenyesuaian += adjRes.count;
        else failedChunkMessages.push(`Penyesuaian: ${adjRes.error}`);

        lastAdjId = srcAdj[srcAdj.length - 1].id;
        if (srcAdj.length < 1000) break;
      }
    } catch (e: any) {
      failedChunkMessages.push(`Penyesuaian exception: ${e?.message || e}`);
    }

    const hasPartialError = failedChunkMessages.length > 0;
    return NextResponse.json({
      success: true,
      partial: hasPartialError,
      data: insertedVersi,
      summary: {
        sourceVersi: sourceKode,
        targetVersi: targetKode,
        totalRows,
        clonedOkPengeluaran,
        affectedRows,
        protectedRows,
        totalSebelum,
        totalSesudah,
        totalEfisiensi: totalSebelum - totalSesudah,
        clonedPenerimaan,
        clonedPenyesuaian,
      },
      warning: hasPartialError ? failedChunkMessages[0] : undefined,
    });
  } catch (error: any) {
    console.error('Error cloning efficiency version:', error);
    return NextResponse.json({ success: false, error: error.message || 'Gagal kloning versi efisiensi' }, { status: 500 });
  }
}

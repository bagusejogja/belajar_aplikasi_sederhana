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

    // 2. Kloning rkat_pengeluaran per baris dengan composite index order + penerapan efisiensi
    const PAGE_SIZE = 1000;
    let lastId = 0;
    let totalRows = 0;
    let affectedRows = 0;
    let protectedRows = 0;
    let totalSebelum = 0;
    let totalSesudah = 0;
    let clonedOkPengeluaran = 0;
    const failedChunkMessages: string[] = [];

    const useCompositeOrder = sourceKode !== 'v1';

    for (let pageIdx = 0; pageIdx < 400; pageIdx++) {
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

      const { data: sourcePeng, error: srcErr } = await q.limit(PAGE_SIZE);
      if (srcErr) {
        failedChunkMessages.push(`Read error: ${srcErr.message}`);
        break;
      }
      if (!sourcePeng || sourcePeng.length === 0) break;

      const CHUNK_SIZE = 500;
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

        const { error: insChunkErr } = await supabaseAdmin.from('rkat_pengeluaran').insert(chunk);
        if (insChunkErr) {
          failedChunkMessages.push(insChunkErr.message || 'insert chunk error');
        } else {
          clonedOkPengeluaran += chunk.length;
        }
      }

      lastId = sourcePeng[sourcePeng.length - 1].id;
      if (sourcePeng.length < PAGE_SIZE) break;
    }

    // 3. Kloning rkat_penerimaan dari versi sumber (utuh, tidak dipotong)
    let clonedPenerimaan = 0;
    try {
      let qPen = supabaseAdmin.from('rkat_penerimaan').select('*').eq('tahun', cleanTahun);
      qPen = sourceKode === 'v1' ? qPen.or('versi_anggaran.eq.v1,versi_anggaran.is.null') : qPen.eq('versi_anggaran', sourceKode);
      const { data: srcPen } = await qPen.limit(5000);
      if (srcPen && srcPen.length > 0) {
        for (let i = 0; i < srcPen.length; i += 500) {
          const chunk = srcPen.slice(i, i + 500).map((row: any) => {
            const { id, created_at, updated_at, ...rest } = row;
            return { ...rest, versi_anggaran: targetKode };
          });
          const { error: penErr } = await supabaseAdmin.from('rkat_penerimaan').insert(chunk);
          if (!penErr) clonedPenerimaan += chunk.length;
        }
      }
    } catch (e) {
      console.warn('Skip clone penerimaan:', e);
    }

    // 4. Kloning rkat_penyesuaian dari versi sumber (utuh: RM, Penelitian, Equity)
    let clonedPenyesuaian = 0;
    try {
      let qAdj = supabaseAdmin.from('rkat_penyesuaian').select('*').eq('tahun_anggaran', cleanTahun);
      qAdj = sourceKode === 'v1' ? qAdj.or('versi_anggaran.eq.v1,versi_anggaran.is.null') : qAdj.eq('versi_anggaran', sourceKode);
      const { data: srcAdj } = await qAdj.limit(2000);
      if (srcAdj && srcAdj.length > 0) {
        const chunk = srcAdj.map((row: any) => {
          const { id, created_at, updated_at, ...rest } = row;
          return { ...rest, versi_anggaran: targetKode };
        });
        const { error: adjErr } = await supabaseAdmin.from('rkat_penyesuaian').insert(chunk);
        if (!adjErr) clonedPenyesuaian += chunk.length;
      }
    } catch (e) {
      console.warn('Skip clone penyesuaian:', e);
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

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// GET: Ambil daftar versi anggaran yang tersedia
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tahunParam = searchParams.get('tahun');
    const modulParam = searchParams.get('modul') || 'all';

    let hasMigrationRun = true;
    let versions: any[] = [];

    // 1. Coba ambil dari tabel master rka_versi_anggaran
    let q = supabaseAdmin
      .from('rka_versi_anggaran')
      .select('*')
      .order('kode_versi', { ascending: true })
      .order('id', { ascending: true });

    if (tahunParam && tahunParam !== 'ALL') {
      q = q.eq('tahun_anggaran', parseInt(tahunParam));
    }

    const { data: masterData, error: masterErr } = await q;

    if (masterErr) {
      // Jika tabel rka_versi_anggaran belum dibuat di Supabase
      hasMigrationRun = false;
      console.warn('rka_versi_anggaran table probe error:', masterErr.message);
    } else if (masterData && masterData.length > 0) {
      versions = masterData;
    }

    // 2. Jika master data kosong atau belum ada, sediakan fallback default v1
    if (versions.length === 0) {
      const targetYear = tahunParam && tahunParam !== 'ALL' ? parseInt(tahunParam) : 2025;
      versions = [
        {
          id: 1,
          kode_versi: 'v1',
          nama_versi: 'v1 - Murni (Penetapan Awal)',
          tahun_anggaran: targetYear,
          modul: 'all',
          status: 'aktif',
          is_default: true,
          keterangan: 'Basis data penetapan awal / usulan kementerian'
        }
      ];
    }

    // 3. Probe apakah kolom versi_anggaran sudah terpasang di rkat_pengeluaran
    const probeCol = await supabaseAdmin.from('rkat_pengeluaran').select('versi_anggaran').limit(1);
    const isColumnInstalled = !probeCol.error;

    return NextResponse.json({
      success: true,
      data: versions,
      hasMigrationRun: hasMigrationRun && isColumnInstalled,
      activeVersion: versions[0]?.kode_versi || 'v1'
    });
  } catch (error: any) {
    console.error('Error fetching rka_versi:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST: Buat versi baru (bisa kosong atau duplikasi dari versi sebelumnya)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      kode_versi,
      nama_versi,
      tahun_anggaran = 2025,
      modul = 'all',
      keterangan = '',
      salin_dari = null
    } = body;

    if (!kode_versi || !nama_versi) {
      return NextResponse.json({ success: false, error: 'Kode versi dan Nama versi wajib diisi!' }, { status: 400 });
    }

    const cleanKode = kode_versi.trim().toLowerCase().replace(/\s+/g, '_');
    const cleanNama = nama_versi.trim();
    const cleanTahun = parseInt(tahun_anggaran) || 2025;

    // 1. Simpan ke rka_versi_anggaran (selalu modul = 'all' agar 1 paket utuh Pengeluaran + Penerimaan + Penyesuaian)
    const { data: insertedVersi, error: insErr } = await supabaseAdmin
      .from('rka_versi_anggaran')
      .insert({
        kode_versi: cleanKode,
        nama_versi: cleanNama,
        tahun_anggaran: cleanTahun,
        modul: 'all',
        status: 'aktif',
        keterangan: keterangan.trim(),
        is_default: false
      })
      .select()
      .single();

    if (insErr) {
      // Jika duplicate key atau error tabel
      if (insErr.message.includes('unique') || insErr.message.includes('duplicate')) {
        return NextResponse.json({ success: false, error: `Versi '${cleanKode}' untuk tahun ${cleanTahun} sudah ada!` }, { status: 400 });
      }
      throw insErr;
    }

    let clonedCountPengeluaran = 0;
    let clonedCountPenerimaan = 0;
    let clonedCountPenyesuaian = 0;
    let clonedOkPengeluaran = 0;
    const failedChunkMessages: string[] = [];

    // 2. Jika diminta salin data dari versi yang sudah ada (misal salin dari 'v1' ke 'v2')
    if (salin_dari && salin_dari.trim()) {
      const sourceKode = salin_dari.trim().toLowerCase();

      // Jalur Cepat (Atomik di Postgres ~2-3 detik via RPC clone_rka_versi_fast)
      const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc('clone_rka_versi_fast', {
        p_source_versi: sourceKode,
        p_target_versi: cleanKode,
        p_tahun: cleanTahun,
        p_persen_efisiensi: 0,
        p_excluded_accounts: [],
        p_excluded_sumber_dana: [],
        p_kecualikan_bpptnbh: false,
        p_kecualikan_keywords: [],
      });

      if (!rpcErr && rpcData) {
        const cPeng = Number(rpcData.cloned_pengeluaran) || 0;
        const cPen = Number(rpcData.cloned_penerimaan) || 0;
        const cAdj = Number(rpcData.cloned_penyesuaian) || 0;
        return NextResponse.json({
          success: true,
          fastRpc: true,
          message: `Versi '${cleanNama}' berhasil dibuat! Berhasil menyalin ${cPeng} data belanja, ${cPen} data penerimaan, dan ${cAdj} data penyesuaian dari versi '${salin_dari}'.`,
          data: insertedVersi,
          clonedPengeluaran: cPeng,
          clonedPenerimaan: cPen,
          clonedPenyesuaian: cAdj
        });
      }

      const isRpcMissing =
        rpcErr?.code === '42883' ||
        rpcErr?.code === 'PGRST202' ||
        String(rpcErr?.message || '').toLowerCase().includes('could not find the function') ||
        String(rpcErr?.message || '').toLowerCase().includes('does not exist');

      if (rpcErr && !isRpcMissing) {
        await supabaseAdmin
          .from('rka_versi_anggaran')
          .delete()
          .eq('kode_versi', cleanKode)
          .eq('tahun_anggaran', cleanTahun);
        return NextResponse.json(
          { success: false, error: `Gagal menyalin versi (RPC): ${rpcErr.message}` },
          { status: 500 }
        );
      }

      // Fallback jika RPC belum terpasang: salin bertahap via HTTP
      {
        const PAGE_SIZE = 1000;
        let lastId = 0;
        let hasMore = true;

        while (hasMore) {
          let q = supabaseAdmin
            .from('rkat_pengeluaran')
            .select('*')
            .eq('tahun_anggaran', cleanTahun);

          if (sourceKode === 'v1') {
            q = q.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else {
            q = q.eq('versi_anggaran', sourceKode);
          }

          if (lastId > 0) {
            q = q.gt('id', lastId);
          }

          if (sourceKode !== 'v1') {
            q = q
              .order('versi_anggaran', { ascending: true })
              .order('tahun_anggaran', { ascending: true })
              .order('id', { ascending: true })
              .limit(PAGE_SIZE);
          } else {
            q = q.order('id', { ascending: true }).limit(PAGE_SIZE);
          }

          const { data: sourcePeng, error: srcPengErr } = await q;

          if (srcPengErr) {
            console.error('Error fetching source pengeluaran:', srcPengErr);
            break;
          }

          if (!sourcePeng || sourcePeng.length === 0) {
            break;
          }

          const CHUNK_SIZE = 500;
          const chunks: any[][] = [];
          for (let i = 0; i < sourcePeng.length; i += CHUNK_SIZE) {
            chunks.push(
              sourcePeng.slice(i, i + CHUNK_SIZE).map((row: any) => {
                const { id, created_at, updated_at, ...rest } = row;
                return {
                  ...rest,
                  versi_anggaran: cleanKode
                };
              })
            );
          }

          await Promise.all(
            chunks.map(async (chunk) => {
              let lastErr: any = null;
              for (let attempt = 1; attempt <= 3; attempt++) {
                const { error: insChunkErr } = await supabaseAdmin.from('rkat_pengeluaran').insert(chunk);
                if (!insChunkErr) {
                  clonedOkPengeluaran += chunk.length;
                  return;
                }
                lastErr = insChunkErr;
                if (attempt < 3) await new Promise(r => setTimeout(r, 400 * attempt));
              }
              console.error('Gagal menyalin chunk pengeluaran ke versi', cleanKode, lastErr?.message);
              failedChunkMessages.push(lastErr?.message || 'unknown error');
            })
          );

          clonedCountPengeluaran += sourcePeng.length;
          lastId = (sourcePeng[sourcePeng.length - 1] as any)?.id || 0;

          if (sourcePeng.length < PAGE_SIZE) {
            hasMore = false;
          }
        }
      }

      // Selalu salin Penerimaan secara otomatis (Paginated Loop agar mampu menyalin seluruh baris data)
      {
        const PAGE_SIZE = 1000;
        let lastId = 0;
        let hasMore = true;

        while (hasMore) {
          let q = supabaseAdmin
            .from('rkat_penerimaan')
            .select('*')
            .eq('tahun', cleanTahun);

          if (sourceKode === 'v1') {
            q = q.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
          } else {
            q = q.eq('versi_anggaran', sourceKode);
          }

          if (lastId > 0) {
            q = q.gt('id', lastId);
          }

          q = q.order('id', { ascending: true }).limit(PAGE_SIZE);

          const { data: sourcePen, error: srcPenErr } = await q;

          if (srcPenErr) {
            console.error('Error fetching source penerimaan:', srcPenErr);
            break;
          }

          if (!sourcePen || sourcePen.length === 0) {
            break;
          }

          const CHUNK_SIZE = 500;
          for (let i = 0; i < sourcePen.length; i += CHUNK_SIZE) {
            const chunk = sourcePen.slice(i, i + CHUNK_SIZE).map((row: any) => {
              const { id, created_at, updated_at, ...rest } = row;
              return {
                ...rest,
                versi_anggaran: cleanKode
              };
            });
            await supabaseAdmin.from('rkat_penerimaan').insert(chunk);
          }

          clonedCountPenerimaan += sourcePen.length;
          lastId = (sourcePen[sourcePen.length - 1] as any)?.id || 0;

          if (sourcePen.length < PAGE_SIZE) {
            hasMore = false;
          }
        }
      }

      // Salin Penyesuaian Anggaran
      let qPenyesuaian = supabaseAdmin
        .from('rkat_penyesuaian')
        .select('*')
        .eq('tahun_anggaran', cleanTahun);

      if (sourceKode === 'v1') {
        qPenyesuaian = qPenyesuaian.or('versi_anggaran.eq.v1,versi_anggaran.is.null');
      } else {
        qPenyesuaian = qPenyesuaian.eq('versi_anggaran', sourceKode);
      }

      const { data: sourcePenyesuaian } = await qPenyesuaian;
      if (sourcePenyesuaian && sourcePenyesuaian.length > 0) {
        const chunk = sourcePenyesuaian.map((row: any) => {
          const { id, created_at, updated_at, ...rest } = row;
          return {
            ...rest,
            versi_anggaran: cleanKode
          };
        });
        await supabaseAdmin.from('rkat_penyesuaian').insert(chunk);
        clonedCountPenyesuaian = sourcePenyesuaian.length;
      }
    }

    if (failedChunkMessages.length > 0) {
      return NextResponse.json({
        success: true,
        message: `Versi '${cleanNama}' dibuat, TETAPI penyalinan belanja TIDAK LENGKAP: ${clonedOkPengeluaran} dari ${clonedCountPengeluaran} baris tersalin (${failedChunkMessages.length} batch gagal: ${failedChunkMessages[0]}). Hapus versi ini lalu salin ulang.`,
        data: insertedVersi,
        partial: true
      });
    }

    return NextResponse.json({
      success: true,
      message: `Versi '${cleanNama}' berhasil dibuat!${salin_dari
          ? ` Berhasil menyalin ${clonedCountPengeluaran} data belanja, ${clonedCountPenerimaan} data penerimaan, dan ${clonedCountPenyesuaian} data penyesuaian dari versi '${salin_dari}'.`
          : ' Siap diisi data baru.'
        }`,
      data: insertedVersi,
      clonedPengeluaran: clonedCountPengeluaran,
      clonedPenerimaan: clonedCountPenerimaan,
      clonedPenyesuaian: clonedCountPenyesuaian
    });
  } catch (error: any) {
    console.error('Error in POST /api/rka/versi:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT: Update status versi (misal: 'aktif', 'terkunci')
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status, keterangan, nama_versi } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID versi tidak ditemukan' }, { status: 400 });
    }

    const updatePayload: any = {
      updated_at: new Date().toISOString()
    };
    if (status) updatePayload.status = status;
    if (keterangan !== undefined) updatePayload.keterangan = keterangan;
    if (nama_versi) updatePayload.nama_versi = nama_versi;

    const { data, error } = await supabaseAdmin
      .from('rka_versi_anggaran')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `Status versi '${data.nama_versi}' berhasil diperbarui menjadi '${data.status}'.`,
      data
    });
  } catch (error: any) {
    console.error('Error in PUT /api/rka/versi:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE: Hapus versi uji coba (terproteksi: v1, v3, default, dan versi terkunci tidak dapat dihapus)
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const kodeParam = (searchParams.get('kode_versi') || '').trim().toLowerCase();
    const tahunParam = parseInt(searchParams.get('tahun_anggaran') || '0');

    if (!kodeParam || !tahunParam) {
      return NextResponse.json(
        { success: false, error: 'Parameter kode_versi dan tahun_anggaran wajib diisi.' },
        { status: 400 }
      );
    }

    // Proteksi keras untuk versi utama (v1 Proposal RKAT & v3 RKA Kementerian dasar)
    const PROTECTED_CODES = new Set(['v1', 'v3']);
    if (PROTECTED_CODES.has(kodeParam)) {
      return NextResponse.json(
        { success: false, error: `Versi '${kodeParam}' adalah versi utama yang dilindungi dan tidak dapat dihapus.` },
        { status: 400 }
      );
    }

    const { data: existing } = await supabaseAdmin
      .from('rka_versi_anggaran')
      .select('*')
      .eq('kode_versi', kodeParam)
      .eq('tahun_anggaran', tahunParam)
      .maybeSingle();

    if (existing?.is_default || existing?.status === 'terkunci') {
      return NextResponse.json(
        { success: false, error: `Versi '${kodeParam}' berstatus default/terkunci dan tidak dapat dihapus.` },
        { status: 400 }
      );
    }

    // Jalur cepat & anti-timeout via RPC delete_rka_versi_fast (statement_timeout = 120s)
    const { data: rpcDel, error: rpcDelErr } = await supabaseAdmin.rpc('delete_rka_versi_fast', {
      p_kode_versi: kodeParam,
      p_tahun: tahunParam,
    });

    if (!rpcDelErr) {
      return NextResponse.json({
        success: true,
        fastRpc: true,
        deleted: rpcDel,
        message: `Versi uji coba '${kodeParam}' (TA ${tahunParam}) berhasil dihapus permanen.`,
      });
    }

    const isRpcMissing =
      rpcDelErr?.code === '42883' ||
      rpcDelErr?.code === 'PGRST202' ||
      String(rpcDelErr?.message || '').toLowerCase().includes('could not find the function') ||
      String(rpcDelErr?.message || '').toLowerCase().includes('does not exist');

    if (!isRpcMissing) {
      throw rpcDelErr;
    }

    // Fallback: Hapus data anak per versi pada tahun terkait
    const [delPeng, delPen, delAdj] = await Promise.all([
      supabaseAdmin
        .from('rkat_pengeluaran')
        .delete()
        .eq('tahun_anggaran', tahunParam)
        .eq('versi_anggaran', kodeParam),
      supabaseAdmin
        .from('rkat_penerimaan')
        .delete()
        .eq('tahun', tahunParam)
        .eq('versi_anggaran', kodeParam),
      supabaseAdmin
        .from('rkat_penyesuaian')
        .delete()
        .eq('tahun_anggaran', tahunParam)
        .eq('versi_anggaran', kodeParam),
    ]);

    if (delPeng.error) throw delPeng.error;
    if (delPen.error && !delPen.error.message.includes('does not exist')) throw delPen.error;
    if (delAdj.error && !delAdj.error.message.includes('does not exist')) throw delAdj.error;

    const { error: delMasterErr } = await supabaseAdmin
      .from('rka_versi_anggaran')
      .delete()
      .eq('kode_versi', kodeParam)
      .eq('tahun_anggaran', tahunParam);

    if (delMasterErr) throw delMasterErr;

    return NextResponse.json({
      success: true,
      message: `Versi uji coba '${kodeParam}' (TA ${tahunParam}) berhasil dihapus permanen.`,
    });
  } catch (error: any) {
    console.error('Error in DELETE /api/rka/versi:', error);
    return NextResponse.json({ success: false, error: error.message || 'Gagal menghapus versi' }, { status: 500 });
  }
}

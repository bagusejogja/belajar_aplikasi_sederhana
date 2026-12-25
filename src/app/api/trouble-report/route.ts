import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const TABLE = 'app_trouble_reports';
const BUCKET_NAME = 'trouble-screenshots';

function isTableMissing(error: any): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    String(error.message || '').includes(TABLE) ||
    String(error.message || '').includes('does not exist')
  );
}

// GET: Ambil daftar pelaporan trouble + ringkasan status
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const pic = searchParams.get('pic');
    const search = searchParams.get('search');

    let query = supabaseAdmin
      .from(TABLE)
      .select('*')
      .order('tanggal_input', { ascending: false })
      .order('id', { ascending: false });

    if (status && status !== 'ALL') {
      query = query.eq('status', status);
    }
    if (pic && pic !== 'ALL') {
      query = query.ilike('pic_it', `%${pic}%`);
    }
    if (search && search.trim()) {
      const q = search.trim();
      query = query.or(
        `kode_tiket.ilike.%${q}%,kendala.ilike.%${q}%,menu.ilike.%${q}%,url.ilike.%${q}%,pic_it.ilike.%${q}%,pelapor.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      if (isTableMissing(error)) {
        return NextResponse.json({
          success: true,
          hasTable: false,
          data: [],
          message: 'Tabel public.app_trouble_reports belum dibuat di Supabase.',
        });
      }
      throw error;
    }

    return NextResponse.json({
      success: true,
      hasTable: true,
      data: data || [],
    });
  } catch (err: any) {
    console.error('GET /api/trouble-report error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal memuat data pelaporan trouble', data: [] },
      { status: 500 }
    );
  }
}

// POST: Tambah pelaporan trouble baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const menu = String(body.menu || '').trim();
    const kendala = String(body.kendala || '').trim();

    if (!menu || !kendala) {
      return NextResponse.json(
        { success: false, error: 'Kolom Menu dan Kendala wajib diisi.' },
        { status: 400 }
      );
    }

    const tanggalInput = String(body.tanggal_input || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const dateTag = tanggalInput.replace(/-/g, '');
    const randNum = String(Math.floor(100 + Math.random() * 900));
    const kodeTiket = String(body.kode_tiket || `TRB-${dateTag}-${randNum}`).trim();
    const statusVal = ['Draft', 'Proses', 'Selesai'].includes(body.status) ? body.status : 'Draft';
    const prioritasVal = ['Rendah', 'Sedang', 'Tinggi', 'Kritis'].includes(body.prioritas) ? body.prioritas : 'Sedang';

    const record = {
      kode_tiket: kodeTiket,
      tanggal_input: tanggalInput,
      pelapor: String(body.pelapor || '').trim(),
      menu,
      url: String(body.url || '').trim(),
      kendala,
      prioritas: prioritasVal,
      pic_it: String(body.pic_it || '').trim(),
      gambar_url: String(body.gambar_url || '').trim(),
      gambar_path: String(body.gambar_path || '').trim(),
      status: statusVal,
      catatan_it: String(body.catatan_it || '').trim(),
      tanggal_selesai: statusVal === 'Selesai' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin.from(TABLE).insert([record]).select().single();
    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    console.error('POST /api/trouble-report error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal menyimpan laporan trouble' },
      { status: 500 }
    );
  }
}

// PUT: Edit laporan trouble atau update status cepat
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID laporan tidak valid.' }, { status: 400 });
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.tanggal_input !== undefined) updates.tanggal_input = String(body.tanggal_input).slice(0, 10);
    if (body.pelapor !== undefined) updates.pelapor = String(body.pelapor || '').trim();
    if (body.menu !== undefined) updates.menu = String(body.menu || '').trim();
    if (body.url !== undefined) updates.url = String(body.url || '').trim();
    if (body.kendala !== undefined) updates.kendala = String(body.kendala || '').trim();
    if (body.prioritas !== undefined && ['Rendah', 'Sedang', 'Tinggi', 'Kritis'].includes(body.prioritas)) {
      updates.prioritas = body.prioritas;
    }
    if (body.pic_it !== undefined) updates.pic_it = String(body.pic_it || '').trim();
    if (body.gambar_url !== undefined) updates.gambar_url = String(body.gambar_url || '').trim();
    if (body.gambar_path !== undefined) updates.gambar_path = String(body.gambar_path || '').trim();
    if (body.catatan_it !== undefined) updates.catatan_it = String(body.catatan_it || '').trim();
    if (body.status !== undefined && ['Draft', 'Proses', 'Selesai'].includes(body.status)) {
      updates.status = body.status;
      updates.tanggal_selesai = body.status === 'Selesai' ? new Date().toISOString() : null;
    }

    const { data, error } = await supabaseAdmin.from(TABLE).update(updates).eq('id', id).select().single();
    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    console.error('PUT /api/trouble-report error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal memperbarui laporan trouble' },
      { status: 500 }
    );
  }
}

// DELETE: Hapus laporan trouble (+ bersihkan file gambar di storage jika ada)
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID laporan tidak valid.' }, { status: 400 });
    }

    const { data: existing } = await supabaseAdmin.from(TABLE).select('gambar_path').eq('id', id).single();

    const { error } = await supabaseAdmin.from(TABLE).delete().eq('id', id);
    if (error) throw error;

    // Hapus file gambar terkait di folder storage (best-effort)
    const gPath = String(existing?.gambar_path || '').trim();
    if (gPath) {
      if (gPath.startsWith('local:')) {
        try {
          const rel = gPath.replace(/^local:/, '');
          const abs = path.join(process.cwd(), 'public', 'uploads', 'trouble', rel);
          if (fs.existsSync(abs)) fs.unlinkSync(abs);
        } catch {}
      } else {
        try {
          await supabaseAdmin.storage.from(BUCKET_NAME).remove([gPath]);
        } catch {}
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('DELETE /api/trouble-report error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal menghapus laporan trouble' },
      { status: 500 }
    );
  }
}

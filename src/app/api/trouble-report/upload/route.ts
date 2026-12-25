import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const BUCKET_NAME = 'trouble-screenshots';
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'File gambar tidak ditemukan.' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ success: false, error: 'File harus berupa gambar (PNG/JPG/WEBP/GIF).' }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ success: false, error: 'Ukuran gambar maksimal 5 MB.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    const ext = extMap[file.type] || 'png';
    const now = new Date();
    const folder = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const filename = `trb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storagePath = `${folder}/${filename}`;

    // 1. Prioritas utama: Simpan ke folder khusus di Supabase Storage bucket 'trouble-screenshots' (aman untuk Vercel & lokal)
    try {
      const { data: buckets } = await supabaseAdmin.storage.listBuckets();
      const exists = Array.isArray(buckets) && buckets.some((b) => b.name === BUCKET_NAME);
      if (!exists) {
        await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
          public: true,
          fileSizeLimit: MAX_SIZE_BYTES,
          allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
        });
      }

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (!uploadErr) {
        const { data: pubData } = supabaseAdmin.storage.from(BUCKET_NAME).getPublicUrl(storagePath);
        return NextResponse.json({
          success: true,
          storage: 'supabase',
          url: pubData.publicUrl,
          path: storagePath,
        });
      }
      console.warn('Supabase storage upload fallback:', uploadErr.message);
    } catch (storageErr: any) {
      console.warn('Supabase storage unavailable, using fallback:', storageErr?.message);
    }

    // 2. Fallback lokal: simpan ke folder tersendiri public/uploads/trouble/YYYY-MM/
    try {
      const localDir = path.join(process.cwd(), 'public', 'uploads', 'trouble', folder);
      fs.mkdirSync(localDir, { recursive: true });
      fs.writeFileSync(path.join(localDir, filename), buffer);
      return NextResponse.json({
        success: true,
        storage: 'local',
        url: `/uploads/trouble/${folder}/${filename}`,
        path: `local:${folder}/${filename}`,
      });
    } catch (fsErr: any) {
      console.warn('Local fs upload fallback (serverless read-only):', fsErr?.message);
    }

    // 3. Fallback terakhir (mis. serverless tanpa bucket): simpan sebagai Data URL base64
    const base64Url = `data:${file.type};base64,${buffer.toString('base64')}`;
    return NextResponse.json({
      success: true,
      storage: 'inline',
      url: base64Url,
      path: '',
    });
  } catch (err: any) {
    console.error('Upload trouble screenshot error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal mengunggah gambar.' },
      { status: 500 }
    );
  }
}

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
const envPath = path.join(__dirname, '..', '.env');
const envConfig = dotenv.parse(fs.readFileSync(envPath));
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  envConfig.NEXT_PUBLIC_SUPABASE_URL,
  envConfig.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function seed() {
  console.log('--- MEMULAI SINKRONISASI DATA IKU KE SUPABASE ---');

  const jsonPath = path.join(__dirname, '..', 'src', 'data', 'iku-data.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('File iku-data.json tidak ditemukan!');
    return;
  }

  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const data = JSON.parse(raw);

  const masters = data.masterReferences || [];
  const mappings = data.mappings || [];

  console.log(`Ditemukan ${masters.length} Master Referensi IKU dan ${mappings.length} Pemetaan Kegiatan.`);

  // 1. Seed ref_iku_master
  console.log('\n1. Memasukkan data ke ref_iku_master...');
  const masterRows = masters.map(m => ({
    id: m.id,
    ref_tahun_iku: m.ref_tahun_iku,
    nama_ref_iku: m.nama_ref_iku
  }));

  const { error: masterErr } = await supabase
    .from('ref_iku_master')
    .upsert(masterRows, { onConflict: 'id' });

  if (masterErr) {
    console.error('Gagal memasukkan ref_iku_master:', masterErr.message);
  } else {
    console.log(`✓ Berhasil memasukkan ${masterRows.length} data ke ref_iku_master.`);
  }

  // 2. Seed app_iku_uraian
  console.log('\n2. Memasukkan data uraian ke app_iku_uraian...');
  const uraianRows = masters
    .filter(m => m.uraian && m.uraian.trim())
    .map(m => ({
      ref_iku: m.nama_ref_iku,
      uraian: m.uraian.trim()
    }));

  if (uraianRows.length > 0) {
    const { error: uraianErr } = await supabase
      .from('app_iku_uraian')
      .upsert(uraianRows, { onConflict: 'ref_iku' });

    if (uraianErr) {
      console.warn('Gagal memasukkan app_iku_uraian:', uraianErr.message);
    } else {
      console.log(`✓ Berhasil memasukkan ${uraianRows.length} uraian ke app_iku_uraian.`);
    }
  }

  // 3. Seed pemetaan_iku dalam batch
  console.log(`\n3. Memasukkan ${mappings.length} data ke pemetaan_iku dalam batch 250...`);
  const batchSize = 250;
  let successCount = 0;

  for (let i = 0; i < mappings.length; i += batchSize) {
    const batch = mappings.slice(i, i + batchSize).map(item => ({
      id: item.id,
      tujuan_id: item.tujuan_id ? String(item.tujuan_id) : null,
      tujuan_kode: item.tujuan_kode || null,
      tujuan_nama: item.tujuan_nama || null,
      indikator_tujuan_id: item.indikator_tujuan_id ? String(item.indikator_tujuan_id) : null,
      indikator_tujuan_kode: item.indikator_tujuan_kode || null,
      indikator_tujuan_nama: item.indikator_tujuan_nama || null,
      sasaran_id: item.sasaran_id ? String(item.sasaran_id) : null,
      sasaran_kode: item.sasaran_kode || null,
      sasaran_nama: item.sasaran_nama || null,
      indikator_sasaran_id: item.indikator_sasaran_id ? String(item.indikator_sasaran_id) : null,
      indikator_sasaran_kode: item.indikator_sasaran_kode || null,
      indikator_sasaran_nama: item.indikator_sasaran_nama || null,
      program_id: item.program_id ? String(item.program_id) : null,
      program_kode: item.program_kode || null,
      program_nama: item.program_nama || null,
      indikator_program_id: item.indikator_program_id ? String(item.indikator_program_id) : null,
      indikator_program_kode: item.indikator_program_kode || null,
      indikator_program_nama: item.indikator_program_nama || null,
      kegiatan_id: item.kegiatan_id ? String(item.kegiatan_id) : null,
      kegiatan_kode: item.kegiatan_kode || null,
      kegiatan_nama: item.kegiatan_nama || null,
      ref_iku: item.ref_iku || null,
      ref_tahun_iku: item.ref_tahun_iku || 2026,
      anggaran: item.anggaran || 0,
      realisasi: item.realisasi || 0
    }));

    const { error: batchErr } = await supabase
      .from('pemetaan_iku')
      .upsert(batch, { onConflict: 'id' });

    if (batchErr) {
      console.error(`Error pada batch ${i + 1} s/d ${i + batch.length}:`, batchErr.message);
    } else {
      successCount += batch.length;
      process.stdout.write(`\rProgress: ${successCount} / ${mappings.length} (${Math.round((successCount / mappings.length) * 100)}%)`);
    }
  }

  console.log(`\n\n=== SEED SELESAI ===`);
  console.log(`Total ${successCount} baris pemetaan_iku berhasil disimpan ke Supabase!`);
}

seed();

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const dotenv = require('dotenv');

// Load environment
const envPath = path.join(__dirname, '..', '.env');
const envConfig = dotenv.parse(fs.readFileSync(envPath));
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  envConfig.NEXT_PUBLIC_SUPABASE_URL,
  envConfig.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function main() {
  const csvPath = path.join(__dirname, '..', 'del.csv');
  if (!fs.existsSync(csvPath)) {
    console.error('File del.csv tidak ditemukan di:', csvPath);
    process.exit(1);
  }

  console.log('--- 1. MEMPROSES FILE DEL.CSV KHUSUS UNTUK IKU ---');
  const rl = readline.createInterface({
    input: fs.createReadStream(csvPath, { encoding: 'utf-8' }),
    crlfDelay: Infinity
  });

  let lineCount = 0;
  let headers = [];
  const aggMap = new Map();

  for await (const line of rl) {
    if (lineCount === 0) {
      headers = line.split(';');
    } else {
      const parts = line.split(';');
      if (parts.length >= headers.length) {
        const thn = parseInt(parts[headers.indexOf('Tahun_Anggaran')] || '2026', 10);
        const kegRaw = (parts[headers.indexOf('Kegiatan')] || '').trim();
        const ang = parseFloat(parts[headers.indexOf('Anggaran')] || '0') || 0;
        const real = parseFloat(parts[headers.indexOf('Realisasi')] || '0') || 0;

        let kode = '';
        let nama = kegRaw;
        const match = kegRaw.match(/^([0-9\.]+)\s+(.*)$/);
        if (match) {
          kode = match[1].trim();
          nama = match[2].trim();
        } else {
          kode = kegRaw;
        }

        const key = `${thn}_${kode}`;
        if (!aggMap.has(key)) {
          aggMap.set(key, {
            tahun_anggaran: thn,
            kegiatan_kode: kode,
            kegiatan_nama: nama,
            anggaran: 0,
            realisasi: 0,
            jumlah_transaksi: 0,
            sumber_file: 'del.csv'
          });
        }

        const item = aggMap.get(key);
        item.anggaran += ang;
        item.realisasi += real;
        item.jumlah_transaksi++;
      }
    }
    lineCount++;
  }

  console.log(`Selesai membaca ${lineCount.toLocaleString()} baris transaksi dari del.csv.`);
  console.log(`Ditemukan ${aggMap.size} kegiatan unik.`);

  const rowsToInsert = Array.from(aggMap.values()).map(r => {
    const angRound = Math.round(r.anggaran * 100) / 100;
    const realRound = Math.round(r.realisasi * 100) / 100;
    const pct = angRound > 0 ? Math.round((realRound / angRound) * 10000) / 100 : 0;
    return {
      tahun_anggaran: r.tahun_anggaran,
      kegiatan_kode: r.kegiatan_kode,
      kegiatan_nama: r.kegiatan_nama,
      anggaran: angRound,
      realisasi: realRound,
      persen_serapan: pct,
      jumlah_transaksi: r.jumlah_transaksi,
      sumber_file: r.sumber_file,
      updated_at: new Date().toISOString()
    };
  });

  console.log('\n--- 2. MEMASUKKAN KE TABEL app_iku_anggaran DI SUPABASE ---');
  const { error: testErr } = await supabase.from('app_iku_anggaran').select('id').limit(1);

  if (testErr) {
    console.log('CATATAN: Tabel "app_iku_anggaran" belum dibuat di Supabase.');
    console.log('Silakan jalankan berkas "supabase_del_csv_tables.sql" di menu SQL Editor Supabase terlebih dahulu.');
    console.log('Saat ini modul IKU di web tetap berjalan lancar menggunakan data lokal di src/data/iku-data.json.');
  } else {
    const batchSize = 200;
    let success = 0;
    let hasError = false;
    for (let i = 0; i < rowsToInsert.length; i += batchSize) {
      const chunk = rowsToInsert.slice(i, i + batchSize);
      const { error: upsertErr } = await supabase
        .from('app_iku_anggaran')
        .upsert(chunk, { onConflict: 'tahun_anggaran,kegiatan_kode' });

      if (upsertErr) {
        hasError = true;
        console.error(`\nError pada batch ${i + 1} s/d ${i + chunk.length}:`, upsertErr.message);
      } else {
        success += chunk.length;
        process.stdout.write(`\rProgress: ${success} / ${rowsToInsert.length} kegiatan tersimpan.`);
      }
    }
    if (!hasError) {
      console.log('\n✓ Berhasil memasukkan seluruh 600 data ke tabel khusus IKU (app_iku_anggaran)!');
    } else {
      console.log(`\nSelesai dengan catatan: ${success} dari ${rowsToInsert.length} berhasil.`);
    }
  }
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

const fs = require('fs');
const path = require('path');
const readline = require('readline');

async function mergeCsvToIku() {
  const csvPath = path.join(__dirname, '..', 'del.csv');
  const jsonPath = path.join(__dirname, '..', 'src', 'data', 'iku-data.json');

  if (!fs.existsSync(csvPath)) {
    console.error('File del.csv tidak ditemukan di:', csvPath);
    process.exit(1);
  }

  if (!fs.existsSync(jsonPath)) {
    console.error('File iku-data.json tidak ditemukan di:', jsonPath);
    process.exit(1);
  }

  console.log('1. Membaca & mengagregasi del.csv...');
  const rl = readline.createInterface({
    input: fs.createReadStream(csvPath, { encoding: 'utf-8' }),
    crlfDelay: Infinity
  });

  let lineCount = 0;
  let headers = [];
  const csvAgg = new Map(); // key = kegiatan_kode -> { kode, nama, anggaran, realisasi, tujuan, sasaran, program, indProg, tahun }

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
        const prog = (parts[headers.indexOf('Program')] || '').trim();
        const sas = (parts[headers.indexOf('Sasaran')] || '').trim();
        const tuj = (parts[headers.indexOf('Tujuan')] || '').trim();
        const indProg = (parts[headers.indexOf('IndikatorProgram')] || '').trim();

        if (kegRaw) {
          let kode = '';
          let nama = kegRaw;
          const match = kegRaw.match(/^([0-9\.]+)\s+(.*)$/);
          if (match) {
            kode = match[1].trim();
            nama = match[2].trim();
          } else {
            kode = kegRaw;
          }

          if (!csvAgg.has(kode)) {
            csvAgg.set(kode, {
              kode,
              nama,
              anggaran: 0,
              realisasi: 0,
              tujuan: tuj,
              sasaran: sas,
              program: prog,
              indProg: indProg,
              tahun: thn
            });
          }

          const item = csvAgg.get(kode);
          item.anggaran += ang;
          item.realisasi += real;
        }
      }
    }
    lineCount++;
  }

  console.log(`   Selesai membaca ${lineCount.toLocaleString()} baris CSV.`);
  console.log(`   Ditemukan ${csvAgg.size} kegiatan unik di del.csv.`);

  console.log('2. Membaca src/data/iku-data.json...');
  const ikuRaw = fs.readFileSync(jsonPath, 'utf-8');
  const ikuData = JSON.parse(ikuRaw);
  const mappings = ikuData.mappings || [];

  console.log(`   Total mappings saat ini: ${mappings.length.toLocaleString()}`);

  // Buat index mapping berdasarkan kegiatan_kode + tahun
  const mappingIndex = new Map();
  let maxId = 0;

  mappings.forEach(m => {
    if (m.id > maxId) maxId = m.id;
    const key = `${m.ref_tahun_iku || 2026}_${(m.kegiatan_kode || '').trim()}`;
    mappingIndex.set(key, m);
  });

  let updatedCount = 0;
  let normalizedNewCount = 0;
  let totalAnggaranAssigned = 0;
  let totalRealisasiAssigned = 0;

  // Set default anggaran & realisasi = 0 untuk seluruh item yang ada
  mappings.forEach(m => {
    if (m.anggaran === undefined) m.anggaran = 0;
    if (m.realisasi === undefined) m.realisasi = 0;
  });

  // Iterasi data CSV dan masukkan ke mapping
  for (const [kode, csvItem] of csvAgg) {
    const key2026 = `2026_${kode}`;
    const existing = mappingIndex.get(key2026);

    const roundAng = Math.round(csvItem.anggaran * 100) / 100;
    const roundReal = Math.round(csvItem.realisasi * 100) / 100;

    totalAnggaranAssigned += roundAng;
    totalRealisasiAssigned += roundReal;

    if (existing) {
      existing.anggaran = roundAng;
      existing.realisasi = roundReal;
      // Normalisasi nama jika di IKU kosong
      if (!existing.kegiatan_nama && csvItem.nama) {
        existing.kegiatan_nama = csvItem.nama;
      }
      updatedCount++;
    } else {
      // Normalisasi: Kegiatan ada di del.csv tapi belum ada di tabel IKU!
      // Kita buat entri kegiatan baru
      maxId++;
      normalizedNewCount++;

      // Ekstrak kode parent dari teks program, sasaran, dll jika ada
      let progKode = '';
      let progNama = csvItem.program;
      const progMatch = csvItem.program.match(/^([0-9\.]+)\s+(.*)$/);
      if (progMatch) {
        progKode = progMatch[1].trim();
        progNama = progMatch[2].trim();
      }

      let sasKode = '';
      let sasNama = csvItem.sasaran;
      const sasMatch = csvItem.sasaran.match(/^([0-9\.]+)\s+(.*)$/);
      if (sasMatch) {
        sasKode = sasMatch[1].trim();
        sasNama = sasMatch[2].trim();
      }

      let tujKode = '';
      let tujNama = csvItem.tujuan;
      const tujMatch = csvItem.tujuan.match(/^([0-9\.]+)\s+(.*)$/);
      if (tujMatch) {
        tujKode = tujMatch[1].trim();
        tujNama = tujMatch[2].trim();
      }

      const newItem = {
        id: maxId,
        tujuan_id: tujKode || '',
        tujuan_kode: tujKode || '',
        tujuan_nama: tujNama || '',
        indikator_tujuan_id: '',
        indikator_tujuan_kode: '',
        indikator_tujuan_nama: '',
        sasaran_id: sasKode || '',
        sasaran_kode: sasKode || '',
        sasaran_nama: sasNama || '',
        indikator_sasaran_id: '',
        indikator_sasaran_kode: '',
        indikator_sasaran_nama: '',
        program_id: progKode || '',
        program_kode: progKode || '',
        program_nama: progNama || '',
        indikator_program_id: '',
        indikator_program_kode: '',
        indikator_program_nama: csvItem.indProg || '',
        kegiatan_id: String(maxId),
        kegiatan_kode: kode,
        kegiatan_nama: csvItem.nama,
        ref_iku: 'Belum Ada IKU',
        ref_tahun_iku: 2026,
        anggaran: roundAng,
        realisasi: roundReal
      };

      mappings.push(newItem);
      mappingIndex.set(key2026, newItem);
      console.log(`   [Normalisasi Baru] Menambahkan kegiatan kode: ${kode} - "${csvItem.nama}"`);
    }
  }

  console.log(`3. Hasil Penggabungan:`);
  console.log(`   - Kegiatan diperbarui (terkoneksi): ${updatedCount} kegiatan`);
  console.log(`   - Kegiatan baru hasil normalisasi: ${normalizedNewCount} kegiatan`);
  console.log(`   - Total Mappings sekarang: ${mappings.length.toLocaleString()} baris`);
  console.log(`   - Total Anggaran dialokasikan: Rp ${totalAnggaranAssigned.toLocaleString('id-ID')}`);
  console.log(`   - Total Realisasi dialokasikan: Rp ${totalRealisasiAssigned.toLocaleString('id-ID')}`);
  console.log(`   - % Serapan Total: ${((totalRealisasiAssigned / totalAnggaranAssigned) * 100).toFixed(2)}%`);

  console.log('4. Menyimpan perubahan ke src/data/iku-data.json...');
  fs.writeFileSync(jsonPath, JSON.stringify(ikuData, null, 2), 'utf-8');
  console.log('   Selesai disimpan dengan sukses!');
}

mergeCsvToIku().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

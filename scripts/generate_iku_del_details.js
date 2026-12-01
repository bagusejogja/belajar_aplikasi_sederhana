const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const readline = require('readline');

async function generate() {
  const csvPath = path.join(__dirname, '..', 'del.csv');
  const outGzPath = path.join(__dirname, '..', 'src', 'data', 'iku-del-details.json.gz');
  const outMetaPath = path.join(__dirname, '..', 'src', 'data', 'iku-detail-meta.json');

  if (!fs.existsSync(csvPath)) {
    console.error('File del.csv tidak ditemukan di:', csvPath);
    process.exit(1);
  }

  console.log('Membaca del.csv dan membangun indeks detail per kegiatan & unit...');
  const rl = readline.createInterface({
    input: fs.createReadStream(csvPath, { encoding: 'utf-8' }),
    crlfDelay: Infinity
  });

  let lineCount = 0;
  let headers = [];
  const idx = {};
  const byKode = {}; // kode -> { [unit]: Array<[lingkup, akunDetail, sumberDana, uraianBelanja, anggaran, realisasi, prioritas, approve, dbId]> }

  let parsedRows = 0;
  let totalAnggaran = 0;
  let totalRealisasi = 0;

  for await (const line of rl) {
    if (lineCount === 0) {
      headers = line.split(';').map(h => h.trim());
      headers.forEach((h, i) => { idx[h] = i; });
    } else if (line.trim()) {
      const p = line.split(';');
      if (p.length >= 22) {
        const tahun = (p[idx['Tahun_Anggaran']] || '2026').trim();
        const unit = (p[idx['Unit']] || '').trim() || 'Tanpa Unit';
        const kegRaw = (p[idx['Kegiatan']] || '').trim();
        const lingkup = (p[idx['Lingkup_Kegiatan']] || '').trim();
        const sumber = (p[idx['sumberdanaNama']] || '').trim();
        const prioritas = (p[idx['Prioritas']] || '').trim();
        const akun = (p[idx['AkunDetail']] || p[idx['SubAkun']] || p[idx['AkunUtama']] || '').trim();

        // Kolom kanan selalu pasti: Anggaran, Realisasi, rncnpengeluaranIsAprove, db_id
        // Karena Uraian_belanja terkadang mengandung tanda ';'
        const dbId = (p[p.length - 1] || '').trim();
        const approve = (p[p.length - 2] || '').trim();
        const real = parseFloat(p[p.length - 3] || '0') || 0;
        const ang = parseFloat(p[p.length - 4] || '0') || 0;
        const uraian = p.slice(idx['Uraian_belanja'], p.length - 4).join(';').trim();

        if (kegRaw) {
          const match = kegRaw.match(/^([0-9\.]+)\s+(.*)$/);
          const kode = match ? match[1].trim() : kegRaw;
          const key = `${tahun}_${kode}`;

          if (!byKode[key]) byKode[key] = {};
          if (!byKode[key][unit]) byKode[key][unit] = [];
          byKode[key][unit].push([lingkup, akun, sumber, uraian, ang, real, prioritas, approve, dbId]);

          parsedRows++;
          totalAnggaran += ang;
          totalRealisasi += real;
        }
      }
    }
    lineCount++;
  }

  // Bangun metadata ringkas per tahun_kode untuk badge cepat di daftar kegiatan
  const meta = {};
  for (const [key, unitMap] of Object.entries(byKode)) {
    const units = Object.keys(unitMap);
    let rows = 0;
    for (const u of units) {
      rows += unitMap[u].length;
    }
    meta[key] = { units: units.length, rows };
  }

  const jsonStr = JSON.stringify(byKode);
  const gz = zlib.gzipSync(jsonStr, { level: 9 });
  fs.writeFileSync(outGzPath, gz);
  fs.writeFileSync(outMetaPath, JSON.stringify(meta));

  console.log('Selesai!');
  console.log('- Total baris diproses:', parsedRows);
  console.log('- Total kunci tahun_kegiatan:', Object.keys(byKode).length);
  console.log('- Total Anggaran:', Math.round(totalAnggaran).toLocaleString('id-ID'));
  console.log('- Total Realisasi:', Math.round(totalRealisasi).toLocaleString('id-ID'));
  console.log('- Ukuran iku-del-details.json.gz:', Math.round(gz.length / 1024), 'KB');
  console.log('- Ukuran iku-detail-meta.json:', Math.round(fs.statSync(outMetaPath).size / 1024), 'KB');
}

generate().catch(err => {
  console.error(err);
  process.exit(1);
});

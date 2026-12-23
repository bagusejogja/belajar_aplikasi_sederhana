export interface KinerjaRow {
  no_sasaran: string;
  sasaran: string;
  no_iku: string;
  iku: string;
  satuan: string;
  target_2026: string;
  prognosis_2026: string;
  target_2027: string;
}

export const DEFAULT_KINERJA_ROWS: KinerjaRow[] = [
  {
    no_sasaran: '1',
    sasaran: 'Talenta',
    no_iku: '1',
    iku: 'Angka Efisiensi Edukasi perguruan tinggi (AEE PT)',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '2',
    iku: 'Persentase lulusan pendidikan tinggi program diploma satu, diploma dua, diploma tiga, diploma empat/sarjana terapan, dan sarjana yang langsung bekerja, berwirausaha, atau melanjutkan studi dalam jangka waktu 1 (satu) tahun setelah kelulusan, serta sudah bekerja, atau berwirausaha sebelum lulus kuliah',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3',
    iku: 'Persentase mahasiswa program Diploma dan Sarjana yang berkegiatan/meraih prestasi di luar program studi',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '2',
    sasaran: 'Inovasi',
    no_iku: '1',
    iku: 'Persentase dosen perguruan tinggi yang mendapatkan rekognisi internasional atau hasil penelitiannya diterapkan oleh masyarakat',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '2',
    iku: 'Persentase luaran hasil kerja sama dan hilirisasi antara perguruan tinggi dengan industry/lembaga',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3',
    iku: 'Persentase publikasi bereputasi internasional (Scopus/WoS)',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '3',
    sasaran: 'Kontribusi/dedikasi pada masyarakat',
    no_iku: '1',
    iku: 'Persentase keterlibatan perguruan tinggi dalam SDG 1 (Tanpa Kemiskinan), SDG 4 (Pendidikan Berkualitas), SDG 17 (Kemitraan), dan 2 (dua) SDGs lain sesuai keunggulan',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '2',
    iku: 'Persentase Sumber Daya Manusia (SDM) perguruan tinggi yang terlibat langsung dalam penyusunan kebijakan (nasional/daerah/industri)',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '4',
    sasaran: 'Tata kelola berintegritas',
    no_iku: '1',
    iku: 'Persentase pendapatan/penghasilan dari bidang nonakademik (selain UKT/uang kuliah)',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '2',
    iku: 'Zona integritas yang terdiri dari Wilayah Bebas dari Korupsi (WBK) dan Wilayah Birokrasi Bersih dan Melayani (WBBM)',
    satuan: 'Unit Kerja',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3.a',
    iku: 'Hasil audit atas Laporan Keuangan perguruan tinggi',
    satuan: 'Opini',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3.b',
    iku: 'Predikat Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) Perguruan Tinggi',
    satuan: 'Predikat',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3.c',
    iku: 'Pencegahan dan Penanganan Pelanggaran Integritas Akademik',
    satuan: 'Laporan',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '3.d',
    iku: 'Pencegahan dan Penanganan Anti Kekerasan; Anti Narkotika; Psikotropika dan Bahan Adiktif Berbahaya lainnya (narkoba); dan Anti Korupsi',
    satuan: '%',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '4',
    iku: 'Ketersediaan perencanaan strategis peningkatan kesejahteraan dosen',
    satuan: 'Dokumen',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
  {
    no_sasaran: '',
    sasaran: '',
    no_iku: '5',
    iku: 'Nilai Kinerja Anggaran atas Pelaksanaan RKA-K/L',
    satuan: 'Nilai',
    target_2026: '',
    prognosis_2026: '',
    target_2027: '',
  },
];

export function getKinerjaStorageKey(tahun: string | number, versi: string) {
  return `rka_kemen_kinerja_v2_${tahun}_${(versi || 'awal').toLowerCase()}`;
}

export function hasKinerjaFilled(rows: KinerjaRow[]): boolean {
  return (rows || []).some(
    (r) =>
      String(r.target_2026 || '').trim() !== '' ||
      String(r.prognosis_2026 || '').trim() !== '' ||
      String(r.target_2027 || '').trim() !== ''
  );
}

export function loadKinerjaRows(tahun: string | number, versi: string): KinerjaRow[] {
  if (typeof window === 'undefined') return DEFAULT_KINERJA_ROWS.map((r) => ({ ...r }));
  try {
    const raw = localStorage.getItem(getKinerjaStorageKey(tahun, versi));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && hasKinerjaFilled(parsed)) return parsed;
    }
    // Fallback: cari versi lain pada tahun yang sama jika versi ini masih kosong
    const prefix = `rka_kemen_kinerja_v2_${tahun}_`;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        const altRaw = localStorage.getItem(k);
        if (altRaw) {
          const altParsed = JSON.parse(altRaw);
          if (Array.isArray(altParsed) && altParsed.length > 0 && hasKinerjaFilled(altParsed)) {
            return altParsed;
          }
        }
      }
    }
  } catch (e) {
    console.warn('Gagal memuat kinerja dari localStorage:', e);
  }
  return DEFAULT_KINERJA_ROWS.map((r) => ({ ...r }));
}

export function saveKinerjaRows(tahun: string | number, versi: string, rows: KinerjaRow[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getKinerjaStorageKey(tahun, versi), JSON.stringify(rows));
  } catch (e) {
    console.warn('Gagal menyimpan kinerja ke localStorage:', e);
  }
}

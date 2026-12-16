export interface KajianRisikoRow {
  no: string;
  iku: string;
  uraian_risiko: string;
  level_risiko: '' | 'Rendah' | 'Sedang' | 'Tinggi';
  rencana_penanganan: string;
}

export const DEFAULT_KAJIAN_RISIKO_ROWS: KajianRisikoRow[] = [
  {
    no: '1',
    iku: 'Angka Efisiensi Edukasi perguruan tinggi (AEE PT)',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '2',
    iku: 'Persentase lulusan pendidikan tinggi program diploma satu, diploma dua, diploma tiga, diploma empat/sarjana terapan, dan sarjana yang langsung bekerja, berwirausaha, atau melanjutkan studi dalam jangka waktu 1 (satu) tahun setelah kelulusan, serta sudah bekerja, atau berwirausaha sebelum lulus kuliah',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '3',
    iku: 'Persentase mahasiswa program Diploma dan Sarjana yang berkegiatan/meraih prestasi di luar program studi',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '4',
    iku: 'Persentase dosen perguruan tinggi yang mendapatkan rekognisi internasional atau hasil penelitiannya diterapkan oleh masyarakat',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '5',
    iku: 'Persentase luaran hasil kerja sama dan hilirisasi antara perguruan tinggi dengan industry/lembaga',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '6',
    iku: 'Persentase publikasi bereputasi internasional (Scopus/WoS)',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '7',
    iku: 'Persentase keterlibatan perguruan tinggi dalam SDG 1 (Tanpa Kemiskinan), SDG 4 (Pendidikan Berkualitas), SDG 17 (Kemitraan), dan 2 (dua) SDGs lain sesuai keunggulan',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '8',
    iku: 'Persentase Sumber Daya Manusia (SDM) perguruan tinggi yang terlibat langsung dalam penyusunan kebijakan (nasional/daerah/industri)',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '9',
    iku: 'Persentase pendapatan/penghasilan dari bidang nonakademik (selain UKT/uang kuliah)',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '10',
    iku: 'Zona integritas yang terdiri dari Wilayah Bebas dari Korupsi (WBK) dan Wilayah Birokrasi Bersih dan Melayani (WBBM)',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '11.a',
    iku: 'Hasil audit atas Laporan Keuangan perguruan tinggi',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '11.b',
    iku: 'Predikat Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) Perguruan Tinggi',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '11.c',
    iku: 'Pencegahan dan Penanganan Pelanggaran Integritas Akademik',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '11.d',
    iku: 'Pencegahan dan Penanganan Anti Kekerasan; Anti Narkotika; Psikotropika dan Bahan Adiktif Berbahaya lainnya (narkoba); dan Anti Korupsi',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '12',
    iku: 'Ketersediaan perencanaan strategis peningkatan kesejahteraan dosen',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
  {
    no: '13',
    iku: 'Nilai Kinerja Anggaran atas Pelaksanaan RKA-K/L',
    uraian_risiko: '',
    level_risiko: '',
    rencana_penanganan: '',
  },
];

export function getKajianRisikoStorageKey(tahun: string | number, versi: string) {
  return `rka_kemen_kajian_risiko_${tahun}_${(versi || 'awal').toLowerCase()}`;
}

export function loadKajianRisikoRows(tahun: string | number, versi: string): KajianRisikoRow[] {
  if (typeof window === 'undefined') return DEFAULT_KAJIAN_RISIKO_ROWS.map((r) => ({ ...r }));
  try {
    const raw = localStorage.getItem(getKajianRisikoStorageKey(tahun, versi));
    if (!raw) return DEFAULT_KAJIAN_RISIKO_ROWS.map((r) => ({ ...r }));
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch (e) {
    console.warn('Gagal memuat kajian risiko dari localStorage:', e);
  }
  return DEFAULT_KAJIAN_RISIKO_ROWS.map((r) => ({ ...r }));
}

export function saveKajianRisikoRows(
  tahun: string | number,
  versi: string,
  rows: KajianRisikoRow[]
) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getKajianRisikoStorageKey(tahun, versi), JSON.stringify(rows));
  } catch (e) {
    console.warn('Gagal menyimpan kajian risiko ke localStorage:', e);
  }
}

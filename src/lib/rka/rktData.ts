import ikuKegiatanMapRaw from '@/data/iku-kegiatan-map.json';
import { isExcludedByKemenRules } from './lampiranRkaTemplate';

const BASE_IKU_KEGIATAN_MAP: Record<string, string> = ikuKegiatanMapRaw as Record<string, string>;
let liveMergedIkuMap: Record<string, string> | null = null;
let liveIkuLoadPromise: Promise<Record<string, string>> | null = null;

function parseRefIkuToNo(refIku: string): string {
  const s = String(refIku || '').trim();
  if (!s) return '';
  const m = s.match(/IKU\s*(\d+(?:[-.]?[a-d])?)/i);
  if (m) return m[1].replace('-', '.').toLowerCase();
  const lower = s.toLowerCase();
  if (lower.includes('nilai kinerja anggaran')) return '13';
  return '';
}

export function getActiveIkuKegiatanMap(): Record<string, string> {
  return liveMergedIkuMap || BASE_IKU_KEGIATAN_MAP;
}

export async function loadLiveIkuMap(forceRefresh = false): Promise<Record<string, string>> {
  if (typeof window === 'undefined') return BASE_IKU_KEGIATAN_MAP;
  if (!forceRefresh && liveMergedIkuMap) return liveMergedIkuMap;
  if (!forceRefresh && liveIkuLoadPromise) return liveIkuLoadPromise;

  const p = (async () => {
    try {
      const res = await fetch('/api/iku?tahun=2026&mode=map', { cache: 'no-store' });
      const json = await res.json();
      if (json?.success && json?.map && typeof json.map === 'object') {
        const merged: Record<string, string> = { ...BASE_IKU_KEGIATAN_MAP };
        Object.entries(json.map).forEach(([kode, refIku]) => {
          const no = parseRefIkuToNo(String(refIku || ''));
          if (kode && no) {
            merged[kode.trim()] = no;
          }
        });
        liveMergedIkuMap = merged;
        return merged;
      }
    } catch (err) {
      console.warn('Gagal memuat mapping IKU live dari /api/iku, menggunakan fallback lokal:', err);
    }
    return liveMergedIkuMap || BASE_IKU_KEGIATAN_MAP;
  })();

  liveIkuLoadPromise = p;
  const result = await p;
  if (liveIkuLoadPromise === p) liveIkuLoadPromise = null;
  return result;
}

export interface RktIkuDef {
  no: string;
  iku: string;
  uraian: string;
}

export const RKT_IKU_LIST: RktIkuDef[] = [
  {
    no: '1',
    iku: 'Angka Efisiensi Edukasi perguruan tinggi (AEE PT)',
    uraian: 'Mengukur tingkat keberhasilan mahasiswa menyelesaikan studi tepat waktu sesuai masa studi standar dibandingkan total mahasiswa yang masuk pada periode tertentu.',
  },
  {
    no: '2',
    iku: 'Persentase lulusan pendidikan tinggi program diploma satu, diploma dua, diploma tiga, diploma empat/sarjana terapan, dan sarjana yang langsung bekerja, berwirausaha, atau melanjutkan studi dalam jangka waktu 1 (satu) tahun setelah kelulusan, serta sudah bekerja, atau berwirausaha sebelum lulus kuliah',
    uraian: 'Mengukur persentase lulusan (akademik, vokasi, dan profesi) yang bekerja, melanjutkan studi, atau berwirausaha maksimal 12 bulan setelah lulus berdasarkan hasil tracer study terverifikasi.',
  },
  {
    no: '3',
    iku: 'Persentase mahasiswa program Diploma dan Sarjana yang berkegiatan/meraih prestasi di luar program studi',
    uraian: 'Mengukur persentase mahasiswa aktif jenjang Sarjana (S1) dan Diploma yang mengikuti kegiatan pembelajaran, penelitian, pengabdian, kewirausahaan, atau kompetisi di luar prodi serta meraih prestasi resmi.',
  },
  {
    no: '4',
    iku: 'Persentase dosen perguruan tinggi yang mendapatkan rekognisi internasional atau hasil penelitiannya diterapkan oleh masyarakat',
    uraian: 'Mengukur persentase dosen tetap dengan rekognisi internasional, kualifikasi akademik Doktor (S3) aktif, atau hasil penelitian yang diterapkan oleh masyarakat.',
  },
  {
    no: '5',
    iku: 'Persentase luaran hasil kerja sama dan hilirisasi antara perguruan tinggi dengan industry/lembaga',
    uraian: 'Mengukur rasio jumlah luaran hasil kerja sama dan hilirisasi perguruan tinggi dengan start-up, industri, pemerintah, masyarakat, atau lembaga internasional terhadap total kerja sama.',
  },
  {
    no: '6',
    iku: 'Persentase publikasi bereputasi internasional (Scopus/WoS)',
    uraian: 'Mengukur proporsi publikasi hasil riset perguruan tinggi yang terindeks pada basis data internasional bereputasi (Scopus dan/atau Web of Science) dibandingkan total publikasi.',
  },
  {
    no: '7',
    iku: 'Persentase keterlibatan perguruan tinggi dalam SDG 1 (Tanpa Kemiskinan), SDG 4 (Pendidikan Berkualitas), SDG 17 (Kemitraan), dan 2 (dua) SDGs lain sesuai keunggulan',
    uraian: 'Mengukur proporsi program, kegiatan, penelitian, pengabdian, dan kerja sama yang berkontribusi langsung pada SDG 1, SDG 4, SDG 17 (wajib) ditambah 2 SDGs keunggulan PT.',
  },
  {
    no: '8',
    iku: 'Persentase Sumber Daya Manusia (SDM) perguruan tinggi yang terlibat langsung dalam penyusunan kebijakan (nasional/daerah/industri)',
    uraian: 'Mengukur jumlah dosen, peneliti, dan/atau perekayasa yang secara resmi ditugaskan sebagai tim, narasumber, ahli, atau kontributor penyusunan kebijakan publik nasional/daerah/industri.',
  },
  {
    no: '9',
    iku: 'Persentase pendapatan/penghasilan dari bidang nonakademik (selain UKT/uang kuliah)',
    uraian: 'Mengukur proporsi pendapatan PT dari sumber selain UKT/SPP (riset & inovasi, kerja sama & layanan, usaha PTN-BH, dana abadi, pemanfaatan aset) dibandingkan total pendapatan.',
  },
  {
    no: '10',
    iku: 'Zona integritas yang terdiri dari Wilayah Bebas dari Korupsi (WBK) dan Wilayah Birokrasi Bersih dan Melayani (WBBM)',
    uraian: 'Mengukur jumlah unit kerja/fakultas yang secara resmi mengusulkan pembangunan Zona Integritas menuju predikat WBK dan/atau WBBM sesuai pedoman Kementerian PANRB.',
  },
  {
    no: '11.a',
    iku: 'Hasil audit atas Laporan Keuangan perguruan tinggi',
    uraian: 'Mengukur capaian opini Wajar Tanpa Pengecualian (WTP) dari BPK atau auditor independen atas laporan keuangan perguruan tinggi.',
  },
  {
    no: '11.b',
    iku: 'Predikat Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) Perguruan Tinggi',
    uraian: 'Mengukur tingkat efektivitas dan akuntabilitas kinerja PT melalui hasil evaluasi SAKIP oleh Kementerian PANRB atau Inspektorat Jenderal.',
  },
  {
    no: '11.c',
    iku: 'Pencegahan dan Penanganan Pelanggaran Integritas Akademik',
    uraian: 'Mengukur pencegahan dan penanganan dugaan pelanggaran integritas akademik yang tercatat melalui sistem Anjani atau sistem internal PT yang terintegrasi.',
  },
  {
    no: '11.d',
    iku: 'Pencegahan dan Penanganan Anti Kekerasan;Anti Narkotika; Psikotropika dan Bahan Adiktif Berbahaya lainnya (narkoba); dan Anti Korupsi',
    uraian: 'Mengukur komitmen, kapasitas, dan efektivitas PT dalam mencegah dan menangani kekerasan, penyalahgunaan narkoba, dan tindak korupsi melalui tata kelola yang terdokumentasi.',
  },
  {
    no: '12',
    iku: 'Ketersediaan perencanaan strategis peningkatan kesejahteraan dosen',
    uraian: 'Mengukur ketersediaan dan implementasi perencanaan strategis perguruan tinggi dalam peningkatan kesejahteraan dosen.',
  },
  {
    no: '13',
    iku: 'Nilai Kinerja Anggaran atas Pelaksanaan RKA-K/L',
    uraian: 'Mengukur capaian Nilai Kinerja Anggaran (NKA) atas pelaksanaan RKA-K/L perguruan tinggi.',
  },
];

export interface RktKegiatanRow {
  kegiatan: string;
  count: number;
  dukman: number;
  bpptnbh: number;
  pln: number;
  diktiLain: number;
  eselonLain: number;
  klLain: number;
  selainApbn: number;
  totalKegiatan: number;
}

export interface RktGroup {
  no: string;
  iku: string;
  uraian: string;
  kegiatanRows: RktKegiatanRow[];
  totalIndikator: number;
  totalRows: number;
}

export interface RktSummary {
  groups: RktGroup[];
  grandTotalSelainApbn: number;
  grandTotal: number;
  totalMatchedRows: number;
  totalUnmappedRows: number;
}

const RKT_IKU_BY_NO = new Map<string, RktIkuDef>(RKT_IKU_LIST.map((def) => [def.no, def]));

function extractKegiatanKode(kegiatan: string): string {
  const s = String(kegiatan || '').trim();
  const m = s.match(/^(\d+(?:\.\d+)+)/);
  return m ? m[1] : '';
}

export function getIkuLabelByKegiatan(kegiatan: string): string {
  const kode = extractKegiatanKode(kegiatan);
  if (!kode) return '-';
  const ikuNo = getActiveIkuKegiatanMap()[kode];
  if (!ikuNo) return '-';
  const def = RKT_IKU_BY_NO.get(ikuNo);
  return def ? `IKU ${def.no}. ${def.iku}` : `IKU ${ikuNo}`;
}

export function getIkuLabelForPenerimaan(row: any, jenisDistribusi?: string): string {
  const explicitIku = String(row?.iku || row?.tags?.['IKU'] || row?.tags?.iku || '').trim();
  if (explicitIku) return explicitIku;

  const dist = String(jenisDistribusi || '').toLowerCase();
  const akun = String(row?.nama_akun_penerimaan || row?.akun || '').trim().toLowerCase();
  const kel = String(row?.kelompok_penerimaan || row?.format_proposal || '').trim().toLowerCase();

  // APBN dan Biaya Pendidikan (UKT / IPI / Pendidikan) tidak termasuk IKU 9 (pendapatan non-akademik selain UKT)
  if (
    dist.startsWith('apbn') ||
    dist.includes('biaya pendidikan') ||
    kel.includes('hibah science techno park') ||
    kel === 'beasiswa dan kontrak kerjasama pemerintah' ||
    akun.startsWith('411') ||
    akun.startsWith('412') ||
    akun.startsWith('42103.01') ||
    akun.startsWith('42503')
  ) {
    return '-';
  }

  // Pendapatan Non-Akademik Selain UKT (Usaha PTN-BH, Kerjasama Tridharma, Hibah & Donasi, Dana Abadi, Kekayaan PTN-BH) -> IKU 9
  if (
    dist.includes('usaha ptn') ||
    dist.includes('kerjasama tridharma') ||
    dist.includes('hibah dan donasi') ||
    dist.includes('dana abadi') ||
    dist.includes('kekayaan ptn') ||
    akun.startsWith('42')
  ) {
    const def9 = RKT_IKU_BY_NO.get('9');
    return def9 ? `IKU 9. ${def9.iku}` : 'IKU 9';
  }

  return '-';
}

export function computeRktData(dataList: any[] = [], rulesList: any[] = []): RktSummary {
  const groupMaps = new Map<string, Map<string, RktKegiatanRow>>();
  RKT_IKU_LIST.forEach((def) => {
    groupMaps.set(def.no, new Map());
  });

  let totalMatchedRows = 0;
  let totalUnmappedRows = 0;

  const activeMap = getActiveIkuKegiatanMap();

  (dataList || []).forEach((row) => {
    // Baris yang dikecualikan di RKA Kementerian (mis. 56101/56102 selain 2 baris PRIME STeP DPU) tidak ditarik ke Tab 9. RKT
    if (isExcludedByKemenRules(row, rulesList)) return;

    const kegiatanRaw = String(row?.kegiatan || '').trim();
    const kode = extractKegiatanKode(kegiatanRaw);
    const ikuNo = kode ? activeMap[kode] : undefined;
    const nominal = Number(row?.anggaran) || 0;

    if (!ikuNo || !groupMaps.has(ikuNo)) {
      totalUnmappedRows += 1;
      return;
    }

    totalMatchedRows += 1;
    const kegMap = groupMaps.get(ikuNo)!;
    const kegKey = kegiatanRaw || kode;
    const existing = kegMap.get(kegKey);
    if (existing) {
      existing.count += 1;
      existing.selainApbn += nominal;
      existing.totalKegiatan += nominal;
    } else {
      kegMap.set(kegKey, {
        kegiatan: kegKey,
        count: 1,
        dukman: 0,
        bpptnbh: 0,
        pln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: nominal,
        totalKegiatan: nominal,
      });
    }
  });

  let grandTotalSelainApbn = 0;
  let grandTotal = 0;

  const groups: RktGroup[] = RKT_IKU_LIST.map((def) => {
    const kegMap = groupMaps.get(def.no)!;
    const kegiatanRows = Array.from(kegMap.values()).sort((a, b) => b.totalKegiatan - a.totalKegiatan);
    const totalIndikator = kegiatanRows.reduce((acc, r) => acc + r.totalKegiatan, 0);
    const totalRows = kegiatanRows.reduce((acc, r) => acc + r.count, 0);
    grandTotalSelainApbn += kegiatanRows.reduce((acc, r) => acc + r.selainApbn, 0);
    grandTotal += totalIndikator;

    return {
      no: def.no,
      iku: def.iku,
      uraian: def.uraian,
      kegiatanRows,
      totalIndikator,
      totalRows,
    };
  });

  return {
    groups,
    grandTotalSelainApbn,
    grandTotal,
    totalMatchedRows,
    totalUnmappedRows,
  };
}

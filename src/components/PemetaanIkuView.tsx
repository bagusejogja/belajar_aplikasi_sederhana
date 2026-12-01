'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Target, Filter, Search, ChevronDown, ChevronUp, Download,
  Layers, CheckCircle2, Award, BookOpen, ExternalLink,
  RefreshCw, FileSpreadsheet, ArrowLeft, Building2, HelpCircle,
  Trash2, ArrowRightLeft, AlertTriangle, RotateCcw,
  Check, X, Eye, EyeOff, PieChart as PieChartIcon, CheckSquare, Square,
  Lock, Unlock, Info, Edit3, Pencil, Loader2, PlusCircle, FileEdit,
  Wallet, TrendingUp, Coins, Activity
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import ExcelJS from 'exceljs';
import {
  PieChart, Pie, Tooltip, ResponsiveContainer,
  Cell, Legend
} from 'recharts';
import PublicNavHeader from '@/components/PublicNavHeader';

interface IkuItem {
  id: number;
  tujuan_id: string;
  tujuan_kode: string;
  tujuan_nama: string;
  indikator_tujuan_id: string;
  indikator_tujuan_kode: string;
  indikator_tujuan_nama: string;
  sasaran_id: string;
  sasaran_kode: string;
  sasaran_nama: string;
  indikator_sasaran_id: string;
  indikator_sasaran_kode: string;
  indikator_sasaran_nama: string;
  program_id: string;
  program_kode: string;
  program_nama: string;
  indikator_program_id: string;
  indikator_program_kode: string;
  indikator_program_nama: string;
  kegiatan_id: string;
  kegiatan_kode: string;
  kegiatan_nama: string;
  ref_iku: string;
  ref_tahun_iku: number;
  anggaran?: number;
  realisasi?: number;
}

interface IkuGroup {
  ref_iku: string;
  ref_tahun_iku: number;
  uraian?: string;
  count: number;
  totalAnggaran?: number;
  totalRealisasi?: number;
  persenRealisasi?: number;
  items: IkuItem[];
}

export const IKU_URAIAN_2026: Record<string, string> = {
  'IKU 1. Angka Efisiensi Edukasi perguruan tinggi (AEE PT)':
    'Indikator yang mengukur tingkat keberhasilan mahasiswa menyelesaikan studi tepat waktu sesuai masa studi standar, dibandingkan dengan total mahasiswa yang masuk pada periode tertentu.\nIndikator AEE Perguruan Tinggi dihitung berdasarkan nilai rata-rata dari tingkat pencapaian AEE dari setiap jenjang pendidikan dalam Perguruan Tinggi.',

  'IKU 2. Persentase lulusan pendidikan tinggi program diploma satu, diploma dua, diploma tiga, diploma empat/sarjana terapan, dan sarjana yang langsung bekerja, berwirausaha, atau melanjutkan studi dalam jangka waktu 1 (satu) tahun setelah kelulusan, serta sudah bekerja, atau berwirausaha sebelum lulus kuliah':
    'Indikator ini mengukur persentase lulusan pendidikan tinggi (akademik, vokasi, dan profesi) yang memiliki aktivitas produktif berupa bekerja, melanjutkan studi ke jenjang lebih tinggi, atau berwirausaha dalam jangka waktu maksimal 12 bulan setelah kelulusan, berdasarkan hasil tracer study yang terverifikasi oleh perguruan tinggi dan terekam dalam sistem pelaporan nasional PDDikti atau Tracer Study.\nIndikator ini digunakan untuk menilai daya serap lulusan di dunia kerja, kesiapan kompetensi lulusan, dan relevansi pendidikan tinggi terhadap kebutuhan pasar kerja dan kewirausahaan.',

  'IKU 3. Persentase mahasiswa program Diploma dan Sarjana yang berkegiatan/meraih prestasi di luar program studi':
    'Indikator ini mengukur persentase mahasiswa aktif jenjang Sarjana (S1) dan Diploma (D4/D3/D2/D1) yang mengikuti kegiatan pembelajaran, penelitian, pengabdian, kewirausahaan, atau kompetisi di luar program studinya, baik di lingkungan internal maupun eksternal perguruan tinggi, serta meraih prestasi yang diakui secara resmi oleh perguruan tinggi, lembaga nasional, atau internasional dalam periode tertentu.',

  'IKU 4. Persentase Dosen perguruan tinggi yang mendapatkan rekognisi internasional atau hasil penelitiannya diterapkan oleh masyarakat':
    'Indikator ini mengukur persentase jumlah dosen tetap yang memiliki kualifikasi akademik Doktor (S3) dan tercatat aktif dalam Pangkalan Data Pendidikan Tinggi (PDDikti) pada tahun berjalan dibandingkan dengan total keseluruhan dosen tetap aktif pada perguruan tinggi tersebut pada periode yang sama.',

  'IKU 5. Persentase luaran hasil kerja sama dan hilirisasi antara perguruan tinggi dengan industri/Lembaga':
    'Indikator ini mengukur rasio antara jumlah luaran hasil kerja sama perguruan tinggi dengan start-up, industri, lembaga pemerintah, lembaga masyarakat, atau lembaga internasional terhadap jumlah total kerja sama yang dilaksanakan dalam periode tertentu.',

  'IKU 6. Persentase publikasi bereputasi internasional (Scopus/WoS)':
    'Indikator ini mengukur proporsi publikasi hasil riset perguruan tinggi yang terindeks pada basis data internasional bereputasi (Scopus dan/atau Web of Science) dibandingkan dengan total publikasi yang dihasilkan perguruan tinggi dalam periode tertentu. Indikator ini merupakan indikator wajib bagi PTN-BH. Namun dapat menjadi indikator pilihan bagi perguruan tinggi lainnya.',

  'IKU 7. Persentase keterlibatan perguruan tinggi dalam SDG 1 (Tanpa Kemiskinan), SDG 4 (Pendidikan Berkualitas), SDG 17 (Kemitraan), dan 2 (dua) SDGs lain sesuai keunggulan':
    'Indikator yang mengukur proporsi program, kegiatan, penelitian, pengabdian kepada masyarakat, kerja sama, atau inisiatif lain yang dilaksanakan perguruan tinggi dan secara langsung berkontribusi pada pencapaian Sustainable Development Goals (SDGs). Dengan ketentuan bahwa keterlibatan pada SDG 1 (No Poverty), SDG 4 (Quality Education), dan SDG 17 (Partnership for the Goals) bersifat wajib, serta ditambah dengan 2 (dua) SDGs lain yang dipilih sesuai keunggulan, spesialisasi, atau konteks strategis masing-masing perguruan tinggi.',

  'IKU 8. Persentase Sumber Daya Manusia (SDM) perguruan tinggi yang terlibat langsung dalam penyusunan kebijakan (nasional/daerah/industri)':
    'Indikator yang mengukur jumlah dosen, peneliti, dan/atau perekayasa dari perguruan tinggi yang secara resmi ditugaskan atau diakui sebagai anggota tim, narasumber, ahli, atau kontributor dalam proses penyusunan kebijakan publik di tingkat nasional, daerah, maupun sektor industri, pada periode tertentu.\nIndikator ini merupakan indikator pilihan bagi perguruan tinggi.',

  'IKU 9. Persentase pendapatan/penghasilan dari bidang nonakademik (selain UKT/uang kuliah)':
    'Indikator yang mengukur proporsi pendapatan perguruan tinggi yang berasal dari sumber selain biaya pendidikan mahasiswa (SPP/UKT atau sejenisnya), meliputi pendapatan dari riset dan inovasi, kerja sama dan layanan, serta usaha dan unit bisnis perguruan tinggi, dibandingkan dengan total pendapatan perguruan tinggi pada periode tertentu. Indikator ini merupakan indikator wajib bagi semua perguruan tinggi.',

  'IKU 10. Zona Integritas yang terdiri dari Wilayah Bebas dari Korupsi (WBK) dan Wilayah Birokrasi Bersih dan Melayani (WBBM)':
    'Indikator yang mengukur jumlah unit kerja atau fakultas/institusi di lingkungan perguruan tinggi yang secara resmi mengajukan usulan pembangunan Zona Integritas menuju predikat Wilayah Bebas dari Korupsi (WBK) dan/atau Wilayah Birokrasi Bersih Melayani (WBBM) kepada Kementerian yang berwenang dalam periode tertentu. Usulan yang dihitung adalah usulan yang telah memenuhi ketentuan dan melewati tahapan penilaian awal (passing grade) sesuai dengan Pedoman Pembangunan Zona Integritas yang diterbitkan oleh Kementerian PANRB. Indikator ini merupakan indikator pilihan bagi perguruan tinggi.',

  'IKU 11-a. Hasil audit atas Laporan Keuangan perguruan tinggi':
    'Indikator yang mengukur capaian opini Wajar Tanpa Pengecualian (WTP) yang diberikan oleh Badan Pemeriksa Keuangan (BPK) atau auditor independen yang berwenang atas laporan keuangan perguruan tinggi, yang menunjukkan bahwa laporan keuangan tersebut telah disajikan secara wajar sesuai dengan standar akuntansi pemerintahan atau standar akuntansi keuangan yang berlaku.',

  'IKU 11-b. Predikat Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) Perguruan Tinggi':
    'Indikator ini mengukur tingkat efektivitas dan akuntabilitas kinerja perguruan tinggi melalui hasil evaluasi pelaksanaan Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) oleh Kementerian PANRB atau Inspektorat Jenderal. Penilaian mencakup perencanaan, pelaksanaan, pengukuran, pelaporan, dan evaluasi kinerja perguruan tinggi yang berorientasi hasil (outcome).',

  'IKU 11-c. Pencegahan dan Penanganan Pelanggaran Integritas Akademik':
    'Indikator ini mengukur jumlah laporan dugaan pelanggaran integritas akademik yang diterima dan tercatat secara resmi melalui sistem aplikasi Anjani (Anjungan Integritas Akademik Indonesia) atau sistem pelaporan internal perguruan tinggi yang terintegrasi dengan Anjani dalam periode tertentu.',

  'IKU 11-d. Pencegahan dan Penanganan Anti Kekerasan; Anti Narkotika, Psikotropika dan Bahan Adiktif berbahaya lainnya (narkoba); dan Anti Korupsi':
    'Indikator yang mengukur komitmen, kapasitas, dan efektivitas perguruan tinggi dalam mencegah dan menangani tiga bentuk pelanggaran integritas utama kekerasan, penyalahgunaan narkoba, dan tindak korupsi melalui sistem tata kelola, kebijakan, dan mekanisme penanganan yang terukur dan terdokumentasi.',

  'IKU 12. Ketersediaan perencanaan strategis peningkatan kesejahteraan dosen': '--',
  'Nilai Kinerja Anggaran atas Pelaksanaan RKA-K/L': '---',
  'Jumlah lokasi KKN-PPM di daerah terpencil, tertinggal, perbatasan, dan kepulauan': '----'
};

export function getIkuUraian(group: { ref_iku: string; uraian?: string }): string | null {
  if (group.uraian && group.uraian.trim()) return group.uraian;
  if (IKU_URAIAN_2026[group.ref_iku]) return IKU_URAIAN_2026[group.ref_iku];
  for (const [key, val] of Object.entries(IKU_URAIAN_2026)) {
    if (group.ref_iku.toLowerCase().trim() === key.toLowerCase().trim()) return val;
  }
  return null;
}

export function formatRupiahShort(amount: number): string {
  if (!amount || amount === 0) return '0';
  if (Math.abs(amount) >= 1_000_000_000_000) {
    return `${(amount / 1_000_000_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} T`;
  }
  if (Math.abs(amount) >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} M`;
  }
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} Jt`;
  }
  return amount.toLocaleString('id-ID');
}

export function formatRupiahFull(amount: number): string {
  return (amount || 0).toLocaleString('id-ID');
}

const PIE_COLORS = [
  '#2563eb', '#3b82f6', '#4f46e5', '#6366f1', '#7c3aed',
  '#8b5cf6', '#9333ea', '#a855f7', '#0891b2', '#06b6d4',
  '#0d9488', '#14b8a6', '#059669', '#10b981', '#d97706',
  '#f59e0b', '#e11d48', '#f43f5e'
];

export default function PemetaanIkuView({ hideHeader = false }: { hideHeader?: boolean } = {}) {
  const [selectedTahun, setSelectedTahun] = useState<string>('2026');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRef, setSelectedRef] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grouped' | 'unit' | 'rekap' | 'table'>('grouped');

  const [loading, setLoading] = useState<boolean>(true);
  const [groups, setGroups] = useState<IkuGroup[]>([]);
  const [masters, setMasters] = useState<Array<{ id: number; ref_tahun_iku: number; nama_ref_iku: string; uraian?: string }>>([]);
  const [totalMatched, setTotalMatched] = useState<number>(0);
  const [summary, setSummary] = useState<{
    totalAnggaran: number;
    totalRealisasi: number;
    persenRealisasi: number;
  }>({ totalAnggaran: 0, totalRealisasi: 0, persenRealisasi: 0 });

  // Data Analisis Unit & Dropdown Unit
  const [unitSummaryData, setUnitSummaryData] = useState<Record<string, { totalAng: number; totalReal: number; totalTrx: number; ikuMap: Record<string, { ang: number; real: number; count: number }> }> | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');
  const [unitSearchKeyword, setUnitSearchKeyword] = useState<string>('');
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState<boolean>(false);
  const unitDropdownRef = useRef<HTMLDivElement>(null);

  // POIN 2: Accordion default tertutup semua saja
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // POIN 4: Cukup paging di dalam isi tabel kegiatan masing-masing grup (innerPages)
  const [innerPages, setInnerPages] = useState<Record<string, number>>({});
  const innerPageSize = 15;

  // Paging untuk Tabel Flat
  const [flatTablePage, setFlatTablePage] = useState<number>(1);
  const [flatTableSize, setFlatTableSize] = useState<number>(25);

  // POIN 1: Grafik default tertutup saja (false)
  const [showChart, setShowChart] = useState<boolean>(false);

  // Searchable Combobox Filter IKU di kiri
  const [isIkuComboboxOpen, setIsIkuComboboxOpen] = useState<boolean>(false);
  const [ikuSearchKeyword, setIkuSearchKeyword] = useState<string>('');
  const comboboxRef = useRef<HTMLDivElement>(null);

  // POIN 3: Searchable Combobox per baris untuk "Pindah Antar IKU / Aksi"
  const [activeMoveItemId, setActiveMoveItemId] = useState<number | null>(null);
  const [moveSearchText, setMoveSearchText] = useState<string>('');
  const movePopoverRef = useRef<HTMLDivElement>(null);

  // Fasilitas Checkbox Multi-Select untuk Lepas IKU / Pindah Massal
  const [selectedItemIds, setSelectedItemIds] = useState<Record<number, boolean>>({});
  const [isBulkProcessing, setIsBulkProcessing] = useState<boolean>(false);
  const [isBulkMovePopoverOpen, setIsBulkMovePopoverOpen] = useState<boolean>(false);
  const [bulkMoveSearchText, setBulkMoveSearchText] = useState<string>('');
  const bulkMovePopoverRef = useRef<HTMLDivElement>(null);

  const selectedCount = useMemo(() => {
    return Object.values(selectedItemIds).filter(Boolean).length;
  }, [selectedItemIds]);

  const selectedIdList = useMemo(() => {
    return Object.keys(selectedItemIds)
      .map(Number)
      .filter(id => !!selectedItemIds[id]);
  }, [selectedItemIds]);

  const toggleSelectItem = (id: number) => {
    setSelectedItemIds(prev => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  };

  const toggleSelectAllInItems = (items: IkuItem[], checkAll: boolean) => {
    setSelectedItemIds(prev => {
      const next = { ...prev };
      items.forEach(it => {
        if (checkAll) next[it.id] = true;
        else delete next[it.id];
      });
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedItemIds({});
    setIsBulkMovePopoverOpen(false);
  };

  // Kunci / Penanda IKU Sudah Dipetakan (Persisten Global via Supabase & Caching LocalStorage)
  const [lockedItemIds, setLockedItemIds] = useState<Record<number, boolean>>({});

  // Deteksi embedded iframe untuk kalkulasi sticky offset
  const [isEmbedded, setIsEmbedded] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsEmbedded(window.self !== window.top || window.location.search.includes('embedded=1'));
    }
  }, []);

  // State Ubah Uraian Indikator (Poin 2)
  const [editingUraianKey, setEditingUraianKey] = useState<string | null>(null);
  const [editUraianText, setEditUraianText] = useState<string>('');
  const [isSavingUraian, setIsSavingUraian] = useState<boolean>(false);

  const handleSaveUraian = async (refIku: string, tahun: number) => {
    setIsSavingUraian(true);
    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_uraian',
          ref_iku: refIku,
          tahun: tahun,
          uraian: editUraianText
        })
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Uraian untuk "${refIku.slice(0, 30)}..." berhasil diperbarui.`, 'success');
        setGroups(prev => prev.map(g => g.ref_iku === refIku ? { ...g, uraian: editUraianText } : g));
        setMasters(prev => prev.map(m => m.nama_ref_iku === refIku ? { ...m, uraian: editUraianText } : m));
        IKU_URAIAN_2026[refIku] = editUraianText;
        setEditingUraianKey(null);
      } else {
        showToast(json.error || 'Gagal menyimpan uraian', 'error');
      }
    } catch (err) {
      showToast('Gagal menghubungi server untuk update uraian', 'error');
    } finally {
      setIsSavingUraian(false);
    }
  };

  // Sticky top offset: jika embedded di iframe gunakan top-0, jika di halaman publik/dashboard gunakan top-[54px]
  const stickyTopClass = isEmbedded ? 'sticky top-0' : 'sticky top-[54px]';

  // Collapsible state untuk Baris 3, 4, 5 (Hirarki Tujuan, Sasaran, Program) - Default Tertutup Semua
  const [expandedHierarchyIds, setExpandedHierarchyIds] = useState<Record<number, boolean>>({});

  const toggleItemHierarchy = (id: number) => {
    setExpandedHierarchyIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const toggleAllHierarchyInGroup = (items: IkuItem[], expand: boolean) => {
    setExpandedHierarchyIds(prev => {
      const next = { ...prev };
      items.forEach(it => {
        if (expand) next[it.id] = true;
        else delete next[it.id];
      });
      return next;
    });
  };

  // Feedback toast message
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [isUpdatingId, setIsUpdatingId] = useState<number | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => {
      setToastMsg(null);
    }, 5000);
  };

  // Cek apakah pengguna sedang di dashboard login (halaman http://localhost:3000/iku tanpa header tidak menampilkan Tambah/Edit)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(!!data.session);
    });
  }, []);
  // Tombol Tambah Kegiatan dan Edit HANYA tampil di dalam dashboard (/anggaran/mak?tab=katalog-iku)
  // Di halaman publik /iku (hideHeader === false), tombol ini tidak ditampilkan sama sekali
  const canManageActivities = Boolean(hideHeader);

  // State Modal Tambah & Edit Kegiatan
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<IkuItem | null>(null);
  const [formNamaKegiatan, setFormNamaKegiatan] = useState('');
  const [formKodeKegiatan, setFormKodeKegiatan] = useState('');
  const [formKodeProgram, setFormKodeProgram] = useState('');
  const [formNamaProgram, setFormNamaProgram] = useState('');
  const [formKodeSasaran, setFormKodeSasaran] = useState('');
  const [formNamaSasaran, setFormNamaSasaran] = useState('');
  const [formKodeTujuan, setFormKodeTujuan] = useState('');
  const [formNamaTujuan, setFormNamaTujuan] = useState('');
  const [formTargetIku, setFormTargetIku] = useState('Belum Ada IKU');
  const [formTahun, setFormTahun] = useState('2026');
  const [isSavingActivity, setIsSavingActivity] = useState(false);

  const handleOpenAddModal = () => {
    setEditingActivity(null);
    setFormNamaKegiatan('');
    setFormKodeKegiatan('');
    setFormKodeProgram('');
    setFormNamaProgram('');
    setFormKodeSasaran('');
    setFormNamaSasaran('');
    setFormKodeTujuan('');
    setFormNamaTujuan('');
    setFormTargetIku(selectedRef !== 'ALL' ? selectedRef : (masters[0]?.nama_ref_iku || 'Belum Ada IKU'));
    setFormTahun(selectedTahun !== 'all' ? selectedTahun : '2026');
    setActivityModalOpen(true);
  };

  const handleOpenEditModal = (item: IkuItem) => {
    setEditingActivity(item);
    setFormNamaKegiatan(item.kegiatan_nama || '');
    setFormKodeKegiatan(item.kegiatan_kode || '');
    setFormKodeProgram(item.program_kode || '');
    setFormNamaProgram(item.program_nama || '');
    setFormKodeSasaran(item.sasaran_kode || '');
    setFormNamaSasaran(item.sasaran_nama || '');
    setFormKodeTujuan(item.tujuan_kode || '');
    setFormNamaTujuan(item.tujuan_nama || '');
    setFormTargetIku(item.ref_iku || 'Belum Ada IKU');
    setFormTahun(String(item.ref_tahun_iku || 2026));
    setActivityModalOpen(true);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNamaKegiatan.trim()) {
      showToast('Nama kegiatan wajib diisi!', 'error');
      return;
    }

    setIsSavingActivity(true);
    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_kegiatan',
          id: editingActivity?.id,
          kegiatan_nama: formNamaKegiatan.trim(),
          kegiatan_kode: formKodeKegiatan.trim(),
          program_nama: formNamaProgram.trim(),
          program_kode: formKodeProgram.trim(),
          sasaran_nama: formNamaSasaran.trim(),
          sasaran_kode: formKodeSasaran.trim(),
          tujuan_nama: formNamaTujuan.trim(),
          tujuan_kode: formKodeTujuan.trim(),
          ref_iku: formTargetIku,
          ref_tahun_iku: Number(formTahun) || 2026
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menyimpan kegiatan');
      }

      showToast(json.message || 'Kegiatan berhasil disimpan!', 'success');
      setActivityModalOpen(false);
      fetchIkuData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan kegiatan', 'error');
    } finally {
      setIsSavingActivity(false);
    }
  };

  // Muat status kunci dari localStorage saat awal render untuk respon instan
  useEffect(() => {
    try {
      const saved = localStorage.getItem('iku_locked_items_store') || localStorage.getItem('iku_checked_items_store');
      if (saved) {
        setLockedItemIds(JSON.parse(saved));
      }
    } catch (e) {
      console.warn('Gagal memuat status kunci dari storage:', e);
    }
  }, []);

  // Simpan & Toggle Kunci Kegiatan (IKU Sudah Dipetakan) - Persisten Global
  const toggleLockItem = async (id: number) => {
    const isNowLocked = !lockedItemIds[id];
    setLockedItemIds(prev => {
      const next = { ...prev };
      if (isNowLocked) {
        next[id] = true;
      } else {
        delete next[id];
      }
      try {
        localStorage.setItem('iku_locked_items_store', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    showToast(
      isNowLocked 
        ? `Kegiatan #${id} telah dikunci (IKU Sudah Dipetakan & Terkunci)` 
        : `Kunci kegiatan #${id} telah dibuka`,
      isNowLocked ? 'success' : 'info'
    );

    try {
      await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isNowLocked ? 'lock' : 'unlock',
          id: id
        })
      });
    } catch (err) {
      console.error('Gagal sinkron status kunci ke server:', err);
    }
  };

  // Kunci / Buka Kunci Massal (Batch) - Persisten Global
  const batchLockItems = async (items: IkuItem[], lock: boolean) => {
    const targetIds = items.map(it => it.id);
    setLockedItemIds(prev => {
      const next = { ...prev };
      targetIds.forEach(id => {
        if (lock) next[id] = true;
        else delete next[id];
      });
      try {
        localStorage.setItem('iku_locked_items_store', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    showToast(
      lock 
        ? `${targetIds.length} kegiatan di halaman ini berhasil dikunci (IKU Sudah Dipetakan & Terkunci)` 
        : `Kunci ${targetIds.length} kegiatan di halaman ini berhasil dibuka`,
      lock ? 'success' : 'info'
    );

    try {
      await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: lock ? 'batch_lock' : 'batch_unlock',
          ids: targetIds
        })
      });
    } catch (err) {
      console.error('Gagal sinkron batch lock ke server:', err);
    }
  };

  // Close comboboxes when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setIsIkuComboboxOpen(false);
      }
      if (unitDropdownRef.current && !unitDropdownRef.current.contains(event.target as Node)) {
        setIsUnitDropdownOpen(false);
      }
      if (movePopoverRef.current && !movePopoverRef.current.contains(event.target as Node)) {
        setActiveMoveItemId(null);
      }
      if (bulkMovePopoverRef.current && !bulkMovePopoverRef.current.contains(event.target as Node)) {
        setIsBulkMovePopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchIkuData = async (options?: { silent?: boolean; preserveExpanded?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    try {
      const params = new URLSearchParams({
        tahun: selectedTahun,
        q: searchQuery,
        ref: selectedRef === 'ALL' ? '' : selectedRef,
        mode: 'grouped',
      });
      const res = await fetch(`/api/iku?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        const fetchedGroups: IkuGroup[] = json.groups || [];
        setGroups(fetchedGroups);
        setMasters(json.masters || []);
        setTotalMatched(json.totalMatchedRows || 0);

        if (json.unitSummary) {
          setUnitSummaryData(json.unitSummary);
        }

        if (json.summary) {
          setSummary(json.summary);
        } else {
          let tAng = 0;
          let tReal = 0;
          fetchedGroups.forEach(g => {
            tAng += g.totalAnggaran || 0;
            tReal += g.totalRealisasi || 0;
          });
          setSummary({
            totalAnggaran: tAng,
            totalRealisasi: tReal,
            persenRealisasi: tAng > 0 ? Math.round((tReal / tAng) * 10000) / 100 : 0
          });
        }

        // Sinkronisasi status gembok dari server
        if (json.lockedIds && Array.isArray(json.lockedIds)) {
          const serverLocks: Record<number, boolean> = {};
          json.lockedIds.forEach((id: number) => {
            serverLocks[id] = true;
          });
          setLockedItemIds(serverLocks);
          try {
            localStorage.setItem('iku_locked_items_store', JSON.stringify(serverLocks));
          } catch (e) {}
        }

        // Hanya tutup grup accordion jika fetch awal / tidak preserve
        if (!options?.preserveExpanded) {
          setExpandedGroups({});
        }
      }
    } catch (err) {
      console.error('Error fetching IKU data:', err);
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  };

  // Notifikasi auto-resize ke halaman portal induk saat embedded agar tabel tidak terpotong
  useEffect(() => {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      const notifyHeight = () => {
        try {
          const h = document.body.scrollHeight;
          if (h > 200) {
            window.parent.postMessage({ type: 'PORTAL_EMBED_RESIZE', height: h }, '*');
          }
        } catch (e) {}
      };
      const t1 = setTimeout(notifyHeight, 150);
      const t2 = setTimeout(notifyHeight, 600);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [loading, groups, expandedGroups, viewMode, showChart, innerPages, flatTablePage]);

  useEffect(() => {
    fetchIkuData();
    setFlatTablePage(1);
  }, [selectedTahun, selectedRef]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIkuData();
      setFlatTablePage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Handle Accordion Toggle
  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const expandAll = () => {
    const allOpen: Record<string, boolean> = {};
    groups.forEach(g => {
      allOpen[`${g.ref_tahun_iku}_${g.ref_iku}`] = true;
    });
    setExpandedGroups(allOpen);
  };

  const collapseAll = () => {
    setExpandedGroups({});
  };

  // Helper in-place optimistic update: pindahkan item antar grup di memori layar secara instan
  const moveItemsInLocalState = (targetIds: number[], destinationIku: string) => {
    setGroups(prevGroups => {
      const movedItems: IkuItem[] = [];
      const updatedGroups = prevGroups.map(group => {
        const remainingItems = group.items.filter(it => {
          if (targetIds.includes(it.id)) {
            movedItems.push({ ...it, ref_iku: destinationIku });
            return false;
          }
          return true;
        });
        return {
          ...group,
          items: remainingItems,
          count: remainingItems.length
        };
      });

      if (movedItems.length === 0) return prevGroups;

      let targetGroupFound = false;
      const nextGroups = updatedGroups.map(group => {
        if (group.ref_iku === destinationIku) {
          targetGroupFound = true;
          const merged = [...group.items, ...movedItems];
          return {
            ...group,
            items: merged,
            count: merged.length
          };
        }
        return group;
      });

      if (!targetGroupFound) {
        nextGroups.push({
          ref_iku: destinationIku,
          ref_tahun_iku: Number(selectedTahun) || 2026,
          count: movedItems.length,
          items: movedItems
        });
      }

      return nextGroups;
    });
  };

  // POIN 3 & 4: Fungsi Memindahkan IKU (In-place tanpa reload layar)
  const handleMoveIku = async (itemId: number, newRefIku: string) => {
    setIsUpdatingId(itemId);
    setActiveMoveItemId(null);

    // Optimistic Update instan di layar
    moveItemsInLocalState([itemId], newRefIku);
    showToast(`Kegiatan berhasil dipindahkan ke: "${newRefIku}"`, 'success');

    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'move',
          id: itemId,
          target_iku: newRefIku
        })
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.error || 'Gagal memindahkan kegiatan di server', 'error');
        await fetchIkuData({ silent: true, preserveExpanded: true });
      } else {
        await fetchIkuData({ silent: true, preserveExpanded: true });
      }
    } catch (err: any) {
      console.error(err);
      showToast('Koneksi gagal: ' + err.message, 'error');
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } finally {
      setIsUpdatingId(null);
    }
  };

  // POIN 5: Melepas IKU (Hapus) -> In-Place Instan Tanpa Refresh Halaman
  const handleRemoveIku = async (item: IkuItem) => {
    if (!confirm(`Lepas kegiatan "${item.kegiatan_nama}" dari ${item.ref_iku}?\nKegiatan ini akan otomatis tertampung di grup "Belum Ada IKU".`)) {
      return;
    }
    setIsUpdatingId(item.id);

    // 1. Optimistic Update Instan di Layar
    moveItemsInLocalState([item.id], 'Belum Ada IKU');
    showToast(`Kegiatan "${item.kegiatan_kode}" berhasil dilepas ke tampungan "Belum Ada IKU".`, 'info');

    // 2. Kirim update ke API di background tanpa reload halaman penuh
    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove',
          id: item.id
        })
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.error || 'Gagal melepaskan IKU di server', 'error');
        await fetchIkuData({ silent: true, preserveExpanded: true });
      } else {
        // Silent sync di background (tanpa layar loading dan tanpa menutup accordion)
        await fetchIkuData({ silent: true, preserveExpanded: true });
      }
    } catch (err: any) {
      console.error(err);
      showToast('Koneksi gagal: ' + err.message, 'error');
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } finally {
      setIsUpdatingId(null);
    }
  };

  // Aksi Massal: Melepas Banyak IKU Sekaligus via Checkbox
  const handleBulkRemoveIku = async (specificGroupRef?: string) => {
    let idsToRemove = selectedIdList;
    if (specificGroupRef) {
      const group = groups.find(g => g.ref_iku === specificGroupRef);
      if (group) {
        const groupIds = new Set(group.items.map(it => it.id));
        idsToRemove = idsToRemove.filter(id => groupIds.has(id));
      }
    }

    if (idsToRemove.length === 0) {
      showToast('Pilih minimal satu kegiatan dengan mencentang checkbox untuk dilepas.', 'info');
      return;
    }

    if (!confirm(`Lepas ${idsToRemove.length} kegiatan terpilih dari IKU?\nSemua kegiatan ini akan otomatis tertampung di grup "Belum Ada IKU".`)) {
      return;
    }

    setIsBulkProcessing(true);

    // 1. Optimistic Update instan di layar
    moveItemsInLocalState(idsToRemove, 'Belum Ada IKU');
    setSelectedItemIds(prev => {
      const next = { ...prev };
      idsToRemove.forEach(id => delete next[id]);
      return next;
    });
    showToast(`${idsToRemove.length} kegiatan berhasil dilepas ke tampungan "Belum Ada IKU".`, 'info');

    // 2. Request ke API
    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_remove',
          ids: idsToRemove
        })
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.error || 'Gagal melepas kegiatan terpilih', 'error');
      }
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } catch (err: any) {
      console.error(err);
      showToast('Koneksi gagal: ' + err.message, 'error');
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Aksi Massal: Memindahkan Banyak IKU Sekaligus via Checkbox
  const handleBulkMoveIku = async (targetIku: string) => {
    const idsToMove = selectedIdList;
    if (idsToMove.length === 0) {
      showToast('Pilih minimal satu kegiatan untuk dipindahkan.', 'info');
      return;
    }

    setIsBulkProcessing(true);
    setIsBulkMovePopoverOpen(false);

    // 1. Optimistic Update
    moveItemsInLocalState(idsToMove, targetIku);
    clearSelection();
    showToast(`${idsToMove.length} kegiatan berhasil dipindahkan ke "${targetIku}".`, 'success');

    // 2. Request ke API
    try {
      const res = await fetch('/api/iku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_move',
          ids: idsToMove,
          target_iku: targetIku
        })
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.error || 'Gagal memindahkan kegiatan terpilih', 'error');
      }
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } catch (err: any) {
      console.error(err);
      showToast('Koneksi gagal: ' + err.message, 'error');
      await fetchIkuData({ silent: true, preserveExpanded: true });
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Flattened items for Table View & Excel Export
  const allFlattenedItems = useMemo(() => {
    const list: IkuItem[] = [];
    groups.forEach(g => {
      list.push(...g.items);
    });
    return list;
  }, [groups]);

  const paginatedTableItems = useMemo(() => {
    const start = (flatTablePage - 1) * flatTableSize;
    return allFlattenedItems.slice(start, start + flatTableSize);
  }, [allFlattenedItems, flatTablePage, flatTableSize]);

  // POIN 4: Data Grafik diurutkan secara alfabetis (A-Z)
  const chartData = useMemo(() => {
    return groups
      .filter(g => g.count > 0)
      .map((g) => {
        const match = g.ref_iku.match(/^(?:\[?(IKU\s*[0-9A-Za-z.-]+)\]?)/i);
        const shortName = match ? match[1] : g.ref_iku.slice(0, 18) + '...';
        return {
          name: shortName,
          fullName: g.ref_iku,
          count: g.count,
          anggaran: g.totalAnggaran || 0,
          realisasi: g.totalRealisasi || 0,
          persen: g.persenRealisasi || 0,
          tahun: g.ref_tahun_iku
        };
      })
      .sort((a, b) => {
        if (a.fullName === 'Belum Ada IKU') return 1;
        if (b.fullName === 'Belum Ada IKU') return -1;
        return a.fullName.localeCompare(b.fullName, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [groups]);

  // Hitung jumlah kegiatan yang belum ada IKU (Poin 5)
  const unmappedGroup = useMemo(() => {
    return groups.find(g => g.ref_iku === 'Belum Ada IKU');
  }, [groups]);
  const unmappedCount = unmappedGroup ? unmappedGroup.count : 0;

  // Total Kunci Items Counter
  const totalLockedCount = useMemo(() => {
    return Object.values(lockedItemIds).filter(Boolean).length;
  }, [lockedItemIds]);

  // POIN 4: Filter options combobox diurutkan alfabetis (Sort by Abjad)
  const filteredComboboxMasters = useMemo(() => {
    const q = ikuSearchKeyword.toLowerCase().trim();
    const sorted = [...masters].sort((a, b) => 
      a.nama_ref_iku.localeCompare(b.nama_ref_iku, undefined, { numeric: true, sensitivity: 'base' })
    );
    if (!q) return sorted;
    return sorted.filter(m => m.nama_ref_iku.toLowerCase().includes(q) || String(m.ref_tahun_iku).includes(q));
  }, [masters, ikuSearchKeyword]);

  // POIN 3: Options untuk popover pindah IKU
  const filteredMoveMasters = useMemo(() => {
    const q = moveSearchText.toLowerCase().trim();
    const sorted = [...masters].sort((a, b) => 
      a.nama_ref_iku.localeCompare(b.nama_ref_iku, undefined, { numeric: true, sensitivity: 'base' })
    );
    if (!q) return sorted;
    return sorted.filter(m => m.nama_ref_iku.toLowerCase().includes(q));
  }, [masters, moveSearchText]);

  // Options untuk popover pindah massal via checkbox
  const filteredBulkMoveMasters = useMemo(() => {
    const q = bulkMoveSearchText.toLowerCase().trim();
    const sorted = [...masters].sort((a, b) => 
      a.nama_ref_iku.localeCompare(b.nama_ref_iku, undefined, { numeric: true, sensitivity: 'base' })
    );
    if (!q) return sorted;
    return sorted.filter(m => m.nama_ref_iku.toLowerCase().includes(q));
  }, [masters, bulkMoveSearchText]);

  // Ekspor Excel Multi-Sheet Per IKU (Sesuai Filter Aktif) dengan Desain Menarik & Profesional
  const handleExportExcelAll = async () => {
    if (allFlattenedItems.length === 0) {
      showToast('Tidak ada data yang dapat diekspor sesuai filter saat ini.', 'error');
      return;
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Portal Keuangan UGM';
    workbook.lastModifiedBy = 'Sistem Pemetaan IKU';
    workbook.created = new Date();
    workbook.modified = new Date();

    // 1. SHEET REKAPITULASI (Ringkasan Seluruh IKU yang lolos filter)
    const summarySheet = workbook.addWorksheet('Ringkasan Rekapitulasi', {
      views: [{ showGridLines: true }]
    });

    // Judul & Filter Header
    summarySheet.mergeCells('A1:G1');
    const titleCell = summarySheet.getCell('A1');
    titleCell.value = 'LAPORAN REKAPITULASI PEMETAAN REFERENSI IKU';
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { vertical: 'middle' };

    summarySheet.mergeCells('A2:G2');
    const subtitleCell = summarySheet.getCell('A2');
    const filterInfo = [
      `Tahun: ${selectedTahun === 'all' ? 'Semua Tahun' : selectedTahun}`,
      selectedRef !== 'ALL' ? `IKU: ${selectedRef}` : null,
      searchQuery ? `Pencarian: "${searchQuery}"` : null,
      `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    ].filter(Boolean).join(' | ');
    subtitleCell.value = filterInfo;
    subtitleCell.font = { italic: true, size: 9, color: { argb: 'FF64748B' } };
    subtitleCell.alignment = { vertical: 'middle' };

    summarySheet.addRow([]); // Blank row 3

    // Kolom Ringkasan (Menambahkan Uraian Indikator)
    summarySheet.getRow(4).values = [
      'No',
      'Tahun',
      'Referensi Indikator Kinerja Utama (IKU)',
      'Uraian Teknis Indikator',
      'Total Kegiatan RKAT',
      'Sudah Dikunci',
      'Belum Dikunci',
      'Pagu Anggaran (Rp)',
      'Realisasi Serapan (Rp)',
      '% Serapan',
      'Progres Pemetaan'
    ];

    const sumHeaderRow = summarySheet.getRow(4);
    sumHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    sumHeaderRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }
    };
    sumHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' };
    sumHeaderRow.height = 24;

    summarySheet.columns = [
      { key: 'no', width: 6 },
      { key: 'tahun', width: 10 },
      { key: 'ref_iku', width: 45 },
      { key: 'uraian', width: 55 },
      { key: 'total', width: 18 },
      { key: 'locked', width: 14 },
      { key: 'unlocked', width: 14 },
      { key: 'anggaran', width: 22 },
      { key: 'realisasi', width: 22 },
      { key: 'persen_serapan', width: 14 },
      { key: 'pct', width: 18 },
    ];

    const activeGroupsWithData = groups.filter(g => g.items.length > 0);
    let totalAllKegiatan = 0;
    let totalAllLocked = 0;
    let totalAllAnggaranExport = 0;
    let totalAllRealisasiExport = 0;

    activeGroupsWithData.forEach((g, idx) => {
      const lockedCount = g.items.filter(it => lockedItemIds[it.id]).length;
      const unLockedCount = g.items.length - lockedCount;
      const pct = g.items.length > 0 ? Math.round((lockedCount / g.items.length) * 100) : 0;
      totalAllKegiatan += g.items.length;
      totalAllLocked += lockedCount;

      const gAng = g.totalAnggaran || 0;
      const gReal = g.totalRealisasi || 0;
      const gPersen = gAng > 0 ? ((gReal / gAng) * 100).toFixed(1) + '%' : '0%';
      totalAllAnggaranExport += gAng;
      totalAllRealisasiExport += gReal;

      const uTeknis = g.uraian || IKU_URAIAN_2026[g.ref_iku] || '-';

      const row = summarySheet.addRow([
        idx + 1,
        g.ref_tahun_iku,
        g.ref_iku,
        uTeknis,
        g.items.length,
        lockedCount,
        unLockedCount,
        gAng,
        gReal,
        gPersen,
        `${pct}%`
      ]);

      const isEven = idx % 2 === 1;
      row.height = 24;
      row.font = { size: 9 };
      row.alignment = { vertical: 'middle' };
      row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(4).alignment = { vertical: 'middle', wrapText: true };
      row.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' };
      row.getCell(8).numFmt = '#,##0';
      row.getCell(9).alignment = { vertical: 'middle', horizontal: 'right' };
      row.getCell(9).numFmt = '#,##0';
      row.getCell(10).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(11).alignment = { vertical: 'middle', horizontal: 'center' };

      row.eachCell((cell) => {
        if (isEven) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' }
          };
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    });

    // Total Row di Sheet Summary
    const totalRow = summarySheet.addRow([
      'TOTAL',
      '',
      `${activeGroupsWithData.length} Kelompok IKU`,
      '',
      totalAllKegiatan,
      totalAllLocked,
      totalAllKegiatan - totalAllLocked,
      totalAllAnggaranExport,
      totalAllRealisasiExport,
      totalAllAnggaranExport > 0 ? ((totalAllRealisasiExport / totalAllAnggaranExport) * 100).toFixed(1) + '%' : '0%',
      `${totalAllKegiatan > 0 ? Math.round((totalAllLocked / totalAllKegiatan) * 100) : 0}%`
    ]);
    totalRow.height = 22;
    totalRow.font = { bold: true, size: 9, color: { argb: 'FF1E293B' } };
    totalRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' }
    };
    totalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' };
    totalRow.getCell(8).numFmt = '#,##0';
    totalRow.getCell(9).alignment = { vertical: 'middle', horizontal: 'right' };
    totalRow.getCell(9).numFmt = '#,##0';
    totalRow.getCell(10).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(11).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    // 2. SHEET REKAPITULASI PER UNIT
    if (unitSummaryData && Object.keys(unitSummaryData).length > 0) {
      const unitSheet = workbook.addWorksheet('Rekapitulasi Per Unit', {
        views: [{ showGridLines: true }]
      });

      unitSheet.mergeCells('A1:G1');
      const unitTitleCell = unitSheet.getCell('A1');
      unitTitleCell.value = 'LAPORAN DISTRIBUSI ALOKASI & REALISASI IKU PER UNIT KERJA';
      unitTitleCell.font = { bold: true, size: 14, color: { argb: 'FF1E3A8A' } };
      unitTitleCell.alignment = { vertical: 'middle' };

      unitSheet.addRow([]);

      unitSheet.getRow(3).values = [
        'No',
        'Kode & Nama Unit Kerja',
        'Pagu Anggaran (Rp)',
        'Realisasi Serapan (Rp)',
        '% Serapan',
        'Jumlah Transaksi Belanja',
        'Rincian Kontribusi IKU'
      ];

      const uHeaderRow = unitSheet.getRow(3);
      uHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      uHeaderRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0D9488' }
      };
      uHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' };
      uHeaderRow.height = 24;

      unitSheet.columns = [
        { key: 'no', width: 6 },
        { key: 'unit', width: 45 },
        { key: 'anggaran', width: 22 },
        { key: 'realisasi', width: 22 },
        { key: 'persen', width: 14 },
        { key: 'trx', width: 18 },
        { key: 'rincian', width: 60 }
      ];

      const sortedUnitEntries = Object.entries(unitSummaryData).sort((a, b) => b[1].totalAng - a[1].totalAng);
      let totUnitAng = 0;
      let totUnitReal = 0;
      let totUnitTrx = 0;

      sortedUnitEntries.forEach(([unitName, uData], uIdx) => {
        totUnitAng += uData.totalAng;
        totUnitReal += uData.totalReal;
        totUnitTrx += uData.totalTrx;

        const uPct = uData.totalAng > 0 ? ((uData.totalReal / uData.totalAng) * 100).toFixed(1) + '%' : '0%';
        const ikuDetails = Object.entries(uData.ikuMap || {})
          .map(([ikName, ikVal]) => `${ikName} (Rp ${formatRupiahShort(ikVal.ang)})`)
          .join('; ');

        const uRow = unitSheet.addRow([
          uIdx + 1,
          unitName,
          uData.totalAng,
          uData.totalReal,
          uPct,
          uData.totalTrx,
          ikuDetails
        ]);

        const isEven = uIdx % 2 === 1;
        uRow.height = 20;
        uRow.font = { size: 9 };
        uRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
        uRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
        uRow.getCell(3).numFmt = '#,##0';
        uRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
        uRow.getCell(4).numFmt = '#,##0';
        uRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
        uRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
        uRow.getCell(7).alignment = { vertical: 'middle', wrapText: false };

        uRow.eachCell((cell) => {
          if (isEven) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' }
            };
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };
        });
      });

      const uTotalRow = unitSheet.addRow([
        'TOTAL',
        `${sortedUnitEntries.length} Unit Kerja`,
        totUnitAng,
        totUnitReal,
        totUnitAng > 0 ? ((totUnitReal / totUnitAng) * 100).toFixed(1) + '%' : '0%',
        totUnitTrx,
        ''
      ]);
      uTotalRow.height = 22;
      uTotalRow.font = { bold: true, size: 9 };
      uTotalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      uTotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
      uTotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      uTotalRow.getCell(3).numFmt = '#,##0';
      uTotalRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
      uTotalRow.getCell(4).numFmt = '#,##0';
      uTotalRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
      uTotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
      uTotalRow.eachCell((cell) => {
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF94A3B8' } },
          bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    }

    // 3. SHEET PER IKU
    const usedSheetNames = new Set<string>(['Ringkasan Rekapitulasi']);

    activeGroupsWithData.forEach((g) => {
      // Buat nama sheet yang valid di Excel (maks 31 char, tanpa char terlarang)
      let rawName = g.ref_iku.replace(/[*?:/\\\[\]]/g, '').trim();
      const match = rawName.match(/^(IKU\s*[0-9A-Za-z.-]+)/i);
      let shortName = match ? match[1] : (rawName.slice(0, 25) || 'IKU');
      if (rawName === 'Belum Ada IKU') shortName = 'Belum Ada IKU';

      let sheetName = shortName.slice(0, 30);
      let dupCounter = 2;
      while (usedSheetNames.has(sheetName)) {
        sheetName = `${shortName.slice(0, 26)} (${dupCounter})`;
        dupCounter++;
      }
      usedSheetNames.add(sheetName);

      const sheet = workbook.addWorksheet(sheetName, {
        views: [{ showGridLines: true }]
      });

      // Baris 1: Judul IKU
      sheet.mergeCells('A1:J1');
      const headerCell = sheet.getCell('A1');
      headerCell.value = `REFERENSI: ${g.ref_iku} (TA ${g.ref_tahun_iku})`;
      headerCell.font = { bold: true, size: 12, color: { argb: 'FF1E3A8A' } };
      headerCell.alignment = { vertical: 'middle' };

      // Baris 2: Keterangan / Uraian
      sheet.mergeCells('A2:J2');
      const descCell = sheet.getCell('A2');
      descCell.value = g.uraian 
        ? `Uraian Indikator: ${g.uraian} | Total: ${g.items.length} Kegiatan RKAT` 
        : `Total: ${g.items.length} Kegiatan RKAT`;
      descCell.font = { italic: true, size: 9, color: { argb: 'FF475569' } };
      descCell.alignment = { vertical: 'middle' };

      sheet.addRow([]); // Blank row 3

      // Header Tabel Baris 4
      sheet.getRow(4).values = [
        'No',
        'Status Kunci',
        'Kode Kegiatan',
        'Nama Kegiatan (RKAT)',
        'Pagu Anggaran (Rp)',
        'Realisasi Serapan (Rp)',
        '% Serapan',
        'Kode Program',
        'Nama Program',
        'Kode Sasaran',
        'Nama Sasaran',
        'Kode Tujuan',
        'Nama Tujuan'
      ];

      const dataHeaderRow = sheet.getRow(4);
      dataHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9.5 };
      dataHeaderRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: g.ref_iku === 'Belum Ada IKU' ? 'FFB45309' : 'FF1E3A8A' }
      };
      dataHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' };
      dataHeaderRow.height = 24;

      sheet.columns = [
        { key: 'no', width: 6 },
        { key: 'status', width: 15 },
        { key: 'kegiatan_kode', width: 18 },
        { key: 'kegiatan_nama', width: 45 },
        { key: 'anggaran', width: 22 },
        { key: 'realisasi', width: 22 },
        { key: 'persen_serapan', width: 14 },
        { key: 'program_kode', width: 16 },
        { key: 'program_nama', width: 32 },
        { key: 'sasaran_kode', width: 16 },
        { key: 'sasaran_nama', width: 32 },
        { key: 'tujuan_kode', width: 16 },
        { key: 'tujuan_nama', width: 32 },
      ];

      g.items.forEach((item, itemIdx) => {
        const isLocked = lockedItemIds[item.id];
        const itAng = item.anggaran || 0;
        const itReal = item.realisasi || 0;
        const itPct = itAng > 0 ? ((itReal / itAng) * 100).toFixed(1) + '%' : '0%';

        const row = sheet.addRow([
          itemIdx + 1,
          isLocked ? '🔒 Terkunci' : 'Belum Dikunci',
          item.kegiatan_kode || '-',
          item.kegiatan_nama || '-',
          itAng,
          itReal,
          itPct,
          item.program_kode || '-',
          item.program_nama || '-',
          item.sasaran_kode || '-',
          item.sasaran_nama || '-',
          item.tujuan_kode || '-',
          item.tujuan_nama || '-'
        ]);

        const isRowEven = itemIdx % 2 === 1;
        row.height = 20;
        row.font = { size: 9 };
        row.alignment = { vertical: 'middle' };
        row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
        row.getCell(5).numFmt = '#,##0';
        row.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };
        row.getCell(6).numFmt = '#,##0';
        row.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(10).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(12).alignment = { vertical: 'middle', horizontal: 'center' };

        row.eachCell((cell) => {
          if (isRowEven) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' }
            };
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };
        });
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const filterSuffix = selectedRef !== 'ALL' ? `_${selectedRef.slice(0, 15).replace(/[^a-zA-Z0-9]/g, '_')}` : '';
    a.download = `Pemetaan_IKU_${selectedTahun}${filterSuffix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
    showToast(`File Excel pemetaan (${allFlattenedItems.length} kegiatan pada ${activeGroupsWithData.length} Sheet IKU) berhasil diunduh.`, 'success');
  };

  return (
    <div className={hideHeader ? "w-full text-slate-800 antialiased font-sans space-y-4" : "min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-blue-50/40 text-slate-800 antialiased font-sans"}>
      
      {/* NAVBAR PUBLIK TERPADU & TOMBOL SALIN LINK PUBLIK */}
      {!hideHeader && <PublicNavHeader currentPath="/iku" title="Katalog & Pemetaan IKU" />}

      {/* TOAST NOTIFIKASI */}
      {toastMsg && (
        <div className={`fixed top-20 right-6 z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 transition-all animate-in slide-in-from-top-4 ${
          toastMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          toastMsg.type === 'info' ? 'bg-amber-50 border-amber-200 text-amber-800' :
          'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {toastMsg.type === 'success' && <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />}
          {toastMsg.type === 'info' && <AlertTriangle size={18} className="text-amber-600 shrink-0" />}
          {toastMsg.type === 'error' && <X size={18} className="text-rose-600 shrink-0" />}
          <p className="text-xs font-bold max-w-sm">{toastMsg.text}</p>
        </div>
      )}

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* HERO BANNER */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-3xl space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-blue-200 text-xs font-bold">
                <Award size={14} className="text-amber-300" />
                <span>Referensi &amp; Penyelarasan RKA Terpadu</span>
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white">
                Kamus Pemetaan IKU &amp; Hirarki Kegiatan
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
                Penyelarasan hirarki Tujuan, Sasaran, Program, dan Kegiatan RKAT ke Referensi IKU Kemendikbudristek / PTN-BH. Mendukung checklist verifikasi kegiatan, pemindahan kegiatan antar IKU, serta unduh Excel per IKU.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* POIN 1: Tombol Toggle Grafik Pie */}
              <button
                type="button"
                onClick={() => setShowChart(!showChart)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 active:scale-95 text-xs font-bold rounded-2xl border transition-all cursor-pointer ${
                  showChart 
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md' 
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                }`}
                title="Buka / tutup visualisasi grafik pie distribusi kegiatan"
              >
                <PieChartIcon size={14} />
                <span>{showChart ? 'Tutup Grafik Pie' : 'Buka Grafik Pie'}</span>
              </button>

              {/* Tombol Unduh Excel Hasil Filter / Seluruh Data (Multi-Sheet Per IKU) */}
              <button
                type="button"
                onClick={handleExportExcelAll}
                disabled={loading || allFlattenedItems.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-lg shadow-emerald-900/30 transition-all cursor-pointer disabled:opacity-50"
                title="Unduh hasil pemetaan aktif ke file Excel (Multi-Sheet per IKU & Ringkasan Rekapitulasi)"
              >
                <Download size={14} />
                <span>Unduh Excel ({allFlattenedItems.length})</span>
              </button>

              {/* Tombol Tambah Kegiatan Baru (Hanya untuk Pengguna Login) */}
              {canManageActivities && (
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-lg shadow-indigo-900/30 transition-all cursor-pointer"
                  title="Tambah kegiatan baru ke dalam pemetaan IKU (Khusus mode login)"
                >
                  <PlusCircle size={15} className="stroke-[2.5]" />
                  <span>Tambah Kegiatan</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                TAHUN AKTIF
              </span>
              <div className="text-xl font-black text-slate-900 font-mono">
                {selectedTahun === 'all' ? 'Semua Tahun' : `Tahun ${selectedTahun}`}
              </div>
              <span className="text-[11px] font-bold text-blue-600">
                {selectedTahun === '2026' ? '17 Master IKU Baru' : selectedTahun === '2025' ? '11 Master IKU' : '28 Total Master'}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <Target size={20} />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                MASTER REFERENSI
              </span>
              <div className="text-xl font-black text-indigo-900 font-mono">
                {masters.length} <span className="text-xs font-bold text-slate-400 font-sans">IKU</span>
              </div>
              <span className="text-[11px] font-bold text-indigo-600">
                {groups.length} Grup Ditampilkan (A-Z)
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
              <Layers size={20} />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                KEGIATAN TERPETAKAN
              </span>
              <div className="text-xl font-black text-emerald-900 font-mono">
                {totalMatched.toLocaleString('id-ID')} <span className="text-xs font-bold text-slate-400 font-sans">Baris</span>
              </div>
              <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                <Lock size={12} className="text-emerald-700" />
                <span>{totalLockedCount} kegiatan dikunci (IKU Sudah Dipetakan)</span>
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <CheckCircle2 size={20} />
            </div>
          </div>

          {/* POIN 5: METRIC BELUM TERPETAKAN */}
          <div 
            onClick={() => {
              setSelectedRef('Belum Ada IKU');
              setViewMode('grouped');
              const el = document.getElementById('group-unmapped-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="bg-gradient-to-br from-amber-50 to-orange-50/60 rounded-2xl p-4 border-2 border-amber-300 shadow-xs flex items-center justify-between cursor-pointer hover:border-amber-500 transition-all group"
            title="Klik untuk melihat tampungan kegiatan yang belum ada IKU (hasil lepas/hapus)"
          >
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1 mb-0.5">
                <AlertTriangle size={12} className="text-amber-600" />
                <span>TAMPUNGAN BELUM ADA IKU</span>
              </span>
              <div className="text-xl font-black text-amber-950 font-mono">
                {unmappedCount} <span className="text-xs font-bold text-amber-700 font-sans">Kegiatan</span>
              </div>
              <span className="text-[11px] font-black text-amber-800 group-hover:underline">
                👉 Klik untuk tinjau &amp; petakan
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-200 text-amber-800 flex items-center justify-center shrink-0 border border-amber-300 shadow-2xs group-hover:scale-105 transition-all">
              <AlertTriangle size={20} />
            </div>
          </div>
        </div>

        {/* ROW 2: KARTU STATISTIK KEUANGAN (PAGU ANGGARAN & REALISASI SERAPAN DARI RKAT) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-gradient-to-br from-blue-900 to-indigo-950 rounded-2xl p-4.5 text-white shadow-md flex items-center justify-between border border-blue-800/80">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-300 flex items-center gap-1.5 mb-1">
                <Wallet size={13} className="text-blue-400" />
                <span>PAGU ANGGARAN (RKAT {selectedTahun === 'all' ? '2026' : selectedTahun})</span>
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white" title={`Rp ${formatRupiahFull(summary.totalAnggaran)}`}>
                Rp {formatRupiahShort(summary.totalAnggaran)}
              </div>
              <span className="text-[11px] font-medium text-blue-200 mt-1 block">
                Total alokasi belanja terpetakan
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/10 text-blue-300 flex items-center justify-center shrink-0 border border-white/15 backdrop-blur-xs">
              <Coins size={22} />
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-900 to-teal-950 rounded-2xl p-4.5 text-white shadow-md flex items-center justify-between border border-emerald-800/80">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5 mb-1">
                <TrendingUp size={13} className="text-emerald-400" />
                <span>REALISASI SERAPAN</span>
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white" title={`Rp ${formatRupiahFull(summary.totalRealisasi)}`}>
                Rp {formatRupiahShort(summary.totalRealisasi)}
              </div>
              <span className="text-[11px] font-medium text-emerald-200 mt-1 block">
                Total serapan transaksi tercatat
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/10 text-emerald-300 flex items-center justify-center shrink-0 border border-white/15 backdrop-blur-xs">
              <Activity size={22} />
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-900 to-slate-950 rounded-2xl p-4.5 text-white shadow-md flex flex-col justify-between border border-purple-800/80">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5 mb-1">
                  <PieChartIcon size={13} className="text-purple-400" />
                  <span>PERSENTASE SERAPAN</span>
                </span>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white">
                  {summary.persenRealisasi.toFixed(2)}%
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider border ${
                summary.persenRealisasi >= 75 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' 
                  : summary.persenRealisasi >= 50 
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/30' 
                    : 'bg-rose-500/20 text-rose-300 border-rose-400/30'
              }`}>
                {summary.persenRealisasi >= 75 ? 'Optimal' : summary.persenRealisasi >= 50 ? 'Sedang' : 'Rendah'}
              </span>
            </div>
            {/* Visual Progress Bar */}
            <div className="mt-2.5">
              <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden border border-white/10">
                <div 
                  className="bg-gradient-to-r from-emerald-400 to-teal-300 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, Math.max(0, summary.persenRealisasi))}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-300 mt-1">
                <span>0%</span>
                <span>Rasio: Realisasi / Pagu</span>
                <span>100%</span>
              </div>
            </div>
          </div>
        </div>

        {/* GRAFIK PIE CHART DAN TABEL DISTRIBUSI INDIKATOR LENGKAP */}
        {showChart && chartData.length > 0 && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-5 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <PieChartIcon size={17} className="text-blue-600" />
                  <span>Grafik Distribusi Jumlah Kegiatan per IKU (Tahun {selectedTahun === 'all' ? '2025 - 2026' : selectedTahun})</span>
                </h3>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Diagram proporsi kegiatan RKAT terpetakan per IKU beserta rincian pagu anggaran dan realisasi serapan di tabel bawahnya.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                  {chartData.length} Indikator Terpetakan
                </span>
                <button
                  type="button"
                  onClick={() => setShowChart(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                  title="Tutup Grafik"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* AREA GRAFIK DONUT / PIE (CENTERED DENGAN TOOLTIP RAPI DAN LUAS) */}
            <div className="w-full flex flex-col items-center justify-center py-4 relative">
              <div className="h-80 sm:h-96 w-full max-w-2xl relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip
                      allowEscapeViewBox={{ x: false, y: false }}
                      wrapperStyle={{ zIndex: 100 }}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.75rem',
                        border: '1px solid #cbd5e1',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
                        padding: '10px 14px',
                        fontSize: '11px',
                        fontWeight: '600',
                        color: '#1e293b',
                        maxWidth: '280px',
                        whiteSpace: 'pre-wrap',
                        lineHeight: '1.4'
                      }}
                      formatter={(val: any, name: any, item: any) => [
                        `${val} Kegiatan (${Math.round((Number(val) / (totalMatched || 1)) * 100)}%)${item?.payload?.anggaran > 0 ? `\n• Pagu: Rp ${formatRupiahShort(item.payload.anggaran)}\n• Serapan: Rp ${formatRupiahShort(item.payload.realisasi)} (${item.payload.persen}%)` : ''}`,
                        item.payload.fullName
                      ]}
                    />
                    <Pie
                      data={chartData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={125}
                      paddingAngle={2}
                      animationDuration={600}
                      onClick={(entry: any) => {
                        const targetName = entry?.payload?.fullName || entry?.fullName;
                        if (targetName) {
                          setSelectedRef(targetName === selectedRef ? 'ALL' : targetName);
                        }
                      }}
                      cursor="pointer"
                    >
                      {chartData.map((entry, index) => {
                        const isFocus = selectedRef === 'ALL' || selectedRef === entry.fullName;
                        const baseColor = entry.fullName === 'Belum Ada IKU' ? '#f59e0b' : PIE_COLORS[index % PIE_COLORS.length];
                        return (
                          <Cell 
                            key={`cell-pie-${index}`} 
                            fill={isFocus ? baseColor : '#cbd5e1'} 
                            stroke={selectedRef === entry.fullName ? '#1e293b' : '#ffffff'}
                            strokeWidth={selectedRef === entry.fullName ? 3 : 1}
                            style={{
                              transform: selectedRef === entry.fullName ? 'scale(1.04)' : 'scale(1)',
                              transformOrigin: 'center center',
                              transition: 'all 0.3s ease'
                            }}
                          />
                        );
                      })}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Donut Info */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                  <div className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none">
                    {selectedRef !== 'ALL' ? (chartData.find(c => c.fullName === selectedRef)?.count || totalMatched) : totalMatched}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1.5">
                    {selectedRef !== 'ALL' ? 'Kegiatan Terpilih' : 'Total Kegiatan'}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-1 text-center">
                {selectedRef !== 'ALL' ? (
                  <span>
                    Fokus pada: <strong className="text-blue-700">{selectedRef}</strong>.{' '}
                    <button 
                      type="button" 
                      onClick={() => setSelectedRef('ALL')} 
                      className="text-blue-600 underline font-bold ml-1 hover:text-blue-800"
                    >
                      Reset Fokus (Lihat Semua)
                    </button>
                  </span>
                ) : (
                  <span>Klik potongan diagram atau baris tabel di bawah untuk fokus pada IKU tertentu</span>
                )}
              </div>
            </div>

            {/* TABEL KETERANGAN DISTRIBUSI (DI BAWAH GRAFIK DENGAN ANGGARAN, REALISASI, DAN %) */}
            <div className="bg-slate-50/70 rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="p-3.5 sm:p-4 bg-slate-100/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Info size={14} className="text-blue-600" />
                  <span>Keterangan Distribusi ({chartData.length} Indikator):</span>
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Klik salah satu baris untuk memfilter tampilan daftar kegiatan di bawah
                </span>
              </div>

              <div className="overflow-x-auto max-h-96 custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100/90 text-slate-600 uppercase text-[10px] font-black sticky top-0 z-10 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">No</th>
                      <th className="py-2.5 px-3">Indikator IKU</th>
                      <th className="py-2.5 px-3 text-right">Jumlah Kegiatan</th>
                      <th className="py-2.5 px-3 text-right">Porsi (%)</th>
                      <th className="py-2.5 px-3 text-right">Pagu Anggaran (Rp)</th>
                      <th className="py-2.5 px-3 text-right">Realisasi Serapan (Rp)</th>
                      <th className="py-2.5 px-3 text-center">% Serapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 bg-white">
                    {chartData.map((item, idx) => {
                      const pct = Math.round((item.count / (totalMatched || 1)) * 100);
                      const color = item.fullName === 'Belum Ada IKU' ? '#f59e0b' : PIE_COLORS[idx % PIE_COLORS.length];
                      const isSelected = selectedRef === item.fullName;

                      return (
                        <tr
                          key={`dist-row-${idx}`}
                          onClick={() => {
                            setSelectedRef(selectedRef === item.fullName ? 'ALL' : item.fullName);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected 
                              ? 'bg-blue-100 font-black text-blue-950 ring-2 ring-blue-500/30' 
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <td className="py-2 px-3 text-center text-slate-400 font-mono text-[10px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <span 
                                className="w-3 h-3 rounded-full shrink-0 shadow-2xs border border-white" 
                                style={{ backgroundColor: color }}
                              />
                              <span className="font-semibold text-slate-800" title={item.fullName}>
                                {item.fullName}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                            {item.count}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500">
                            {pct}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-medium text-slate-800">
                            {item.anggaran > 0 ? `Rp ${formatRupiahFull(item.anggaran)}` : '-'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-medium text-emerald-700">
                            {item.realisasi > 0 ? `Rp ${formatRupiahFull(item.realisasi)}` : '-'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {item.anggaran > 0 ? (
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black font-mono border ${
                                Number(item.persen) >= 75
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : Number(item.persen) >= 50
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}>
                                {item.persen}%
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[10px]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* Footer Ringkasan Total */}
                  <tfoot className="bg-slate-100/90 font-black text-slate-800 text-[11px] border-t-2 border-slate-300">
                    <tr>
                      <td colSpan={2} className="py-2.5 px-3 text-right uppercase tracking-wider">
                        Total Keseluruhan:
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {totalMatched}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        100%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        Rp {formatRupiahFull(summary.totalAnggaran)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                        Rp {formatRupiahFull(summary.totalRealisasi)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black font-mono bg-blue-100 text-blue-900 border border-blue-200">
                          {summary.persenRealisasi.toFixed(2)}%
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TOOLBAR FILTER & COMBOBOX ANTI KEPOTONG */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-4">
          
          <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-4">
            
            {/* POIN 2: COMBOBOX DI SEBELAH KIRI DENGAN TEKS PENUH TIDAK KEPOTONG */}
            <div className="flex-1 space-y-1 relative" ref={comboboxRef}>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Filter size={13} className="text-blue-600" />
                  <span>Pilih Referensi IKU (Filter Lengkap):</span>
                </span>
                {selectedRef !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedRef('ALL')}
                    className="text-[10px] text-blue-600 hover:underline font-bold"
                  >
                    Tampilkan Semua IKU
                  </button>
                )}
              </label>

              {/* Combobox Trigger Button */}
              <button
                type="button"
                onClick={() => setIsIkuComboboxOpen(!isIkuComboboxOpen)}
                className="w-full text-left pl-3.5 pr-10 py-2.5 bg-slate-50 hover:bg-slate-100/90 border border-slate-300 rounded-2xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer shadow-2xs relative flex items-center justify-between"
              >
                <div className="leading-snug pr-2 break-words">
                  {selectedRef === 'ALL' ? (
                    <span className="text-slate-800">🌟 Tampilkan Seluruh Referensi IKU ({masters.length} IKU) — Sort by Abjad</span>
                  ) : selectedRef === 'Belum Ada IKU' ? (
                    <span className="text-amber-800 font-black">⚠️ [Tampungan] Belum Ada IKU ({unmappedCount} Kegiatan)</span>
                  ) : (
                    <span className="text-blue-900 font-extrabold">{selectedRef}</span>
                  )}
                </div>
                <ChevronDown size={16} className={`text-slate-400 shrink-0 transition-transform ${isIkuComboboxOpen ? 'rotate-180 text-blue-600' : ''}`} />
              </button>

              {/* Combobox Dropdown Popover (Wrap text, Searchable, 100% Tidak Kepotong) */}
              {isIkuComboboxOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 space-y-2 max-h-[420px] flex flex-col animate-in fade-in zoom-in-95">
                  {/* Search inside combobox */}
                  <div className="relative shrink-0">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={ikuSearchKeyword}
                      onChange={e => setIkuSearchKeyword(e.target.value)}
                      placeholder="Ketik untuk mencari referensi IKU..."
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                    />
                    {ikuSearchKeyword && (
                      <button
                        type="button"
                        onClick={() => setIkuSearchKeyword('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* List Options (POIN 4: Diurutkan secara abjad A-Z) */}
                  <div className="overflow-y-auto divide-y divide-slate-100 flex-1 pr-1 space-y-1 max-h-[320px]">
                    {/* Option All */}
                    <div
                      onClick={() => {
                        setSelectedRef('ALL');
                        setIsIkuComboboxOpen(false);
                      }}
                      className={`p-2.5 rounded-xl cursor-pointer text-xs font-bold transition-colors flex items-center justify-between ${
                        selectedRef === 'ALL' ? 'bg-blue-50 text-blue-800 font-black' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <span>🌟 Tampilkan Seluruh Referensi IKU ({masters.length} IKU)</span>
                      {selectedRef === 'ALL' && <Check size={14} className="text-blue-600 shrink-0" />}
                    </div>

                    {/* Option Belum Ada IKU */}
                    <div
                      onClick={() => {
                        setSelectedRef('Belum Ada IKU');
                        setIsIkuComboboxOpen(false);
                      }}
                      className={`p-2.5 rounded-xl cursor-pointer text-xs font-bold transition-colors flex items-center justify-between ${
                        selectedRef === 'Belum Ada IKU' ? 'bg-amber-100 text-amber-900 font-black' : 'hover:bg-amber-50 text-amber-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                        <span>⚠️ [Tampungan Lepas/Hapus] Belum Ada IKU</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                        {unmappedCount} kegiatan
                      </span>
                    </div>

                    {/* Master List (Sort by Abjad A-Z) */}
                    {filteredComboboxMasters.map(m => {
                      const matchG = groups.find(g => g.ref_iku === m.nama_ref_iku);
                      const count = matchG ? matchG.count : 0;
                      const isSelected = selectedRef === m.nama_ref_iku;

                      return (
                        <div
                          key={`${m.ref_tahun_iku}_${m.id}`}
                          onClick={() => {
                            setSelectedRef(m.nama_ref_iku);
                            setIsIkuComboboxOpen(false);
                          }}
                          className={`p-2.5 rounded-xl cursor-pointer text-xs transition-colors space-y-1 ${
                            isSelected ? 'bg-blue-50 border border-blue-200 text-blue-900 font-black' : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                              Tahun {m.ref_tahun_iku}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 shrink-0">
                              {count} kegiatan
                            </span>
                          </div>
                          <p className="leading-snug break-words whitespace-normal font-semibold">
                            {m.nama_ref_iku}
                          </p>
                          {(() => {
                            const u = getIkuUraian({ ref_iku: m.nama_ref_iku, uraian: m.uraian });
                            if (!u || u.startsWith('-')) return null;
                            return (
                              <p className="text-[10px] text-slate-500 line-clamp-2 leading-tight font-normal">
                                {u}
                              </p>
                            );
                          })()}
                        </div>
                      );
                    })}

                    {filteredComboboxMasters.length === 0 && (
                      <div className="p-4 text-center text-xs text-slate-400">
                        Tidak ada referensi IKU yang cocok dengan kata kunci "{ikuSearchKeyword}"
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* KANAN: Tahun & View Mode (Responsif Bersebelahan Rapi) */}
            <div className="flex flex-wrap sm:flex-nowrap items-end gap-3 shrink-0">
              {/* Tahun Pill */}
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                  Tahun IKU:
                </span>
                <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200 gap-1 w-full sm:w-auto">
                  {['2026', '2025', 'all'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSelectedTahun(t);
                        setSelectedRef('ALL');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        selectedTahun === t
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                      }`}
                    >
                      {t === 'all' ? 'Semua' : t}
                    </button>
                  ))}
                </div>
              </div>

              {/* View Mode Toggle */}
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                  Format:
                </span>
                <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setViewMode('grouped')}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      viewMode === 'grouped' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers size={13} />
                    <span>Grup IKU</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('unit')}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      viewMode === 'unit' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 size={13} />
                    <span>Unit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('rekap')}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      viewMode === 'rekap' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Coins size={13} />
                    <span>Rekap Anggaran</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      viewMode === 'table' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileSpreadsheet size={13} />
                    <span>Tabel Flat</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* BARIS 2: SEARCH INPUT & QUICK BUTTONS */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-center">
            {/* Search Input */}
            <div className="md:col-span-8 relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari kode/nama kegiatan, kode/nama program, kode/nama sasaran, kode/nama tujuan..."
                className="w-full pl-10 pr-12 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Quick Actions & Accordion Controls */}
            <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-2">
              {viewMode === 'grouped' && (
                <>
                  <button
                    type="button"
                    onClick={expandAll}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                  >
                    Buka Semua
                  </button>
                  <button
                    type="button"
                    onClick={collapseAll}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                  >
                    Tutup Semua
                  </button>
                </>
              )}

              {(searchQuery || selectedRef !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedRef('ALL');
                  }}
                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>
        </div>

        {/* LOADING STATE */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 flex flex-col items-center justify-center space-y-3">
            <RefreshCw size={32} className="animate-spin text-blue-600" />
            <p className="text-xs font-bold text-slate-500">Memuat data pemetaan IKU &amp; hirarki kegiatan...</p>
          </div>
        )}

        {/* CONTENT VIEW: GROUPED ACCORDION (POIN 1, 2, 3, 4, 5, 6) */}
        {!loading && viewMode === 'grouped' && (
          <div className="space-y-4">

            {/* EMPTY STATE */}
            {groups.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-2">
                <Target size={36} className="mx-auto text-slate-300" />
                <h3 className="text-sm font-black text-slate-700">Tidak ada data pemetaan yang cocok</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Coba ubah kata kunci pencarian atau ganti filter tahun untuk melihat data lainnya.
                </p>
              </div>
            ) : (
              /* POIN 4: Seluruh grup tampil sekaligus (tanpa pagination luar) diurutkan alfabet A-Z */
              groups.map((group, groupIdx) => {
                const groupKey = `${group.ref_tahun_iku}_${group.ref_iku}`;
                const isExpanded = !!expandedGroups[groupKey];
                const isUnmapped = group.ref_iku === 'Belum Ada IKU';
                const groupUraian = getIkuUraian(group);

                // Paging di dalam tabel kegiatan grup accordion (15 kegiatan per page)
                const currentInnerPage = innerPages[groupKey] || 1;
                const totalInnerPages = Math.ceil(group.items.length / innerPageSize) || 1;
                const paginatedItems = group.items.slice((currentInnerPage - 1) * innerPageSize, currentInnerPage * innerPageSize);

                return (
                  <div
                    key={groupKey}
                    id={isUnmapped ? 'group-unmapped-section' : undefined}
                    className={`bg-white rounded-3xl border shadow-xs transition-all duration-200 relative ${
                      isUnmapped 
                        ? 'border-2 border-amber-400 ring-2 ring-amber-200/60' 
                        : 'border-slate-200/90 hover:border-blue-300/80'
                    }`}
                  >
                    {/* Header Group Accordion (Sticky / Freeze saat scroll detail di bawahnya) */}
                    <div
                      onClick={() => toggleGroup(groupKey)}
                      className={`p-4 sm:p-5 flex items-start sm:items-center justify-between gap-4 cursor-pointer select-none transition-all ${
                        isExpanded 
                          ? `${stickyTopClass} z-20 backdrop-blur-md shadow-md rounded-t-3xl border-b border-slate-200/80 ` +
                            (isUnmapped 
                              ? 'bg-amber-50/95 ring-1 ring-amber-300' 
                              : 'bg-white/95 ring-1 ring-blue-100')
                          : (isUnmapped 
                              ? 'rounded-3xl bg-amber-50/80 hover:bg-amber-100/70' 
                              : 'rounded-3xl hover:bg-slate-50/70')
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border font-black text-xs ${
                          isUnmapped
                            ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                            : group.count > 0 
                              ? 'bg-blue-600 text-white border-blue-700 shadow-xs shadow-blue-200' 
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                        }`}>
                          {isUnmapped ? '⚠️' : groupIdx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                              isUnmapped 
                                ? 'bg-amber-200 text-amber-900 border-amber-300 font-extrabold' 
                                : 'bg-indigo-100 text-indigo-800 border-indigo-200'
                            }`}>
                              {isUnmapped ? 'TAMPUNGAN LEPAS / HAPUS' : `TAHUN ${group.ref_tahun_iku}`}
                            </span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                              isUnmapped
                                ? 'bg-amber-100 text-amber-900 border-amber-300 font-extrabold'
                                : group.count > 0 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}>
                              {group.count} Kegiatan Terpetakan
                            </span>
                            {(group.totalAnggaran || 0) > 0 && (
                              <>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full border bg-blue-50 text-blue-800 border-blue-200 font-mono" title={`Pagu Anggaran: Rp ${formatRupiahFull(group.totalAnggaran || 0)}`}>
                                  Pagu: Rp {formatRupiahShort(group.totalAnggaran || 0)}
                                </span>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200 font-mono" title={`Realisasi: Rp ${formatRupiahFull(group.totalRealisasi || 0)} (${group.persenRealisasi || 0}%)`}>
                                  Serapan: Rp {formatRupiahShort(group.totalRealisasi || 0)} ({group.persenRealisasi || 0}%)
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className={`text-xs sm:text-sm font-black mt-1 leading-snug break-words ${
                            isUnmapped ? 'text-amber-950 font-black' : 'text-slate-900'
                          }`}>
                            {isUnmapped ? '⚠️ Kegiatan Belum Ada IKU (Tampungan Hasil Lepas / Hapus)' : group.ref_iku}
                          </h3>

                          {/* REDAKSI URAIAN INDIKATOR TAHUN 2026 + FITUR UBAH URAIAN (POIN 2) */}
                          {groupUraian && (
                            <div 
                              onClick={(e) => e.stopPropagation()} 
                              className="mt-2.5 p-2.5 sm:p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100/90 text-slate-700 text-[11px] leading-relaxed cursor-default select-text"
                            >
                              <div className="flex items-start gap-2">
                                <div className="p-1 rounded-lg bg-indigo-100 text-indigo-700 shrink-0 mt-0.5">
                                  <Info size={13} className="stroke-[2.5]" />
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-extrabold text-indigo-950 text-[10px] uppercase tracking-wider block">
                                      Uraian Indikator (Ref 2026):
                                    </span>

                                    {/* Tombol Ubah Uraian (Poin 2) */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingUraianKey(editingUraianKey === groupKey ? null : groupKey);
                                        setEditUraianText(group.uraian || IKU_URAIAN_2026[group.ref_iku] || '');
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] text-indigo-700 hover:text-indigo-950 font-bold bg-white/90 hover:bg-white px-2 py-0.5 rounded-md border border-indigo-200 transition-all cursor-pointer shadow-2xs"
                                      title="Klik untuk mengubah atau menyesuaikan teks uraian indikator ini"
                                    >
                                      <Edit3 size={11} />
                                      <span>{editingUraianKey === groupKey ? 'Tutup Edit' : 'Ubah Uraian'}</span>
                                    </button>
                                  </div>

                                  {/* Mode Edit Uraian */}
                                  {editingUraianKey === groupKey ? (
                                    <div className="mt-2 space-y-2 pt-1 border-t border-indigo-200/60">
                                      <textarea
                                        value={editUraianText}
                                        onChange={(e) => setEditUraianText(e.target.value)}
                                        rows={3}
                                        className="w-full text-xs p-2.5 rounded-xl border border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-normal leading-relaxed text-slate-800"
                                        placeholder="Ketik uraian indikator baru di sini..."
                                      />
                                      <div className="flex items-center justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingUraianKey(null)}
                                          className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-700 font-bold rounded-lg hover:bg-slate-200 transition-colors"
                                        >
                                          Batal
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isSavingUraian}
                                          onClick={() => handleSaveUraian(group.ref_iku, group.ref_tahun_iku)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50"
                                        >
                                          {isSavingUraian && <Loader2 size={12} className="animate-spin" />}
                                          <span>Simpan Perubahan</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="whitespace-pre-line text-slate-600 font-normal leading-relaxed">
                                      {groupUraian.startsWith('-') ? (
                                        <span className="italic text-slate-400">Belum ada penjelasan teknis tambahan ({groupUraian}).</span>
                                      ) : (
                                        groupUraian
                                      )}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-transform ${
                          isExpanded 
                            ? (isUnmapped ? 'bg-amber-600 text-white rotate-180' : 'bg-blue-600 text-white rotate-180') 
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}>
                          <ChevronDown size={16} />
                        </div>
                      </div>
                    </div>

                    {/* BODY TABEL DENGAN POIN 1, 3, 5, 6 */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-white p-4 sm:p-5 space-y-3 rounded-b-3xl">
                        {group.count === 0 ? (
                          <div className="py-8 text-center text-slate-400 text-xs">
                            Belum ada rincian kegiatan yang terpetakan ke referensi IKU ini.
                          </div>
                        ) : (
                          <>
                            {/* Inner Pagination Header (Teks redundan 'Gembok Hal Ini' dihapus sesuai Poin 5) */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-medium text-slate-500 px-1 pb-1">
                              <div className="flex items-center gap-3">
                                <span>
                                  Menampilkan {(currentInnerPage - 1) * innerPageSize + 1} - {Math.min(currentInnerPage * innerPageSize, group.items.length)} dari {group.items.length} kegiatan
                                </span>
                              </div>

                              {totalInnerPages > 1 && (
                                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                                  <button
                                    type="button"
                                    disabled={currentInnerPage <= 1}
                                    onClick={() => setInnerPages(p => ({ ...p, [groupKey]: Math.max(1, (p[groupKey] || 1) - 1) }))}
                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-30 rounded-lg text-xs font-bold"
                                  >
                                    ‹ Prev
                                  </button>
                                  <span className="font-bold text-slate-800 text-[11px]">
                                    Hal {currentInnerPage} / {totalInnerPages}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={currentInnerPage >= totalInnerPages}
                                    onClick={() => setInnerPages(p => ({ ...p, [groupKey]: (p[groupKey] || 1) + 1 }))}
                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-30 rounded-lg text-xs font-bold"
                                  >
                                    Next ›
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Sub-header jika ada item dicentang di grup ini */}
                            {(() => {
                              const selectedInThisGroup = group.items.filter(it => !!selectedItemIds[it.id]).length;
                              if (selectedInThisGroup === 0) return null;
                              return (
                                <div className="flex flex-wrap items-center justify-between gap-2 p-2 px-3 bg-blue-50 border border-blue-200 rounded-xl text-xs font-bold text-blue-900 animate-in fade-in">
                                  <div className="flex items-center gap-2">
                                    <CheckSquare size={14} className="text-blue-600" />
                                    <span>{selectedInThisGroup} kegiatan dicentang di grup ini</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {group.ref_iku !== 'Belum Ada IKU' && (
                                      <button
                                        type="button"
                                        disabled={isBulkProcessing}
                                        onClick={() => handleBulkRemoveIku(group.ref_iku)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-lg text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50 transition-all"
                                        title="Lepas semua kegiatan yang dicentang di grup ini ke 'Belum Ada IKU'"
                                      >
                                        <Trash2 size={12} />
                                        <span>Lepas IKU Terpilih ({selectedInThisGroup})</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => toggleSelectAllInItems(group.items, false)}
                                      className="text-[11px] text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                                    >
                                      Batal Centang
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}

                            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-2xs">
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[11px] uppercase tracking-wider">
                                    {/* Kolom Checkbox, Kunci & No */}
                                    <th className="py-3 px-2 text-center w-24 select-none">
                                      <div className="flex items-center justify-center gap-1.5">
                                        {/* Checkbox Select All di Halaman Grup Ini */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const allSelected = paginatedItems.length > 0 && paginatedItems.every(it => !!selectedItemIds[it.id]);
                                            toggleSelectAllInItems(paginatedItems, !allSelected);
                                          }}
                                          className={`p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                                            paginatedItems.length > 0 && paginatedItems.every(it => !!selectedItemIds[it.id])
                                              ? 'bg-blue-600 text-white border-blue-700 shadow-2xs hover:bg-blue-700'
                                              : 'bg-white text-slate-400 border-slate-300 hover:text-blue-600 hover:border-blue-400'
                                          }`}
                                          title={
                                            paginatedItems.length > 0 && paginatedItems.every(it => !!selectedItemIds[it.id])
                                              ? "Batal pilih semua di halaman ini"
                                              : "Pilih semua di halaman ini (untuk lepas / pindah massal)"
                                          }
                                        >
                                          {paginatedItems.length > 0 && paginatedItems.every(it => !!selectedItemIds[it.id]) ? (
                                            <CheckSquare size={14} className="stroke-[2.5]" />
                                          ) : (
                                            <Square size={14} className="stroke-[2]" />
                                          )}
                                        </button>

                                        {/* Tombol Kunci Semua */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const allLocked = paginatedItems.length > 0 && paginatedItems.every(it => !!lockedItemIds[it.id]);
                                            batchLockItems(paginatedItems, !allLocked);
                                          }}
                                          className={`p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                                            paginatedItems.length > 0 && paginatedItems.every(it => !!lockedItemIds[it.id])
                                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs hover:bg-emerald-700'
                                              : 'bg-white text-slate-400 border-slate-300 hover:text-emerald-600 hover:border-emerald-400'
                                          }`}
                                          title={
                                            paginatedItems.length > 0 && paginatedItems.every(it => !!lockedItemIds[it.id])
                                              ? "Buka kunci semua kegiatan di halaman ini"
                                              : "Kunci semua kegiatan di halaman ini (IKU Sudah Dipetakan & Terkunci)"
                                          }
                                        >
                                          {paginatedItems.length > 0 && paginatedItems.every(it => !!lockedItemIds[it.id]) ? (
                                            <Lock size={14} className="stroke-[2.5]" />
                                          ) : (
                                            <Unlock size={14} className="stroke-[2]" />
                                          )}
                                        </button>
                                      </div>
                                      <div className="flex items-center justify-center gap-1 text-[8px] font-black tracking-tighter text-slate-500 uppercase mt-0.5">
                                        <span>PILIH</span>
                                        <span>•</span>
                                        <span>KUNCI</span>
                                      </div>
                                    </th>

                                    {/* Kolom Terstruktur: Tombol Hirarki (Icon V) + Judul + Tombol Kunci Halaman Ini di Samping Judul (Poin 5) */}
                                    <th className="py-3 px-4">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                          {/* Tombol Buka/Tutup Semua Hirarki di Kiri Judul */}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const allOpen = paginatedItems.length > 0 && paginatedItems.every(it => !!expandedHierarchyIds[it.id]);
                                              toggleAllHierarchyInGroup(paginatedItems, !allOpen);
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 active:scale-95 text-indigo-700 border border-indigo-200 hover:border-indigo-400 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                            title={
                                              paginatedItems.length > 0 && paginatedItems.every(it => !!expandedHierarchyIds[it.id])
                                                ? "Tutup Seluruh Hirarki Halaman Ini"
                                                : "Buka Seluruh Hirarki Halaman Ini (Tujuan, Sasaran, Program)"
                                            }
                                          >
                                            {paginatedItems.length > 0 && paginatedItems.every(it => !!expandedHierarchyIds[it.id]) ? (
                                              <ChevronUp size={14} className="text-indigo-600 stroke-[3]" />
                                            ) : (
                                              <ChevronDown size={14} className="text-indigo-600 stroke-[3]" />
                                            )}
                                            <span className="font-extrabold text-[11px]">
                                              {paginatedItems.length > 0 && paginatedItems.every(it => !!expandedHierarchyIds[it.id])
                                                ? "Tutup Semua"
                                                : "Buka Semua Hirarki"}
                                            </span>
                                          </button>

                                          <span className="font-black text-slate-800">
                                            Rincian Kegiatan RKAT &amp; Aksi Pemetaan IKU
                                          </span>
                                        </div>

                                        <span className="text-[10px] font-bold text-slate-400 font-sans normal-case hidden sm:inline">
                                          (Baris 1: Kegiatan RKAT • Baris 2: Hirarki &amp; Pindah IKU • Baris 3–5: Hirarki Indikator)
                                        </span>
                                      </div>
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-medium">
                                  {paginatedItems.map((it, itemIdx) => {
                                    const isUpdatingThis = isUpdatingId === it.id;
                                    const isLocked = !!lockedItemIds[it.id];
                                    const isSelected = !!selectedItemIds[it.id];
                                    const isHierarchyOpen = !!expandedHierarchyIds[it.id];
                                    const itemNo = (currentInnerPage - 1) * innerPageSize + itemIdx + 1;

                                    return (
                                      <tr 
                                        key={`${it.id}_${itemIdx}`} 
                                        className={`transition-colors ${
                                          isSelected
                                            ? 'bg-blue-50/90 hover:bg-blue-100/80 border-l-4 border-l-blue-600 ring-1 ring-blue-300/60'
                                            : isLocked 
                                              ? 'bg-emerald-50/90 hover:bg-emerald-100/70 border-l-4 border-l-emerald-600' 
                                              : 'hover:bg-blue-50/30'
                                        }`}
                                      >
                                        {/* Kolom Checkbox, Kunci & No */}
                                        <td className="py-3.5 px-2 text-center align-top w-24">
                                          <div className="flex flex-col items-center justify-center gap-1.5">
                                            <div className="flex items-center justify-center gap-1.5">
                                              {/* Checkbox per baris */}
                                              <button
                                                type="button"
                                                onClick={() => toggleSelectItem(it.id)}
                                                className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer border active:scale-90 ${
                                                  isSelected
                                                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs ring-2 ring-blue-300/60'
                                                    : 'bg-white hover:bg-slate-100 text-slate-300 border-slate-300 hover:text-blue-600 hover:border-blue-400 shadow-2xs'
                                                }`}
                                                title={isSelected ? "Batalkan pilihan" : "Centang kegiatan ini untuk lepas / pindah massal"}
                                              >
                                                {isSelected ? (
                                                  <CheckSquare size={15} className="stroke-[2.5]" />
                                                ) : (
                                                  <Square size={14} className="stroke-[2]" />
                                                )}
                                              </button>

                                              {/* Tombol Kunci */}
                                              <button
                                                type="button"
                                                onClick={() => toggleLockItem(it.id)}
                                                className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer border active:scale-90 ${
                                                  isLocked
                                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs hover:bg-emerald-700 ring-2 ring-emerald-300/60'
                                                    : 'bg-white hover:bg-slate-100 text-slate-400 border-slate-300 hover:text-emerald-600 hover:border-emerald-400 shadow-2xs'
                                                }`}
                                                title={isLocked ? "IKU Sudah Dipetakan & Terkunci. Klik untuk buka kunci" : "Klik untuk kunci (IKU Sudah Dipetakan & Terkunci)"}
                                              >
                                                {isLocked ? (
                                                  <Lock size={15} className="stroke-[2.5]" />
                                                ) : (
                                                  <Unlock size={14} className="stroke-[2]" />
                                                )}
                                              </button>
                                            </div>

                                            <span className="block text-[10px] font-mono font-bold text-slate-400">
                                              #{itemNo}
                                            </span>

                                            {isSelected && (
                                              <span className="inline-block text-[8px] font-black text-blue-800 uppercase tracking-tighter bg-blue-100 border border-blue-300 rounded px-1 py-0.5 leading-none">
                                                DIPILIH
                                              </span>
                                            )}
                                            {isLocked && !isSelected && (
                                              <span className="inline-block text-[8px] font-black text-emerald-800 uppercase tracking-tighter bg-emerald-100 border border-emerald-300 rounded px-1 py-0.5 leading-none">
                                                KUNCI
                                              </span>
                                            )}
                                          </div>
                                        </td>

                                        {/* Kolom Isi Terstruktur (Baris 1 - Baris 5) */}
                                        <td className="py-3.5 px-4 align-top space-y-2.5">
                                          
                                          {/* BARIS 1. Kegiatan (RKAT) */}
                                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                            <div className="space-y-1 flex-1">
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono">
                                                  KODE: {it.kegiatan_kode || '-'}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-500">
                                                  Kegiatan RKAT
                                                </span>
                                                {(it.anggaran !== undefined && it.anggaran > 0) ? (
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-mono" title={`Pagu: Rp ${formatRupiahFull(it.anggaran)}`}>
                                                      Pagu: Rp {formatRupiahShort(it.anggaran)}
                                                    </span>
                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono" title={`Realisasi: Rp ${formatRupiahFull(it.realisasi || 0)}`}>
                                                      Serapan: Rp {formatRupiahShort(it.realisasi || 0)}
                                                      {it.anggaran > 0 && (
                                                        <span className="ml-1 text-emerald-950 font-extrabold">
                                                          ({((Number(it.realisasi || 0) / Number(it.anggaran)) * 100).toFixed(1)}%)
                                                        </span>
                                                      )}
                                                    </span>
                                                  </div>
                                                ) : (
                                                  <span className="text-[10px] font-medium text-slate-400 italic">
                                                    (Pagu: Rp 0)
                                                  </span>
                                                )}
                                              </div>
                                              <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                                                {it.kegiatan_nama || '-'}
                                              </h4>
                                            </div>
                                          </div>

                                          {/* BARIS 2. Aksi: Tombol Hirarki (Icon V) di Kiri Tombol Pindah IKU & Lepas IKU */}
                                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                            
                                            {/* Sisi Kiri: Tombol Hirarki (Icon V) + Pindah IKU + Lepas */}
                                            <div className="flex flex-wrap items-center gap-2 relative">
                                              
                                              {/* Tombol Lihat Hirarki berupa Icon V di sebelah kiri tombol Pindah ke IKU Lain */}
                                              <button
                                                type="button"
                                                onClick={() => toggleItemHierarchy(it.id)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border active:scale-95 ${
                                                  isHierarchyOpen
                                                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-200'
                                                    : 'bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 border-indigo-200 hover:border-indigo-300 shadow-2xs'
                                                }`}
                                                title={isHierarchyOpen ? "Tutup Hirarki (Tujuan, Sasaran, Program)" : "Lihat Hirarki (Tujuan, Sasaran, Program)"}
                                              >
                                                {isHierarchyOpen ? (
                                                  <ChevronUp size={14} className="stroke-[2.5]" />
                                                ) : (
                                                  <ChevronDown size={14} className="stroke-[2.5]" />
                                                )}
                                                <span className="font-extrabold">{isHierarchyOpen ? 'Tutup Hirarki' : 'Lihat Hirarki'}</span>
                                              </button>

                                              {/* Searchable Autocomplete Combobox Popover Pindah IKU */}
                                              <div className="relative">
                                                <button
                                                  type="button"
                                                  disabled={isUpdatingThis}
                                                  onClick={() => {
                                                    if (activeMoveItemId === it.id) {
                                                      setActiveMoveItemId(null);
                                                    } else {
                                                      setActiveMoveItemId(it.id);
                                                      setMoveSearchText('');
                                                    }
                                                  }}
                                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 transition-all cursor-pointer shadow-2xs hover:border-blue-400 active:scale-95"
                                                  title="Pindah kegiatan ini ke referensi IKU lain"
                                                >
                                                  <ArrowRightLeft size={12} className="text-blue-600" />
                                                  <span>Pindah ke IKU Lain...</span>
                                                  <ChevronDown size={13} className="text-slate-400" />
                                                </button>

                                                {/* Popover Autocomplete */}
                                                {activeMoveItemId === it.id && (
                                                  <div 
                                                    ref={movePopoverRef}
                                                    className="absolute left-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2.5 w-72 sm:w-80 space-y-2 animate-in fade-in zoom-in-95"
                                                  >
                                                    <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                                                      <span className="text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                                                        <Target size={11} /> Pilih IKU Tujuan:
                                                      </span>
                                                      <button
                                                        type="button"
                                                        onClick={() => setActiveMoveItemId(null)}
                                                        className="p-0.5 text-slate-400 hover:text-slate-600"
                                                      >
                                                        <X size={13} />
                                                      </button>
                                                    </div>

                                                    {/* Search input in popover */}
                                                    <div className="relative">
                                                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                      <input
                                                        type="text"
                                                        autoFocus
                                                        value={moveSearchText}
                                                        onChange={e => setMoveSearchText(e.target.value)}
                                                        placeholder="Ketik cari IKU..."
                                                        className="w-full pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                                                      />
                                                    </div>

                                                    {/* Opsi Lepas ke Belum Ada IKU */}
                                                    <div
                                                      onClick={() => handleMoveIku(it.id, 'Belum Ada IKU')}
                                                      className="p-2 rounded-lg cursor-pointer text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 transition-colors border border-amber-200"
                                                    >
                                                      <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                                                      <span>⚠️ Lepas ke 'Belum Ada IKU'</span>
                                                    </div>

                                                    {/* List Master Options (Sort by Abjad) */}
                                                    <div className="overflow-y-auto divide-y divide-slate-100 max-h-56 pr-0.5 space-y-0.5 custom-scrollbar">
                                                      {filteredMoveMasters.map(m => (
                                                        <div
                                                          key={`pop_${it.id}_${m.id}`}
                                                          onClick={() => handleMoveIku(it.id, m.nama_ref_iku)}
                                                          className={`p-2 rounded-lg cursor-pointer text-[11px] transition-colors leading-snug break-words whitespace-normal font-semibold ${
                                                            it.ref_iku === m.nama_ref_iku 
                                                              ? 'bg-blue-50 text-blue-900 font-black border border-blue-200' 
                                                              : 'hover:bg-slate-50 text-slate-800'
                                                          }`}
                                                        >
                                                          {m.nama_ref_iku}
                                                        </div>
                                                      ))}

                                                      {filteredMoveMasters.length === 0 && (
                                                        <div className="p-3 text-center text-xs text-slate-400">
                                                          Tidak ada IKU yang cocok dengan "{moveSearchText}"
                                                        </div>
                                                      )}
                                                    </div>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Tombol Hapus (Lepas IKU) */}
                                              {it.ref_iku !== 'Belum Ada IKU' ? (
                                                <button
                                                  type="button"
                                                  disabled={isUpdatingThis}
                                                  onClick={() => handleRemoveIku(it)}
                                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                                                  title="Hapus pemetaan IKU: kegiatan akan ditampung ke tabel belum ada IKU"
                                                >
                                                  {isUpdatingThis ? (
                                                    <RefreshCw size={12} className="animate-spin" />
                                                  ) : (
                                                    <Trash2 size={12} />
                                                  )}
                                                  <span>Lepas IKU</span>
                                                </button>
                                              ) : (
                                                <span className="text-[10px] text-amber-800 font-black bg-amber-100/90 px-2 py-1 rounded-xl border border-amber-300">
                                                  ⚠️ Belum Ada IKU
                                                </span>
                                              )}

                                              {/* Tombol Edit Kegiatan (Khusus Pengguna Login) */}
                                              {canManageActivities && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleOpenEditModal(it)}
                                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 hover:border-amber-300 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                                  title="Edit data referensi kegiatan ini (Nama Kegiatan, Kode, Program, Sasaran, dsb)"
                                                >
                                                  <FileEdit size={12} className="text-amber-700" />
                                                  <span>Edit</span>
                                                </button>
                                              )}
                                            </div>

                                            {/* Sisi Kanan: Status Kunci / IKU Sudah Dipetakan & Terkunci */}
                                            {isLocked ? (
                                              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-3 py-1 rounded-xl shadow-2xs">
                                                <Lock size={12} className="text-emerald-700" />
                                                <span>IKU Sudah Dipetakan &amp; Terkunci</span>
                                              </div>
                                            ) : (
                                              <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
                                                Belum dikunci
                                              </span>
                                            )}
                                          </div>

                                          {/* BARIS 3, 4, 5. Hirarki Tujuan, Sasaran, dan Program (Collapsible - Default Tertutup) */}
                                          {isHierarchyOpen && (
                                            <div className="mt-2.5 pt-3 pb-2 px-3.5 sm:px-4 bg-slate-50/90 border border-slate-200/90 rounded-2xl space-y-3 animate-in fade-in duration-150">
                                              
                                              {/* Baris 3: Tujuan & Indikator Tujuan */}
                                              <div className="space-y-1">
                                                <div className="flex items-start gap-2">
                                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-200 shrink-0">
                                                    TUJUAN {it.tujuan_kode || '-'}
                                                  </span>
                                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                                    {it.tujuan_nama || '-'}
                                                  </p>
                                                </div>
                                                {it.indikator_tujuan_nama && (
                                                  <div className="ml-4 pl-3 border-l-2 border-blue-400 text-xs text-slate-700 flex items-start gap-2 bg-blue-50/40 p-2 rounded-r-xl">
                                                    <span className="font-extrabold text-blue-950 shrink-0">
                                                      Indikator ({it.indikator_tujuan_kode || '-'}):
                                                    </span>
                                                    <span className="font-medium text-slate-700 leading-snug">
                                                      {it.indikator_tujuan_nama}
                                                    </span>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Baris 4: Sasaran & Indikator Sasaran */}
                                              <div className="space-y-1">
                                                <div className="flex items-start gap-2">
                                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 shrink-0">
                                                    SASARAN {it.sasaran_kode || '-'}
                                                  </span>
                                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                                    {it.sasaran_nama || '-'}
                                                  </p>
                                                </div>
                                                {it.indikator_sasaran_nama && (
                                                  <div className="ml-4 pl-3 border-l-2 border-indigo-400 text-xs text-slate-700 flex items-start gap-2 bg-indigo-50/40 p-2 rounded-r-xl">
                                                    <span className="font-extrabold text-indigo-950 shrink-0">
                                                      Indikator ({it.indikator_sasaran_kode || '-'}):
                                                    </span>
                                                    <span className="font-medium text-slate-700 leading-snug">
                                                      {it.indikator_sasaran_nama}
                                                    </span>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Baris 5: Program & Indikator Program */}
                                              <div className="space-y-1">
                                                <div className="flex items-start gap-2">
                                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200 shrink-0">
                                                    PROGRAM {it.program_kode || '-'}
                                                  </span>
                                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                                    {it.program_nama || '-'}
                                                  </p>
                                                </div>
                                                {it.indikator_program_nama && (
                                                  <div className="ml-4 pl-3 border-l-2 border-purple-400 text-xs text-slate-700 flex items-start gap-2 bg-purple-50/40 p-2 rounded-r-xl">
                                                    <span className="font-extrabold text-purple-950 shrink-0">
                                                      Indikator ({it.indikator_program_kode || '-'}):
                                                    </span>
                                                    <span className="font-medium text-slate-700 leading-snug">
                                                      {it.indikator_program_nama}
                                                    </span>
                                                  </div>
                                                )}
                                              </div>

                                            </div>
                                          )}

                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Inner Pagination Footer */}
                            {totalInnerPages > 1 && (
                              <div className="flex items-center justify-end gap-1.5 pt-1">
                                <button
                                  type="button"
                                  disabled={currentInnerPage <= 1}
                                  onClick={() => setInnerPages(p => ({ ...p, [groupKey]: Math.max(1, (p[groupKey] || 1) - 1) }))}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-30 rounded-lg text-xs font-bold"
                                >
                                  ‹ Prev
                                </button>
                                <span className="font-bold text-slate-700 text-xs px-2">
                                  Halaman {currentInnerPage} dari {totalInnerPages}
                                </span>
                                <button
                                  type="button"
                                  disabled={currentInnerPage >= totalInnerPages}
                                  onClick={() => setInnerPages(p => ({ ...p, [groupKey]: (p[groupKey] || 1) + 1 }))}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-30 rounded-lg text-xs font-bold"
                                >
                                  Next ›
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

          </div>
        )}

        {/* CONTENT VIEW: TABEL REKAPITULASI EKSEKUTIF PAGU & SERAPAN PER IKU */}
        {!loading && viewMode === 'rekap' && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden space-y-4 p-5 sm:p-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                    <Coins size={18} className="text-blue-600" />
                    <span>Tabel Rekapitulasi Alokasi Pagu &amp; Realisasi Serapan per Referensi IKU</span>
                  </h3>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                    Tahun {selectedTahun === 'all' ? '2026' : selectedTahun}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Matriks agregat seluruh indikator IKU, jumlah kegiatan RKAT, total pagu, realisasi serapan, dan persentase capaian.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportExcelAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <Download size={13} />
                  <span>Unduh Rekap Excel</span>
                </button>
              </div>
            </div>

            {/* TABEL REKAP */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-black text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-4">Referensi Indikator Kinerja Utama (IKU)</th>
                    <th className="py-3 px-3 text-center w-20">Tahun</th>
                    <th className="py-3 px-3 text-center w-24">Kegiatan</th>
                    <th className="py-3 px-4 text-right w-44">Pagu Anggaran (Rp)</th>
                    <th className="py-3 px-4 text-right w-44">Realisasi Serapan (Rp)</th>
                    <th className="py-3 px-4 text-center w-40">% Serapan</th>
                    <th className="py-3 px-3 text-center w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {groups.map((g, idx) => {
                    const isUnmapped = g.ref_iku === 'Belum Ada IKU';
                    const isEven = idx % 2 === 1;
                    const groupKey = `${g.ref_tahun_iku}_${g.ref_iku}`;

                    return (
                      <tr 
                        key={`rekap_${groupKey}`}
                        className={`transition-colors hover:bg-blue-50/50 ${
                          isUnmapped ? 'bg-amber-50/40 hover:bg-amber-100/40' : isEven ? 'bg-slate-50/40' : 'bg-white'
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-bold text-slate-400 font-mono">
                          {isUnmapped ? '⚠️' : idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <span className={`font-black text-xs leading-snug block ${
                              isUnmapped ? 'text-amber-950 font-black' : 'text-slate-900'
                            }`}>
                              {g.ref_iku}
                            </span>
                            {g.uraian && (
                              <p className="text-[10px] text-slate-500 line-clamp-1 italic">
                                {g.uraian}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-600">
                          {g.ref_tahun_iku}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200">
                            {g.count}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900" title={`Rp ${formatRupiahFull(g.totalAnggaran || 0)}`}>
                          {(g.totalAnggaran || 0) > 0 ? (
                            `Rp ${formatRupiahFull(g.totalAnggaran || 0)}`
                          ) : (
                            <span className="text-slate-400 font-normal italic">Rp 0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700" title={`Rp ${formatRupiahFull(g.totalRealisasi || 0)}`}>
                          {(g.totalRealisasi || 0) > 0 ? (
                            `Rp ${formatRupiahFull(g.totalRealisasi || 0)}`
                          ) : (
                            <span className="text-slate-400 font-normal italic">Rp 0</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex items-center justify-between w-full text-[10px] font-bold">
                              <span className={`px-1.5 py-0.2 rounded font-black ${
                                (g.persenRealisasi || 0) >= 75 
                                  ? 'bg-emerald-100 text-emerald-800' 
                                  : (g.persenRealisasi || 0) >= 50 
                                    ? 'bg-amber-100 text-amber-800' 
                                    : (g.persenRealisasi || 0) > 0 
                                      ? 'bg-rose-100 text-rose-800' 
                                      : 'bg-slate-100 text-slate-500'
                              }`}>
                                {(g.persenRealisasi || 0).toFixed(1)}%
                              </span>
                              <span className="text-slate-400 font-sans text-[9px]">
                                {(g.persenRealisasi || 0) >= 75 ? 'Optimal' : (g.persenRealisasi || 0) >= 50 ? 'Sedang' : (g.persenRealisasi || 0) > 0 ? 'Rendah' : '-'}
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all duration-300 ${
                                  (g.persenRealisasi || 0) >= 75 
                                    ? 'bg-emerald-500' 
                                    : (g.persenRealisasi || 0) >= 50 
                                      ? 'bg-amber-500' 
                                      : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, g.persenRealisasi || 0))}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode('grouped');
                              setExpandedGroups({ [groupKey]: true });
                              setTimeout(() => {
                                const el = document.getElementById(isUnmapped ? 'group-unmapped-section' : groupKey);
                                if (el) el.scrollIntoView({ behavior: 'smooth' });
                              }, 100);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[10px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                            title="Buka daftar rincian kegiatan untuk IKU ini"
                          >
                            <span>Rincian</span>
                            <ChevronDown size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-black text-xs border-t-2 border-slate-700">
                    <td colSpan={3} className="py-3.5 px-4 text-center tracking-wider">
                      TOTAL REKAPITULASI
                    </td>
                    <td className="py-3.5 px-3 text-center font-mono text-blue-300">
                      {totalMatched}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-blue-200">
                      Rp {formatRupiahFull(summary.totalAnggaran)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-emerald-300">
                      Rp {formatRupiahFull(summary.totalRealisasi)}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-amber-300">
                      {summary.persenRealisasi.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-3 text-center text-[10px] font-bold text-slate-400">
                      -
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* CONTENT VIEW: TABEL DISTRIBUSI PER UNIT KERJA */}
        {!loading && viewMode === 'unit' && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden space-y-4 p-5 sm:p-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                    <Building2 size={18} className="text-teal-600" />
                    <span>Distribusi Alokasi Pagu &amp; Serapan per Unit Kerja</span>
                  </h3>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                    {unitSummaryData ? Object.keys(unitSummaryData).length : 0} Unit Kerja
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Pilih unit kerja untuk melihat detail proporsi kontribusi indikator IKU, nominal alokasi, dan serapan belanja.
                </p>
              </div>

              {/* Dropdown Filter Unit */}
              <div className="relative w-full sm:w-80" ref={unitDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsUnitDropdownOpen(!isUnitDropdownOpen)}
                  className="w-full text-left pl-3 pr-8 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 flex items-center justify-between shadow-2xs"
                >
                  <span className="truncate">
                    {selectedUnit === 'ALL' ? '🏢 Semua Unit Kerja (83 Unit)' : selectedUnit}
                  </span>
                  <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform ${isUnitDropdownOpen ? 'rotate-180 text-teal-600' : ''}`} />
                </button>

                {isUnitDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 z-50 w-full sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2.5 space-y-2 max-h-80 flex flex-col animate-in fade-in zoom-in-95">
                    <div className="relative shrink-0">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={unitSearchKeyword}
                        onChange={e => setUnitSearchKeyword(e.target.value)}
                        placeholder="Cari nama unit..."
                        className="w-full pl-7 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="overflow-y-auto divide-y divide-slate-100 flex-1 pr-1 max-h-60">
                      <div
                        onClick={() => {
                          setSelectedUnit('ALL');
                          setIsUnitDropdownOpen(false);
                        }}
                        className={`p-2 rounded-lg cursor-pointer text-xs font-bold ${selectedUnit === 'ALL' ? 'bg-teal-50 text-teal-900 font-black' : 'hover:bg-slate-50 text-slate-700'}`}
                      >
                        🏢 Semua Unit Kerja
                      </div>
                      {unitSummaryData && Object.keys(unitSummaryData)
                        .filter(u => u.toLowerCase().includes(unitSearchKeyword.toLowerCase()))
                        .map(unitName => (
                          <div
                            key={unitName}
                            onClick={() => {
                              setSelectedUnit(unitName);
                              setIsUnitDropdownOpen(false);
                            }}
                            className={`p-2 rounded-lg cursor-pointer text-xs transition-colors ${selectedUnit === unitName ? 'bg-teal-50 text-teal-900 font-black' : 'hover:bg-slate-50 text-slate-700'}`}
                          >
                            <span className="leading-snug block">{unitName}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* TABEL UNIT */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-black text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-4">Nama Unit Kerja</th>
                    <th className="py-3 px-4 text-right w-44">Pagu Anggaran (Rp)</th>
                    <th className="py-3 px-4 text-right w-44">Realisasi Serapan (Rp)</th>
                    <th className="py-3 px-4 text-center w-36">% Serapan</th>
                    <th className="py-3 px-3 text-center w-24">Transaksi</th>
                    <th className="py-3 px-4">Rincian Kontribusi IKU Terbesar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {unitSummaryData && Object.entries(unitSummaryData)
                    .filter(([unitName]) => selectedUnit === 'ALL' || unitName === selectedUnit)
                    .sort((a, b) => b[1].totalAng - a[1].totalAng)
                    .map(([unitName, uData], idx) => {
                      const uPct = uData.totalAng > 0 ? (uData.totalReal / uData.totalAng) * 100 : 0;
                      const isEven = idx % 2 === 1;
                      const ikuList = Object.entries(uData.ikuMap || {}).sort((a, b) => b[1].ang - a[1].ang);

                      return (
                        <tr 
                          key={`unit_${unitName}`}
                          className={`transition-colors hover:bg-teal-50/40 ${isEven ? 'bg-slate-50/40' : 'bg-white'}`}
                        >
                          <td className="py-3 px-3 text-center font-bold text-slate-400 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900 leading-snug">
                            {unitName}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                            Rp {formatRupiahFull(uData.totalAng)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                            Rp {formatRupiahFull(uData.totalReal)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black font-mono border ${
                              uPct >= 75 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : uPct >= 50 
                                  ? 'bg-amber-50 text-amber-700 border-amber-200' 
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                              {uPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-600">
                            {uData.totalTrx}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1 max-w-xl">
                              {ikuList.slice(0, 3).map(([ikName, ikVal], ikIdx) => (
                                <span 
                                  key={`ik_badge_${ikIdx}`}
                                  className="text-[10px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200"
                                  title={`${ikName}: Rp ${formatRupiahFull(ikVal.ang)}`}
                                >
                                  {ikName.length > 25 ? ikName.slice(0, 25) + '...' : ikName}: <strong className="font-mono text-slate-900">Rp {formatRupiahShort(ikVal.ang)}</strong>
                                </span>
                              ))}
                              {ikuList.length > 3 && (
                                <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded-md">
                                  +{ikuList.length - 3} IKU lainnya
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONTENT VIEW: TABLE FLAT (TABULAR) */}
        {!loading && viewMode === 'table' && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden space-y-4 p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Daftar Seluruh Pemetaan Kegiatan ({allFlattenedItems.length} Baris)
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Tampilan tabel terstruktur per kegiatan RKAT, aksi pemetaan, dan hirarki indikator (Sort by Abjad).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Global Toggle Hirarki Flat Table */}
                <div className="flex items-center gap-1.5 text-xs font-bold bg-slate-50 p-1 px-2.5 rounded-xl border border-slate-200">
                  <span className="text-slate-500">Hirarki:</span>
                  <button
                    type="button"
                    onClick={() => toggleAllHierarchyInGroup(paginatedTableItems, true)}
                    className="text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-0.5"
                    title="Buka seluruh rincian hirarki pada halaman ini"
                  >
                    <ChevronDown size={13} />
                    <span>Buka Semua</span>
                  </button>
                  <span>/</span>
                  <button
                    type="button"
                    onClick={() => toggleAllHierarchyInGroup(paginatedTableItems, false)}
                    className="text-slate-500 hover:text-slate-700 hover:underline flex items-center gap-0.5"
                    title="Tutup seluruh rincian hirarki pada halaman ini"
                  >
                    <ChevronUp size={13} />
                    <span>Tutup Semua</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <span>Per Halaman:</span>
                  <select
                    value={flatTableSize}
                    onChange={e => {
                      setFlatTableSize(Number(e.target.value));
                      setFlatTablePage(1);
                    }}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[11px] uppercase tracking-wider">
                    {/* Kolom Checkbox, Kunci & No */}
                    <th className="py-3 px-2 text-center w-24 select-none">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Checkbox Select All di Halaman Tabel Flat */}
                        <button
                          type="button"
                          onClick={() => {
                            const allSelected = paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!selectedItemIds[it.id]);
                            toggleSelectAllInItems(paginatedTableItems, !allSelected);
                          }}
                          className={`p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                            paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!selectedItemIds[it.id])
                              ? 'bg-blue-600 text-white border-blue-700 shadow-2xs hover:bg-blue-700'
                              : 'bg-white text-slate-400 border-slate-300 hover:text-blue-600 hover:border-blue-400'
                          }`}
                          title={
                            paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!selectedItemIds[it.id])
                              ? "Batal pilih semua di halaman ini"
                              : "Pilih semua di halaman ini (untuk lepas / pindah massal)"
                          }
                        >
                          {paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!selectedItemIds[it.id]) ? (
                            <CheckSquare size={14} className="stroke-[2.5]" />
                          ) : (
                            <Square size={14} className="stroke-[2]" />
                          )}
                        </button>

                        {/* Tombol Kunci Semua */}
                        <button
                          type="button"
                          onClick={() => {
                            const allLocked = paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!lockedItemIds[it.id]);
                            batchLockItems(paginatedTableItems, !allLocked);
                          }}
                          className={`p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                            paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!lockedItemIds[it.id])
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs hover:bg-emerald-700'
                              : 'bg-white text-slate-400 border-slate-300 hover:text-emerald-600 hover:border-emerald-400'
                          }`}
                          title={
                            paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!lockedItemIds[it.id])
                              ? "Buka kunci semua kegiatan di halaman ini"
                              : "Kunci semua kegiatan di halaman ini (IKU Sudah Dipetakan & Terkunci)"
                          }
                        >
                          {paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!lockedItemIds[it.id]) ? (
                            <Lock size={14} className="stroke-[2.5]" />
                          ) : (
                            <Unlock size={14} className="stroke-[2]" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-center gap-1 text-[8px] font-black tracking-tighter text-slate-500 uppercase mt-0.5">
                        <span>PILIH</span>
                        <span>•</span>
                        <span>KUNCI</span>
                      </div>
                    </th>

                    {/* Kolom Terstruktur: Tombol Hirarki (Icon V) + Judul + Tombol Kunci Halaman Ini */}
                    <th className="py-3 px-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          {/* Tombol Buka/Tutup Semua Hirarki di Kiri Judul */}
                          <button
                            type="button"
                            onClick={() => {
                              const allOpen = paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!expandedHierarchyIds[it.id]);
                              toggleAllHierarchyInGroup(paginatedTableItems, !allOpen);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 active:scale-95 text-indigo-700 border border-indigo-200 hover:border-indigo-400 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                            title={
                              paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!expandedHierarchyIds[it.id])
                                ? "Tutup Seluruh Hirarki Halaman Ini"
                                : "Buka Seluruh Hirarki Halaman Ini (Tujuan, Sasaran, Program)"
                            }
                          >
                            {paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!expandedHierarchyIds[it.id]) ? (
                              <ChevronUp size={14} className="text-indigo-600 stroke-[3]" />
                            ) : (
                              <ChevronDown size={14} className="text-indigo-600 stroke-[3]" />
                            )}
                            <span className="font-extrabold text-[11px]">
                              {paginatedTableItems.length > 0 && paginatedTableItems.every(it => !!expandedHierarchyIds[it.id])
                                ? "Tutup Semua"
                                : "Buka Semua Hirarki"}
                            </span>
                          </button>

                          <span className="font-black text-slate-800">
                            Rincian Kegiatan RKAT &amp; Aksi Pemetaan IKU
                          </span>
                        </div>

                        <span className="text-[10px] font-bold text-slate-400 font-sans normal-case hidden sm:inline">
                          (Baris 1: Kegiatan RKAT &amp; IKU • Baris 2: Hirarki &amp; Pindah IKU • Baris 3–5: Hirarki Indikator)
                        </span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {paginatedTableItems.map((it, idx) => {
                    const isLocked = !!lockedItemIds[it.id];
                    const isSelected = !!selectedItemIds[it.id];
                    const isHierarchyOpen = !!expandedHierarchyIds[it.id];
                    const itemNo = (flatTablePage - 1) * flatTableSize + idx + 1;
                    const isUpdatingThis = isUpdatingId === it.id;

                    return (
                      <tr 
                        key={`${it.id}_table_${idx}`} 
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-blue-50/90 hover:bg-blue-100/80 border-l-4 border-l-blue-600 ring-1 ring-blue-300/60'
                            : isLocked 
                              ? 'bg-emerald-50/90 hover:bg-emerald-100/70 border-l-4 border-l-emerald-600' 
                              : 'hover:bg-blue-50/30'
                        }`}
                      >
                        {/* Kolom Checkbox, Kunci & No */}
                        <td className="py-3.5 px-2 text-center align-top w-24">
                          <div className="flex flex-col items-center justify-center gap-1.5">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Checkbox per baris */}
                              <button
                                type="button"
                                onClick={() => toggleSelectItem(it.id)}
                                className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer border active:scale-90 ${
                                  isSelected
                                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs ring-2 ring-blue-300/60'
                                    : 'bg-white hover:bg-slate-100 text-slate-300 border-slate-300 hover:text-blue-600 hover:border-blue-400 shadow-2xs'
                                }`}
                                title={isSelected ? "Batalkan pilihan" : "Centang kegiatan ini untuk lepas / pindah massal"}
                              >
                                {isSelected ? (
                                  <CheckSquare size={15} className="stroke-[2.5]" />
                                ) : (
                                  <Square size={14} className="stroke-[2]" />
                                )}
                              </button>

                              {/* Tombol Kunci */}
                              <button
                                type="button"
                                onClick={() => toggleLockItem(it.id)}
                                className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer border active:scale-90 ${
                                  isLocked
                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs hover:bg-emerald-700 ring-2 ring-emerald-300/60'
                                    : 'bg-white hover:bg-slate-100 text-slate-400 border-slate-300 hover:text-emerald-600 hover:border-emerald-400 shadow-2xs'
                                }`}
                                title={isLocked ? "IKU Sudah Dipetakan & Terkunci. Klik untuk buka kunci" : "Klik untuk kunci (IKU Sudah Dipetakan & Terkunci)"}
                              >
                                {isLocked ? (
                                  <Lock size={15} className="stroke-[2.5]" />
                                ) : (
                                  <Unlock size={14} className="stroke-[2]" />
                                )}
                              </button>
                            </div>

                            <span className="block text-[10px] font-mono font-bold text-slate-400">
                              #{itemNo}
                            </span>

                            {isSelected && (
                              <span className="inline-block text-[8px] font-black text-blue-800 uppercase tracking-tighter bg-blue-100 border border-blue-300 rounded px-1 py-0.5 leading-none">
                                DIPILIH
                              </span>
                            )}
                            {isLocked && !isSelected && (
                              <span className="inline-block text-[8px] font-black text-emerald-800 uppercase tracking-tighter bg-emerald-100 border border-emerald-300 rounded px-1 py-0.5 leading-none">
                                KUNCI
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Kolom Terstruktur Baris 1 - Baris 5 */}
                        <td className="py-3.5 px-4 align-top space-y-2.5">
                          
                          {/* BARIS 1. Kegiatan (RKAT) + Referensi IKU */}
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono">
                                  KODE: {it.kegiatan_kode || '-'}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">
                                  Tahun {it.ref_tahun_iku}
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                                  it.ref_iku === 'Belum Ada IKU'
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                                }`}>
                                  IKU: {it.ref_iku}
                                </span>
                                {(it.anggaran !== undefined && it.anggaran > 0) && (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-mono" title={`Pagu: Rp ${formatRupiahFull(it.anggaran)}`}>
                                      Pagu: Rp {formatRupiahShort(it.anggaran)}
                                    </span>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono" title={`Realisasi: Rp ${formatRupiahFull(it.realisasi || 0)}`}>
                                      Serapan: Rp {formatRupiahShort(it.realisasi || 0)}
                                      {it.anggaran > 0 && (
                                        <span className="ml-1 text-emerald-950 font-extrabold">
                                          ({((Number(it.realisasi || 0) / Number(it.anggaran)) * 100).toFixed(1)}%)
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                                {it.kegiatan_nama || '-'}
                              </h4>
                            </div>
                          </div>

                          {/* BARIS 2. Aksi: Tombol Hirarki (Icon V) di Kiri Tombol Pindah IKU & Lepas IKU */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            
                            {/* Sisi Kiri: Tombol Hirarki (Icon V) + Pindah IKU + Lepas */}
                            <div className="flex flex-wrap items-center gap-2 relative">
                              
                              {/* Tombol Lihat Hirarki berupa Icon V di sebelah kiri tombol Pindah ke IKU Lain */}
                              <button
                                type="button"
                                onClick={() => toggleItemHierarchy(it.id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border active:scale-95 ${
                                  isHierarchyOpen
                                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-200'
                                    : 'bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 border-indigo-200 hover:border-indigo-300 shadow-2xs'
                                }`}
                                title={isHierarchyOpen ? "Tutup Hirarki (Tujuan, Sasaran, Program)" : "Lihat Hirarki (Tujuan, Sasaran, Program)"}
                              >
                                {isHierarchyOpen ? (
                                  <ChevronUp size={14} className="stroke-[2.5]" />
                                ) : (
                                  <ChevronDown size={14} className="stroke-[2.5]" />
                                )}
                                <span className="font-extrabold">{isHierarchyOpen ? 'Tutup Hirarki' : 'Lihat Hirarki'}</span>
                              </button>

                              {/* Searchable Autocomplete Combobox Popover Pindah IKU */}
                              <div className="relative">
                                <button
                                  type="button"
                                  disabled={isUpdatingThis}
                                  onClick={() => {
                                    if (activeMoveItemId === it.id) {
                                      setActiveMoveItemId(null);
                                    } else {
                                      setActiveMoveItemId(it.id);
                                      setMoveSearchText('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 transition-all cursor-pointer shadow-2xs hover:border-blue-400 active:scale-95"
                                  title="Pindah kegiatan ini ke referensi IKU lain"
                                >
                                  <ArrowRightLeft size={12} className="text-blue-600" />
                                  <span>Pindah ke IKU Lain...</span>
                                  <ChevronDown size={13} className="text-slate-400" />
                                </button>

                                {/* Popover Autocomplete */}
                                {activeMoveItemId === it.id && (
                                  <div 
                                    ref={movePopoverRef}
                                    className="absolute left-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2.5 w-72 sm:w-80 space-y-2 animate-in fade-in zoom-in-95"
                                  >
                                    <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                                      <span className="text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                                        <Target size={11} /> Pilih IKU Tujuan:
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setActiveMoveItemId(null)}
                                        className="p-0.5 text-slate-400 hover:text-slate-600"
                                      >
                                        <X size={13} />
                                      </button>
                                    </div>

                                    {/* Search input in popover */}
                                    <div className="relative">
                                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                      <input
                                        type="text"
                                        autoFocus
                                        value={moveSearchText}
                                        onChange={e => setMoveSearchText(e.target.value)}
                                        placeholder="Ketik cari IKU..."
                                        className="w-full pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                                      />
                                    </div>

                                    {/* Opsi Lepas ke Belum Ada IKU */}
                                    <div
                                      onClick={() => handleMoveIku(it.id, 'Belum Ada IKU')}
                                      className="p-2 rounded-lg cursor-pointer text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 transition-colors border border-amber-200"
                                    >
                                      <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                                      <span>⚠️ Lepas ke 'Belum Ada IKU'</span>
                                    </div>

                                    {/* List Master Options (Sort by Abjad) */}
                                    <div className="overflow-y-auto divide-y divide-slate-100 max-h-56 pr-0.5 space-y-0.5 custom-scrollbar">
                                      {filteredMoveMasters.map(m => (
                                        <div
                                          key={`pop_flat_${it.id}_${m.id}`}
                                          onClick={() => handleMoveIku(it.id, m.nama_ref_iku)}
                                          className={`p-2 rounded-lg cursor-pointer text-[11px] transition-colors leading-snug break-words whitespace-normal font-semibold ${
                                            it.ref_iku === m.nama_ref_iku 
                                              ? 'bg-blue-50 text-blue-900 font-black border border-blue-200' 
                                              : 'hover:bg-slate-50 text-slate-800'
                                          }`}
                                        >
                                          {m.nama_ref_iku}
                                        </div>
                                      ))}

                                      {filteredMoveMasters.length === 0 && (
                                        <div className="p-3 text-center text-xs text-slate-400">
                                          Tidak ada IKU yang cocok dengan "{moveSearchText}"
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Tombol Hapus / Lepas IKU */}
                              {it.ref_iku !== 'Belum Ada IKU' ? (
                                <button
                                  type="button"
                                  disabled={isUpdatingThis}
                                  onClick={() => handleRemoveIku(it)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                                  title="Hapus pemetaan IKU: kegiatan akan ditampung ke tabel belum ada IKU"
                                >
                                  {isUpdatingThis ? (
                                    <RefreshCw size={12} className="animate-spin" />
                                  ) : (
                                    <Trash2 size={12} />
                                  )}
                                  <span>Lepas IKU</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-amber-800 font-black bg-amber-100/90 px-2 py-1 rounded-xl border border-amber-300">
                                  ⚠️ Belum Ada IKU
                                </span>
                              )}

                              {canManageActivities && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(it)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 border border-amber-200 hover:border-amber-300 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                                  title="Edit data referensi kegiatan ini (Nama Kegiatan, Kode, Program, Sasaran, dsb)"
                                >
                                  <FileEdit size={12} className="text-amber-700" />
                                  <span>Edit</span>
                                </button>
                              )}
                            </div>

                            {/* Sisi Kanan: Status Kunci / IKU Sudah Dipetakan & Terkunci */}
                            {isLocked ? (
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-3 py-1 rounded-xl shadow-2xs">
                                <Lock size={12} className="text-emerald-700" />
                                <span>IKU Sudah Dipetakan &amp; Terkunci</span>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
                                Belum dikunci
                              </span>
                            )}
                          </div>

                          {/* BARIS 3, 4, 5. Hirarki Tujuan, Sasaran, dan Program (Collapsible - Default Tertutup) */}
                          {isHierarchyOpen && (
                            <div className="mt-2.5 pt-3 pb-2 px-3.5 sm:px-4 bg-slate-50/90 border border-slate-200/90 rounded-2xl space-y-3 animate-in fade-in duration-150">
                              
                              {/* Baris 3: Tujuan & Indikator Tujuan */}
                              <div className="space-y-1">
                                <div className="flex items-start gap-2">
                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-200 shrink-0">
                                    TUJUAN {it.tujuan_kode || '-'}
                                  </span>
                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                    {it.tujuan_nama || '-'}
                                  </p>
                                </div>
                                {it.indikator_tujuan_nama && (
                                  <div className="ml-4 pl-3 border-l-2 border-blue-400 text-xs text-slate-700 flex items-start gap-2 bg-blue-50/40 p-2 rounded-r-xl">
                                    <span className="font-extrabold text-blue-950 shrink-0">
                                      Indikator ({it.indikator_tujuan_kode || '-'}):
                                    </span>
                                    <span className="font-medium text-slate-700 leading-snug">
                                      {it.indikator_tujuan_nama}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Baris 4: Sasaran & Indikator Sasaran */}
                              <div className="space-y-1">
                                <div className="flex items-start gap-2">
                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 shrink-0">
                                    SASARAN {it.sasaran_kode || '-'}
                                  </span>
                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                    {it.sasaran_nama || '-'}
                                  </p>
                                </div>
                                {it.indikator_sasaran_nama && (
                                  <div className="ml-4 pl-3 border-l-2 border-indigo-400 text-xs text-slate-700 flex items-start gap-2 bg-indigo-50/40 p-2 rounded-r-xl">
                                    <span className="font-extrabold text-indigo-950 shrink-0">
                                      Indikator ({it.indikator_sasaran_kode || '-'}):
                                    </span>
                                    <span className="font-medium text-slate-700 leading-snug">
                                      {it.indikator_sasaran_nama}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Baris 5: Program & Indikator Program */}
                              <div className="space-y-1">
                                <div className="flex items-start gap-2">
                                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200 shrink-0">
                                    PROGRAM {it.program_kode || '-'}
                                  </span>
                                  <p className="text-xs font-bold text-slate-900 leading-snug">
                                    {it.program_nama || '-'}
                                  </p>
                                </div>
                                {it.indikator_program_nama && (
                                  <div className="ml-4 pl-3 border-l-2 border-purple-400 text-xs text-slate-700 flex items-start gap-2 bg-purple-50/40 p-2 rounded-r-xl">
                                    <span className="font-extrabold text-purple-950 shrink-0">
                                      Indikator ({it.indikator_program_kode || '-'}):
                                    </span>
                                    <span className="font-medium text-slate-700 leading-snug">
                                      {it.indikator_program_nama}
                                    </span>
                                  </div>
                                )}
                              </div>

                            </div>
                          )}

                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Table Flat */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
              <span className="text-xs text-slate-500 font-medium">
                Menampilkan {(flatTablePage - 1) * flatTableSize + 1} - {Math.min(flatTablePage * flatTableSize, allFlattenedItems.length)} dari {allFlattenedItems.length} baris
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={flatTablePage <= 1}
                  onClick={() => setFlatTablePage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Sebelumnya
                </button>
                <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-700">
                  Halaman {flatTablePage} dari {Math.ceil(allFlattenedItems.length / flatTableSize) || 1}
                </span>
                <button
                  type="button"
                  disabled={flatTablePage >= Math.ceil(allFlattenedItems.length / flatTableSize)}
                  onClick={() => setFlatTablePage(p => p + 1)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL TAMBAH / EDIT KEGIATAN (HANYA UNTUK LOGIN / DASHBOARD) */}
        {activityModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
            <div 
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto flex flex-col p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-150"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
                    {editingActivity ? <FileEdit size={20} /> : <PlusCircle size={20} />}
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-800">
                      {editingActivity ? 'Edit Referensi Kegiatan' : 'Tambah Referensi Kegiatan Baru'}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {editingActivity 
                        ? `Memperbarui rincian kegiatan #${editingActivity.id}` 
                        : 'Menambahkan kegiatan baru yang akan dipetakan ke IKU'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                  aria-label="Tutup"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveActivity} className="space-y-4">
                {/* Nama Kegiatan */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nama Kegiatan (RKAT) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={formNamaKegiatan}
                    onChange={(e) => setFormNamaKegiatan(e.target.value)}
                    placeholder="Contoh: Penyelenggaraan Ujian Akhir Semester Gasal 2025/2026..."
                    className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-2xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-y"
                  />
                </div>

                {/* Kode Kegiatan & Tahun RKAT */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Kode Kegiatan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={formKodeKegiatan}
                      onChange={(e) => setFormKodeKegiatan(e.target.value)}
                      placeholder="Contoh: 1.01.02.001"
                      className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-2xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tahun RKAT
                    </label>
                    <select
                      value={formTahun}
                      onChange={(e) => setFormTahun(e.target.value)}
                      className="w-full text-xs font-bold text-slate-800 border border-slate-200 rounded-2xl px-3.5 py-2.5 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    >
                      <option value="2026">Tahun 2026</option>
                      <option value="2025">Tahun 2025</option>
                    </select>
                  </div>
                </div>

                {/* Petakan ke Referensi IKU */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Petakan ke Referensi IKU
                  </label>
                  <select
                    value={formTargetIku}
                    onChange={(e) => setFormTargetIku(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-2xl px-3.5 py-2.5 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  >
                    <option value="Belum Ada IKU">⚠️ Belum Ada IKU (Tampung di antrean)</option>
                    {masters.map((m) => (
                      <option key={`${m.ref_tahun_iku}-${m.nama_ref_iku}`} value={m.nama_ref_iku}>
                        [{m.ref_tahun_iku}] {m.nama_ref_iku}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Hirarki Tambahan: Program, Sasaran, Tujuan */}
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Hirarki Perencanaan Sesuai Kolom Database (Opsional)
                  </span>
                  
                  {/* Program: Kode & Nama */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kode Program
                      </label>
                      <input
                        type="text"
                        value={formKodeProgram}
                        onChange={(e) => setFormKodeProgram(e.target.value)}
                        placeholder="Contoh: 1.01"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Program
                      </label>
                      <input
                        type="text"
                        value={formNamaProgram}
                        onChange={(e) => setFormNamaProgram(e.target.value)}
                        placeholder="Contoh: Program Peningkatan Mutu Akademik"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  {/* Sasaran: Kode & Nama */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kode Sasaran
                      </label>
                      <input
                        type="text"
                        value={formKodeSasaran}
                        onChange={(e) => setFormKodeSasaran(e.target.value)}
                        placeholder="Contoh: SS.01"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Sasaran
                      </label>
                      <input
                        type="text"
                        value={formNamaSasaran}
                        onChange={(e) => setFormNamaSasaran(e.target.value)}
                        placeholder="Contoh: Meningkatnya kualitas lulusan"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  {/* Tujuan: Kode & Nama */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kode Tujuan
                      </label>
                      <input
                        type="text"
                        value={formKodeTujuan}
                        onChange={(e) => setFormKodeTujuan(e.target.value)}
                        placeholder="Contoh: TJ.01"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Tujuan
                      </label>
                      <input
                        type="text"
                        value={formNamaTujuan}
                        onChange={(e) => setFormNamaTujuan(e.target.value)}
                        placeholder="Contoh: Terwujudnya tata kelola unggul"
                        className="w-full text-xs font-medium text-slate-800 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Aksi Modal */}
                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActivityModalOpen(false)}
                    disabled={isSavingActivity}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-2xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingActivity}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-bold rounded-2xl text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSavingActivity ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={13} />
                        <span>{editingActivity ? 'Simpan Perubahan' : 'Tambah Kegiatan'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* FLOATING ACTION BAR: MUNCUL SAAT ADA KEGIATAN DICENTANG / CHECKBOX TERPILIH */}
        {selectedCount > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 sm:gap-3 bg-slate-900/95 backdrop-blur-md text-white px-3.5 sm:px-5 py-3 rounded-2xl shadow-2xl border border-slate-700/80 animate-in slide-in-from-bottom-5 max-w-[94vw] sm:max-w-2xl">
            <div className="flex items-center gap-2 pr-2.5 sm:pr-3 border-r border-slate-700 shrink-0">
              <span className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-black">
                {selectedCount}
              </span>
              <span className="text-xs font-bold text-slate-200 hidden sm:inline">
                kegiatan dipilih
              </span>
            </div>

            {/* Tombol Lepas IKU Terpilih */}
            <button
              type="button"
              disabled={isBulkProcessing}
              onClick={() => handleBulkRemoveIku()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-black shadow-md cursor-pointer transition-all disabled:opacity-50 shrink-0"
              title="Lepas semua kegiatan terpilih dari referensi IKU ke 'Belum Ada IKU'"
            >
              {isBulkProcessing ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Trash2 size={13} />
              )}
              <span>Lepas IKU Terpilih</span>
            </button>

            {/* Tombol Pindah IKU Terpilih */}
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={isBulkProcessing}
                onClick={() => {
                  setIsBulkMovePopoverOpen(!isBulkMovePopoverOpen);
                  setBulkMoveSearchText('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl text-xs font-black shadow-md cursor-pointer transition-all disabled:opacity-50"
                title="Pindahkan semua kegiatan terpilih ke referensi IKU lain"
              >
                <ArrowRightLeft size={13} />
                <span className="hidden sm:inline">Pindah ke IKU...</span>
                <ChevronUp size={13} />
              </button>

              {/* Popover Pindah Massal */}
              {isBulkMovePopoverOpen && (
                <div 
                  ref={bulkMovePopoverRef}
                  className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-72 sm:w-80 bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-2xl p-2.5 space-y-2 z-50 animate-in fade-in zoom-in-95"
                >
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <span className="text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                      <Target size={11} /> Pindah {selectedCount} Kegiatan ke:
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsBulkMovePopoverOpen(false)}
                      className="p-0.5 text-slate-400 hover:text-slate-600"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={bulkMoveSearchText}
                      onChange={e => setBulkMoveSearchText(e.target.value)}
                      placeholder="Ketik cari IKU tujuan..."
                      className="w-full pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                    />
                  </div>

                  <div className="overflow-y-auto divide-y divide-slate-100 max-h-56 pr-0.5 space-y-0.5 custom-scrollbar">
                    <div
                      onClick={() => handleBulkMoveIku('Belum Ada IKU')}
                      className="p-2 rounded-lg cursor-pointer text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 transition-colors border border-amber-200"
                    >
                      <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                      <span>⚠️ Pindah ke 'Belum Ada IKU'</span>
                    </div>

                    {filteredBulkMoveMasters.map(m => (
                      <div
                        key={`bulk_pop_${m.id}`}
                        onClick={() => handleBulkMoveIku(m.nama_ref_iku)}
                        className="p-2 rounded-lg cursor-pointer text-[11px] transition-colors leading-snug break-words whitespace-normal font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                      >
                        {m.nama_ref_iku}
                      </div>
                    ))}

                    {filteredBulkMoveMasters.length === 0 && (
                      <div className="p-3 text-center text-xs text-slate-400">
                        Tidak ada IKU yang cocok dengan "{bulkMoveSearchText}"
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tombol Kunci / Buka Kunci Massal */}
            <button
              type="button"
              disabled={isBulkProcessing}
              onClick={() => {
                const allLocked = selectedIdList.every(id => !!lockedItemIds[id]);
                batchLockItems(selectedIdList.map(id => ({ id } as any)), !allLocked);
              }}
              className="p-1.5 text-slate-300 hover:text-emerald-400 hover:bg-slate-800 rounded-xl transition-all cursor-pointer hidden sm:flex items-center justify-center"
              title="Kunci / Buka Kunci semua kegiatan yang dipilih"
            >
              {selectedIdList.every(id => !!lockedItemIds[id]) ? <Lock size={15} /> : <Unlock size={15} />}
            </button>

            {/* Tombol Batal Pilih */}
            <button
              type="button"
              onClick={clearSelection}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
              title="Batalkan pilihan"
            >
              <X size={15} />
            </button>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-slate-200 mt-12 text-center text-xs text-slate-400 font-medium">
        <p>© {new Date().getFullYear()} Portal Keuangan — Kamus &amp; Pemetaan Referensi Indikator Kinerja Utama (IKU)</p>
      </footer>
    </div>
  );
}

import {
  LayoutDashboard,
  Users,
  Building2,
  Menu as MenuIcon,
  CheckCircle,
  ShieldCheck,
  FileEdit,
  PieChart,
  Database,
  ShieldAlert,
  FileText,
  FileSpreadsheet,
  Layers,
  MessageSquare,
  BookOpen,
  Settings,
  Wand2,
  Activity,
  Radio,
  Clock,
  ListTodo,
  Calendar,
  FolderTree,
  BarChart4,
  Palette,
  Wallet,
  ArrowUpDown,
  Target,
  Sparkles,
  TrendingUp,
  Landmark,
  CheckSquare,
  Scale,
  LayoutGrid,
  Box,
  PlusCircle,
  FileCode,
  Link as LinkIcon,
  Mail,
  type LucideIcon,
} from 'lucide-react';
import { menuList } from './mock-db';

/**
 * Peta ikon terpadu untuk seluruh item di menuList (Sidebar, Beranda, Command Palette, Header).
 */
export const MENU_ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  Building2,
  Menu: MenuIcon,
  CheckCircle,
  ShieldCheck,
  FileEdit,
  PieChart,
  Database,
  ShieldAlert,
  FileText,
  FileSpreadsheet,
  Layers,
  MessageSquare,
  BookOpen,
  Settings,
  Wand2,
  Activity,
  Radio,
  Clock,
  ListTodo,
  Calendar,
  FolderTree,
  BarChart4,
  Palette,
  Wallet,
  ArrowUpDown,
  Target,
  Sparkles,
  TrendingUp,
  Landmark,
  CheckSquare,
  Scale,
  LayoutGrid,
  Box,
  PlusCircle,
  FileCode,
  Link: LinkIcon,
  Mail,
};

export function getMenuIcon(iconName?: string): LucideIcon {
  if (!iconName) return LayoutDashboard;
  return MENU_ICON_MAP[iconName] || LayoutDashboard;
}

export interface GroupThemeMeta {
  icon: LucideIcon;
  description: string;
  gradient: string;
  softBg: string;
  softText: string;
  softBorder: string;
  dotColor: string;
  order: number;
}

/**
 * Tema visual & urutan baku untuk setiap Grup Menu agar seragam di Sidebar, Beranda, dan Header.
 */
export const GROUP_META: Record<string, GroupThemeMeta> = {
  'Utama': {
    icon: Sparkles,
    description: 'Pusat kendali utama portal dan fitur interaktif lintas unit.',
    gradient: 'from-indigo-600 to-blue-600',
    softBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    softText: 'text-indigo-700 dark:text-indigo-300',
    softBorder: 'border-indigo-200 dark:border-indigo-800/70',
    dotColor: 'bg-indigo-500',
    order: 1,
  },
  'Anggaran & RKAT': {
    icon: PieChart,
    description: 'Pengelolaan pagu, mutasi RKAT, pemetaan IKU, analisis usulan, dan layanan anggaran.',
    gradient: 'from-blue-600 to-indigo-700',
    softBg: 'bg-blue-50 dark:bg-blue-950/50',
    softText: 'text-blue-700 dark:text-blue-300',
    softBorder: 'border-blue-200 dark:border-blue-800/70',
    dotColor: 'bg-blue-500',
    order: 2,
  },
  'RKA': {
    icon: FolderTree,
    description: 'Perencanaan RKA penerimaan, pengeluaran, penyesuaian alokasi, serta komparasi laporan.',
    gradient: 'from-amber-500 to-orange-600',
    softBg: 'bg-amber-50 dark:bg-amber-950/50',
    softText: 'text-amber-700 dark:text-amber-300',
    softBorder: 'border-amber-200 dark:border-amber-800/70',
    dotColor: 'bg-amber-500',
    order: 3,
  },
  'Review Anggaran': {
    icon: ShieldCheck,
    description: 'Verifikasi detail usulan anggaran, rule engine indikator, dan evaluasi unit kerja.',
    gradient: 'from-sky-500 to-blue-600',
    softBg: 'bg-sky-50 dark:bg-sky-950/50',
    softText: 'text-sky-700 dark:text-sky-300',
    softBorder: 'border-sky-200 dark:border-sky-800/70',
    dotColor: 'bg-sky-500',
    order: 4,
  },
  'DIPA Rupiah Murni': {
    icon: Landmark,
    description: 'Pengelolaan belanja gaji pegawai, tunjangan pemerintah, dan komparasi anggaran APBN.',
    gradient: 'from-emerald-600 to-teal-700',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    softText: 'text-emerald-700 dark:text-emerald-300',
    softBorder: 'border-emerald-200 dark:border-emerald-800/70',
    dotColor: 'bg-emerald-500',
    order: 5,
  },
  'Dana Pemerintah': {
    icon: Landmark,
    description: 'Monitoring alokasi dan realisasi dana pemerintah serta belanja pegawai.',
    gradient: 'from-emerald-600 to-teal-700',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    softText: 'text-emerald-700 dark:text-emerald-300',
    softBorder: 'border-emerald-200 dark:border-emerald-800/70',
    dotColor: 'bg-emerald-500',
    order: 6,
  },
  'Penerimaan': {
    icon: Wallet,
    description: 'Pencatatan sumber penerimaan, target pendapatan, dan referensi jenis penerimaan.',
    gradient: 'from-cyan-600 to-sky-700',
    softBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    softText: 'text-cyan-700 dark:text-cyan-300',
    softBorder: 'border-cyan-200 dark:border-cyan-800/70',
    dotColor: 'bg-cyan-500',
    order: 7,
  },
  'Persuratan': {
    icon: Mail,
    description: 'Arsip surat masuk/keluar, naskah dinas, konversi surat AI, dan pelaporan dokumen.',
    gradient: 'from-violet-600 to-indigo-700',
    softBg: 'bg-violet-50 dark:bg-violet-950/50',
    softText: 'text-violet-700 dark:text-violet-300',
    softBorder: 'border-violet-200 dark:border-violet-800/70',
    dotColor: 'bg-violet-500',
    order: 8,
  },
  'Manajemen Kegiatan': {
    icon: Calendar,
    description: 'Timeline jadwal kegiatan, daftar tugas kerja tim, dan penyimpanan riwayat berkas.',
    gradient: 'from-purple-600 to-fuchsia-700',
    softBg: 'bg-purple-50 dark:bg-purple-950/50',
    softText: 'text-purple-700 dark:text-purple-300',
    softBorder: 'border-purple-200 dark:border-purple-800/70',
    dotColor: 'bg-purple-500',
    order: 9,
  },
  'Catatan Khusus': {
    icon: FileSpreadsheet,
    description: 'Pencatatan pengeluaran penelitian, mutasi dana riset, dan rekapitulasi laporan.',
    gradient: 'from-rose-500 to-pink-600',
    softBg: 'bg-rose-50 dark:bg-rose-950/50',
    softText: 'text-rose-700 dark:text-rose-300',
    softBorder: 'border-rose-200 dark:border-rose-800/70',
    dotColor: 'bg-rose-500',
    order: 10,
  },
  'Masjid': {
    icon: Building2,
    description: 'Verifikasi kas, pembukuan transaksi, rekening koran, buku besar, dan aset Masjid Kampus.',
    gradient: 'from-teal-600 to-emerald-700',
    softBg: 'bg-teal-50 dark:bg-teal-950/50',
    softText: 'text-teal-700 dark:text-teal-300',
    softBorder: 'border-teal-200 dark:border-teal-800/70',
    dotColor: 'bg-teal-500',
    order: 11,
  },
  'Master': {
    icon: Database,
    description: 'Pengaturan pengguna, hak akses menu, master unit & PIC, standar UI/UX, serta backup DB.',
    gradient: 'from-slate-700 to-slate-900',
    softBg: 'bg-slate-100 dark:bg-slate-800/80',
    softText: 'text-slate-700 dark:text-slate-300',
    softBorder: 'border-slate-200 dark:border-slate-700',
    dotColor: 'bg-slate-500',
    order: 12,
  },
  'Mockup': {
    icon: Wand2,
    description: 'Purwarupa antarmuka fitur pengembangan dan simulasi alur persetujuan.',
    gradient: 'from-fuchsia-600 to-purple-700',
    softBg: 'bg-fuchsia-50 dark:bg-fuchsia-950/50',
    softText: 'text-fuchsia-700 dark:text-fuchsia-300',
    softBorder: 'border-fuchsia-200 dark:border-fuchsia-800/70',
    dotColor: 'bg-fuchsia-500',
    order: 13,
  },
};

export const DEFAULT_GROUP_META: GroupThemeMeta = {
  icon: Layers,
  description: 'Modul pengelolaan data dan operasional sistem terpadu.',
  gradient: 'from-slate-700 to-slate-900',
  softBg: 'bg-slate-100 dark:bg-slate-800',
  softText: 'text-slate-700 dark:text-slate-300',
  softBorder: 'border-slate-200 dark:border-slate-700',
  dotColor: 'bg-indigo-500',
  order: 99,
};

export function getGroupMeta(groupName?: string): GroupThemeMeta {
  if (!groupName) return DEFAULT_GROUP_META;
  return GROUP_META[groupName] || DEFAULT_GROUP_META;
}

export interface WorkspaceCategory {
  id: string;
  label: string;
  shortLabel: string;
  desc: string;
  icon: LucideIcon;
  groups: string[];
}

/**
 * Kategori Ruang Kerja yang mencakup 100% grup menu (tanpa ada grup yang terlewat).
 */
export const WORKSPACE_CATEGORIES: WorkspaceCategory[] = [
  {
    id: 'ALL',
    label: 'Semua Modul',
    shortLabel: 'Semua',
    desc: 'Seluruh modul dan fitur operasional sesuai hak akses akun Anda.',
    icon: Layers,
    groups: [],
  },
  {
    id: 'ANGGARAN',
    label: 'Anggaran & RKAT',
    shortLabel: 'Anggaran',
    desc: 'Pagu & Mutasi, Analisis Tambah Pagu, Pemetaan IKU, RKA, dan Review Anggaran.',
    icon: PieChart,
    groups: ['Anggaran & RKAT', 'Anggaran', 'RKA', 'Review Anggaran', 'Mockup'],
  },
  {
    id: 'DIPA',
    label: 'DIPA & Penerimaan',
    shortLabel: 'DIPA & Kas',
    desc: 'DIPA Rupiah Murni, Gaji & Tunjangan Pemerintah, serta Penerimaan.',
    icon: Landmark,
    groups: ['DIPA Rupiah Murni', 'Dana Pemerintah', 'Penerimaan'],
  },
  {
    id: 'PERSURATAN',
    label: 'Kegiatan, Surat & Riset',
    shortLabel: 'Surat & Kegiatan',
    desc: 'Persuratan, Manajemen Kegiatan, Timeline, dan Catatan Pengeluaran Penelitian.',
    icon: Mail,
    groups: ['Persuratan', 'Manajemen Kegiatan', 'Catatan Khusus', 'Utama'],
  },
  {
    id: 'MASJID',
    label: 'Masjid Kampus',
    shortLabel: 'Masjid',
    desc: 'Verifikasi Kas, Mutasi Bank, Rekening Koran, Buku Besar, dan Aset Masjid.',
    icon: Building2,
    groups: ['Masjid'],
  },
  {
    id: 'MASTER',
    label: 'Master & Sistem',
    shortLabel: 'Master',
    desc: 'Manajemen User, Hak Akses Menu, Unit & PIC, Standar UI/UX, dan Backup DB.',
    icon: Database,
    groups: ['Master'],
  },
];

const EXTRA_ROUTE_TITLES: Record<string, { title: string; group: string }> = {
  '/': { title: 'Beranda Portal', group: 'Utama' },
  '/analisis': { title: 'Analisis Usulan Tambah Pagu', group: 'Anggaran & RKAT' },
  '/copas-pagu': { title: 'Sinkronisasi Pagu Finance', group: 'Anggaran & RKAT' },
  '/tambah-pagu/komparasi': { title: 'Perbandingan Data Finance', group: 'Anggaran & RKAT' },
  '/tambah-pagu/tambah': { title: 'Input Tambah Pagu', group: 'Anggaran & RKAT' },
  '/potret-mutasi-pagu': { title: 'Potret Mutasi Pagu Keseluruhan', group: 'Anggaran & RKAT' },
  '/perubahan-rkat': { title: 'Cek Perubahan RKAT', group: 'Anggaran & RKAT' },
  '/pengajuan-rkat': { title: 'Pengajuan Perubahan RKAT', group: 'Anggaran & RKAT' },
  '/layanan-publik': { title: 'Portal Layanan Publik (Form & IKU)', group: 'Anggaran & RKAT' },
  '/iku': { title: 'Katalog & Pemetaan IKU', group: 'Anggaran & RKAT' },
  '/review-anggaran/masjid': { title: 'Review Anggaran Masjid Kampus', group: 'Review Anggaran' },
  '/review-anggaran/pemerintah': { title: 'Review Anggaran Dana Pemerintah', group: 'Review Anggaran' },
  '/catatan-penelitian/mutasi': { title: 'Mutasi Pengeluaran Penelitian', group: 'Catatan Khusus' },
  '/admin': { title: 'Panel Administrasi', group: 'Master' },
  '/admin/rules': { title: 'Aturan & Konfigurasi Sistem', group: 'Master' },
};

/**
 * Resolusi judul halaman dan nama grup modul secara seragam berdasarkan pathname aktif.
 */
export function resolveRouteMeta(pathname: string): { title: string; group: string } {
  if (!pathname || pathname === '/') {
    return { title: 'Beranda Portal', group: 'Utama' };
  }

  if (pathname.startsWith('/input-transfer/edit')) {
    return { title: 'Perbaiki & Ajukan Ulang Transfer', group: 'Masjid' };
  }
  if (pathname.startsWith('/input-transfer')) {
    return { title: 'Input Pengajuan Transfer', group: 'Masjid' };
  }
  if (pathname.startsWith('/tambah-pagu/view')) {
    return { title: 'Detail Tambah Pagu', group: 'Anggaran & RKAT' };
  }
  if (pathname.startsWith('/tambah-pagu/edit')) {
    return { title: 'Edit Tambah Pagu', group: 'Anggaran & RKAT' };
  }
  if (pathname.startsWith('/analisis/presentasi')) {
    return { title: 'Presentasi Analisis Usulan', group: 'Anggaran & RKAT' };
  }

  if (EXTRA_ROUTE_TITLES[pathname]) {
    return EXTRA_ROUTE_TITLES[pathname];
  }

  const exact = menuList.find((m) => m.path === pathname);
  if (exact) {
    return { title: exact.title, group: exact.group || 'Utama' };
  }

  // Cocokkan prefix terpanjang dari menuList
  const prefixMatch = [...menuList]
    .filter((m) => m.path !== '/' && pathname.startsWith(m.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0];

  if (prefixMatch) {
    return { title: prefixMatch.title, group: prefixMatch.group || 'Utama' };
  }

  const formatted = pathname
    .split('/')
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' › ');

  return { title: formatted || 'Dashboard', group: 'Portal' };
}

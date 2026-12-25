import { User, Unit, Role, MenuItem } from '../types';

export const mockUnits: Unit[] = [
  { id: 1, kode_unit: '010101', name: 'Majelis Wali Amanat', group: 'KPTU', pic: 'Bagus Sri Widodo', is_active: 1 },
  { id: 2, kode_unit: '010201', name: 'Dewan Guru Besar', group: 'KPTU', pic: 'Bambang Indarto', is_active: 1 },
  { id: 25, kode_unit: '010801', name: 'Direktorat Perencanaan', group: 'KPTU', pic: 'Bambang Indarto', is_active: 1 },
  { id: 26, kode_unit: '010802', name: 'Direktorat Keuangan', group: 'KPTU', pic: 'Muslifah Iswandari', is_active: 1 },
  { id: 43, kode_unit: '02000010', name: 'Fakultas Biologi', group: 'Fakultas', pic: 'Bagus Sri Widodo', is_active: 1 },
  { id: 44, kode_unit: '03000010', name: 'Fakultas Ekonomika dan Bisnis', group: 'Fakultas', pic: 'Bambang Indarto', is_active: 1 },
  { id: 85, kode_unit: '--', name: 'Masjid Kampus', group: 'Tempat Ibadah', pic: '-', is_active: 1 },
];

export const mockGovAkun = [
  { id: 1, nomor_akun: '511111', nama_akun: 'Belanja Gaji Pokok PNS', is_active: 1 },
  { id: 2, nomor_akun: '511119', nama_akun: 'Belanja Pembulatan Gaji PNS', is_active: 1 },
  { id: 9, nomor_akun: '511129', nama_akun: 'Belanja Uang Makan PNS', is_active: 1 },
  { id: 14, nomor_akun: '511611', nama_akun: 'Belanja Gaji Pokok PPPK', is_active: 1 },
];

export const mockUsers: User[] = [
  { id: 'u1', name: 'Admin Utama', email: 'admin@masjid.id', role: 'ADMIN', unitId: '1' },
  { id: 'u2', name: 'Fulan', email: 'fulan@masjid.id', role: 'MANAGER', unitId: '2' },
  { id: 'u3', name: 'Ahmad', email: 'ahmad@masjid.id', role: 'STAFF', unitId: '3' },
];

export const menuList: MenuItem[] = [
  // --- UTAMA ---
  { title: 'Dashboard Utama', path: '/', icon: 'LayoutDashboard', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Utama' },
  { title: 'Pelaporan Trouble Web', path: '/trouble-report', icon: 'ShieldAlert', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Utama' },
  { title: 'Latihan Soal (AI Quiz)', path: '/latihan-soal', icon: 'BookOpen', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Utama' },

  // --- MASJID ---
  { title: 'Dashboard Masjid', path: '/dashboard', icon: 'PieChart', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Verifikasi Kas', path: '/verifikasi', icon: 'CheckCircle', roles: ['ADMIN', 'MANAGER'], group: 'Masjid' },
  { title: 'Input Kas Masjid', path: '/input', icon: 'FileEdit', roles: ['ADMIN', 'STAFF'], group: 'Masjid' },
  { title: 'Approval Transfer', path: '/approval-transfer', icon: 'ShieldCheck', roles: ['ADMIN', 'MANAGER'], group: 'Masjid' },
  { title: 'Rekap Transfer', path: '/rekap-transfer', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Perbaikan Input Kas', path: '/revisi', icon: 'ShieldAlert', roles: ['STAFF'], group: 'Masjid' },
  { title: 'Mutasi Kas & Bank', path: '/reports', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Ringkasan Kas Kecil', path: '/summary', icon: 'Layers', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Pengajuan Kas Kecil', path: '/report-photo', icon: 'FileText', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Impor Trx Bank', path: '/bank', icon: 'FileSpreadsheet', roles: ['ADMIN', 'STAFF'], group: 'Masjid' },
  { title: 'Rekening Koran', path: '/rekening-koran', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Buku Besar', path: '/buku-besar', icon: 'BookOpen', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Laporan MAK Masjid', path: '/laporan-mak', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  { title: 'Analisis Pivot', path: '/pivot', icon: 'LayoutGrid', roles: ['ADMIN', 'MANAGER'], group: 'Masjid' },
  { title: 'Rekap Aset', path: '/rekap-aset', icon: 'Box', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Masjid' },
  
  // --- DIPA RUPIAH MURNI ---
  { title: 'Dashboard DIPA Pemerintah', path: '/gov-dashboard', icon: 'LayoutDashboard', roles: ['ADMIN'], group: 'DIPA Rupiah Murni' },
  { title: 'Input Realisasi Gaji', path: '/gov-input', icon: 'Layers', roles: ['ADMIN'], group: 'DIPA Rupiah Murni' },
  { title: 'Perbandingan Anggaran', path: '/usulan-anggaran', icon: 'Scale', roles: ['ADMIN'], group: 'DIPA Rupiah Murni' },
  { title: 'Gaji & Tunjangan Pegawai', path: '/dana-pemerintah', icon: 'Database', roles: ['ADMIN'], group: 'DIPA Rupiah Murni' },
  { title: 'Pagu & Realisasi', path: '/gov-reports', icon: 'PieChart', roles: ['ADMIN'], group: 'DIPA Rupiah Murni', hiddenInSidebar: true },

  // --- REVIEW ANGGARAN ---
  { title: 'Dashboard Review Anggaran', path: '/review-anggaran', icon: 'ShieldCheck', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Review Anggaran' },
  { title: 'Verifikasi Detail Anggaran', path: '/review', icon: 'CheckSquare', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Review Anggaran', hiddenInSidebar: true },
  { title: 'Admin Review & Pivot', path: '/review-anggaran/admin', icon: 'Layers', roles: ['ADMIN', 'MANAGER'], group: 'Review Anggaran', hiddenInSidebar: true },
  { title: 'Master Aturan (Rule Engine)', path: '/review-anggaran/rules', icon: 'Wand2', roles: ['ADMIN', 'MANAGER'], group: 'Review Anggaran', hiddenInSidebar: true },
  { title: 'Portal Usulan Unit Kerja', path: '/review-anggaran/unit-kerja', icon: 'FileEdit', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Review Anggaran', hiddenInSidebar: true },

  // --- PENERIMAAN ---
  { title: 'Dashboard Penerimaan', path: '/penerimaan', icon: 'LayoutDashboard', roles: ['ADMIN', 'MANAGER'], group: 'Penerimaan' },
  { title: 'Input Penerimaan', path: '/penerimaan/input', icon: 'FileEdit', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Penerimaan' },
  { title: 'Master Penerimaan', path: '/penerimaan/master', icon: 'Settings', roles: ['ADMIN', 'MANAGER'], group: 'Penerimaan' },

  // --- PERSURATAN ---
  { title: 'Arsip & Surat Dinas', path: '/dokumen', icon: 'FileText', roles: ['ADMIN', 'STAFF', 'MANAGER'], group: 'Persuratan' },
  { title: 'Input Surat Baru', path: '/surat/tambah', icon: 'PlusCircle', roles: ['ADMIN', 'STAFF'], group: 'Persuratan', hiddenInSidebar: true },
  { title: 'AI Convert Surat', path: '/surat/convert-ai', icon: 'Wand2', roles: ['ADMIN', 'STAFF', 'MANAGER'], group: 'Persuratan', hiddenInSidebar: true },
  { title: 'Editor HTML Surat', path: '/surat/editor-html', icon: 'FileCode', roles: ['ADMIN', 'STAFF', 'MANAGER'], group: 'Persuratan', hiddenInSidebar: true },
  { title: 'Laporan Arsip Surat', path: '/anggaran/laporan-surat', icon: 'BookOpen', roles: ['ADMIN', 'STAFF'], group: 'Persuratan', hiddenInSidebar: true },
  
  // --- CATATAN KHUSUS & PENELITIAN ---
  { title: 'Pengeluaran Penelitian', path: '/catatan-penelitian', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Catatan Khusus' },
  { title: 'Laporan Pengeluaran', path: '/catatan-penelitian/laporan', icon: 'BarChart4', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Catatan Khusus', hiddenInSidebar: true },

  // --- MASTER & PENGATURAN ---
  { title: 'Monitoring Aktivitas User', path: '/monitoring-user', icon: 'Activity', roles: ['ADMIN', 'MANAGER'], group: 'Master' },
  { title: 'Manajemen User', path: '/users', icon: 'Users', roles: ['ADMIN'], group: 'Master' },
  { title: 'Menu Akses', path: '/menus', icon: 'Menu', roles: ['ADMIN'], group: 'Master' },
  { title: 'Master Rekening', path: '/master-rekening', icon: 'BookOpen', roles: ['ADMIN', 'STAFF'], group: 'Master' },
  { title: 'Narrative Generator', path: '/gov-narrative', icon: 'MessageSquare', roles: ['ADMIN'], group: 'Master' },
  { title: 'Master Unit Kerja & PIC', path: '/gov-units', icon: 'Landmark', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Master' },
  { title: 'Master PIC & Email', path: '/gov-pics', icon: 'Users', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Master', hiddenInSidebar: true },
  { title: 'Pemetaan PIC -> Unit', path: '/gov-mapping', icon: 'Link', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Master', hiddenInSidebar: true },
  { title: 'Manajemen Unit', path: '/units', icon: 'Building2', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Master', hiddenInSidebar: true },
  { title: 'Data Referensi', path: '/references', icon: 'Database', roles: ['ADMIN'], group: 'Master' },
  { title: 'Pengaturan Form', path: '/admin/pengaturan-form', icon: 'Settings', roles: ['ADMIN'], group: 'Master' },
  { title: 'Standar UI / UX', path: '/design-system', icon: 'Palette', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Master' },
  { title: 'Panduan, SBU & Template', path: '/panduan-template', icon: 'BookOpen', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Master' },
  { title: 'Backup & Restore DB', path: '/backup', icon: 'Database', roles: ['ADMIN'], group: 'Master' },

  // --- ANGGARAN & RKAT ---
  { title: 'Portal Layanan Publik (Form & IKU)', path: '/anggaran/layanan-publik', icon: 'Sparkles', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran', 'GUEST'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Dashboard Pagu & Mutasi', path: '/tambah-pagu', icon: 'PieChart', roles: ['ADMIN', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT' },
  { title: 'Analisis Usulan Tambah Pagu', path: '/analisis', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Cek Perubahan RKAT', path: '/perubahan-rkat', icon: 'TrendingUp', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Sinkronisasi Pagu Finance', path: '/copas-pagu', icon: 'Database', roles: ['ADMIN', 'STAFF', 'Pemroses Anggaran', 'MANAGER'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Revisi RKAT', path: '/anggaran/mak', icon: 'ShieldCheck', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT' },
  { title: 'Pengajuan Perubahan RKAT', path: '/input-rkat', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Katalog & Pemetaan IKU', path: '/anggaran/iku', icon: 'Target', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran', 'GUEST'], group: 'Anggaran & RKAT' },
  { title: 'Pengajuan Revisi MAK Unit', path: '/input-mak', icon: 'FileEdit', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Revisi Terjadwal', path: '/anggaran/usulan', icon: 'Calendar', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Form Revisi Terjadwal', path: '/input-form', icon: 'FileText', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Input Tambah Pagu', path: '/tambah-pagu/tambah', icon: 'PlusCircle', roles: ['ADMIN', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Perbandingan dengan Finance', path: '/tambah-pagu/komparasi', icon: 'Scale', roles: ['ADMIN', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT', hiddenInSidebar: true },
  { title: 'Mutasi Pagu Keseluruhan', path: '/potret-mutasi-pagu', icon: 'PieChart', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'Anggaran & RKAT', hiddenInSidebar: true },

  // --- MANAJEMEN KEGIATAN ---
  { title: 'Timeline Kegiatan', path: '/timeline', icon: 'Calendar', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Manajemen Kegiatan' },
  { title: 'Catatan & Tugas Kerja', path: '/catatan-tugas', icon: 'ListTodo', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Manajemen Kegiatan' },
  { title: 'Riwayat Dokumen', path: '/arsip-kegiatan', icon: 'FolderTree', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Manajemen Kegiatan' },

  // --- MOCKUP ---
  { title: 'Approval RKAT', path: '/mockup/approval-rkat', icon: 'FileText', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'Mockup' },

  // --- RKA ---
  { title: 'RKA Penerimaan', path: '/rka/penerimaan', icon: 'Wallet', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'RKA' },
  { title: 'RKA Pengeluaran', path: '/rka/pengeluaran', icon: 'FileSpreadsheet', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'RKA' },
  { title: 'Penyesuaian Anggaran', path: '/rka/penyesuaian', icon: 'ArrowUpDown', roles: ['ADMIN', 'MANAGER', 'STAFF', 'Pemroses Anggaran'], group: 'RKA' },
  { title: 'Klasifikasi & Rules RKA', path: '/rka/rules', icon: 'Wand2', roles: ['ADMIN', 'MANAGER'], group: 'RKA' },
  { title: 'Rekap Laporan RKA', path: '/rka/laporan', icon: 'Layers', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'RKA' },
  { title: 'Komparasi Laporan', path: '/komparasi-laporan', icon: 'BarChart4', roles: ['ADMIN', 'MANAGER', 'STAFF'], group: 'RKA' },
];



'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  CheckCircle2,
  Zap,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Clock,
  ArrowUpRight,
  LayoutDashboard,
  TrendingUp,
  Search,
  Database,
  FileEdit,
  CheckCircle,
  Layers,
  Star,
  X,
  Check,
  SlidersHorizontal,
  FileSpreadsheet,
  Target,
  FolderTree,
  LayoutGrid,
  List,
  Wallet,
} from 'lucide-react';
import {
  getFavoriteUserKey,
  loadUserFavorites,
  saveUserFavorites,
  toggleUserFavorite,
} from '@/lib/userFavorites';
import {
  getRecentMenus,
  clearRecentMenus,
  formatRelativeTimeId,
  type RecentMenuItem,
} from '@/lib/recentMenus';
import { cn } from '@/lib/utils';
import { menuList } from '@/lib/mock-db';
import { fetchAuthUser, getCachedAuthUser } from '@/lib/authCache';
import { isPathAllowed } from '@/lib/menuAccess';
import {
  getMenuIcon,
  getGroupMeta,
  WORKSPACE_CATEGORIES,
} from '@/lib/menuConfig';

export default function PremiumDashboard() {
  const cachedAuth = getCachedAuthUser();

  const [userName, setUserName] = useState<string>(() => {
    if (cachedAuth?.email) return cachedAuth.email.split('@')[0];
    return '';
  });
  const [userRole, setUserRole] = useState<string>(() => cachedAuth?.role || 'USER');
  const [allowedPaths, setAllowedPaths] = useState<string[]>(() => cachedAuth?.allowedPaths || ['/']);
  const [loading, setLoading] = useState<boolean>(() => !cachedAuth);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeWorkspace, setActiveWorkspace] = useState<string>('ALL');
  const [catalogView, setCatalogView] = useState<'grid' | 'compact'>('grid');

  // Real-time Cross-Module KPI Analytics State
  const [analisisStats, setAnalisisStats] = useState({
    total: 0,
    menunggu: 0,
    disetujui: 0,
    nominalDisetujui: 0,
    revisi: 0,
    loading: true,
  });

  const [makStats, setMakStats] = useState({
    total: 0,
    pending: 0,
    selesai: 0,
    loading: true,
  });

  const [ikuStats, setIkuStats] = useState({
    totalKegiatan: 0,
    totalAnggaran: 0,
    totalRealisasi: 0,
    persenRealisasi: 0,
    loading: true,
  });

  const [recentMenus, setRecentMenus] = useState<RecentMenuItem[]>([]);

  useEffect(() => {
    let active = true;
    const fetchCrossModuleStats = async () => {
      const [analisisRes, makRes, ikuRes] = await Promise.allSettled([
        supabase
          .from('app_analisis_utama')
          .select('id_analisis, keputusan, nominal_disetujui, total_anggaran'),
        supabase.from('mak_submissions').select('id, status'),
        fetch('/api/iku?tahun=2026&mode=grouped').then((r) => (r.ok ? r.json() : null)),
      ]);

      if (!active) return;

      // 1. Analisis Tambah Pagu
      if (analisisRes.status === 'fulfilled' && !analisisRes.value.error && analisisRes.value.data) {
        const data = analisisRes.value.data;
        const total = data.length;
        const disetujui = data.filter((d) =>
          (d.keputusan || '').toLowerCase().includes('setuju')
        ).length;
        const menunggu = data.filter((d) => {
          const k = (d.keputusan || '').toLowerCase();
          return !k || k.includes('proses') || k.includes('diajukan') || k.includes('telaah');
        }).length;
        const revisi = data.filter((d) => {
          const k = (d.keputusan || '').toLowerCase();
          return k.includes('tolak') || k.includes('revisi');
        }).length;
        const sumDisetujui = data
          .filter((d) => (d.keputusan || '').toLowerCase().includes('setuju'))
          .reduce((acc, curr) => {
            const val = Number(curr.nominal_disetujui || curr.total_anggaran || 0);
            return acc + (isNaN(val) ? 0 : val);
          }, 0);

        setAnalisisStats({
          total,
          menunggu,
          disetujui,
          nominalDisetujui: sumDisetujui,
          revisi,
          loading: false,
        });
      } else {
        setAnalisisStats((prev) => ({ ...prev, loading: false }));
      }

      // 2. Pengajuan Revisi MAK & RKAT Publik
      if (makRes.status === 'fulfilled' && !makRes.value.error && makRes.value.data) {
        const rows = makRes.value.data;
        const selesai = rows.filter((r) => (r.status || '').toLowerCase() === 'selesai').length;
        setMakStats({
          total: rows.length,
          pending: rows.length - selesai,
          selesai,
          loading: false,
        });
      } else {
        setMakStats((prev) => ({ ...prev, loading: false }));
      }

      // 3. Pemetaan & Serapan IKU 2026
      if (ikuRes.status === 'fulfilled' && ikuRes.value?.success) {
        const j = ikuRes.value;
        setIkuStats({
          totalKegiatan: Number(j.totalMatchedRows || 0),
          totalAnggaran: Number(j.summary?.totalAnggaran || 0),
          totalRealisasi: Number(j.summary?.totalRealisasi || 0),
          persenRealisasi: Number(j.summary?.persenRealisasi || 0),
          loading: false,
        });
      } else {
        setIkuStats((prev) => ({ ...prev, loading: false }));
      }
    };

    fetchCrossModuleStats();
    return () => {
      active = false;
    };
  }, []);

  const formatShortRp = (num: number) => {
    if (num >= 1_000_000_000_000) return (num / 1_000_000_000_000).toFixed(2) + ' T';
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' M';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + ' Jt';
    return new Intl.NumberFormat('id-ID').format(num);
  };

  // State untuk Menu Favorit Personal Pengguna
  const [userKey, setUserKey] = useState('guest_user');
  const [favoritePaths, setFavoritePaths] = useState<string[]>([]);
  const [isFavModalOpen, setIsFavModalOpen] = useState(false);
  const [favModalSearch, setFavModalSearch] = useState('');
  const [tempFavs, setTempFavs] = useState<string[]>([]);
  const [isSavingFavs, setIsSavingFavs] = useState(false);
  const [favSuccessMsg, setFavSuccessMsg] = useState('');

  // Sinkronisasi event update favorit & aktivitas terakhir antar komponen
  useEffect(() => {
    const handleFavUpdate = (e: any) => {
      if (e.detail && (!userKey || e.detail.userKey === userKey)) {
        setFavoritePaths(e.detail.favorites || []);
      }
    };
    const handleRecentUpdate = (e: any) => {
      if (e.detail && (!userKey || e.detail.userKey === userKey)) {
        setRecentMenus(e.detail.items || []);
      }
    };
    window.addEventListener('app_favorites_updated', handleFavUpdate);
    window.addEventListener('app_recent_menus_updated', handleRecentUpdate);
    return () => {
      window.removeEventListener('app_favorites_updated', handleFavUpdate);
      window.removeEventListener('app_recent_menus_updated', handleRecentUpdate);
    };
  }, [userKey]);

  // Clock (Hydration-safe)
  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch User & Role Permissions via Shared Auth Cache (Instant 0ms flicker)
  useEffect(() => {
    let active = true;
    const initUser = async () => {
      try {
        const auth = getCachedAuthUser() || (await fetchAuthUser());
        if (!auth || !active) {
          setLoading(false);
          return;
        }

        setUserRole(auth.role);
        setAllowedPaths(auth.allowedPaths);

        const key = getFavoriteUserKey({ id: auth.userId, email: auth.email });
        setUserKey(key);
        setRecentMenus(getRecentMenus(key));
        loadUserFavorites(key).then((favs) => {
          if (active) setFavoritePaths(favs);
        });

        let displayName = auth.email ? auth.email.split('@')[0] : 'Pengguna';
        setUserName(displayName);
        setLoading(false);

        // Background fetch nama lengkap dari app_users tanpa menahan render
        if (auth.email) {
          const { data: profile } = await supabase
            .from('app_users')
            .select('name')
            .eq('email', auth.email)
            .maybeSingle();
          if (profile?.name && active) {
            setUserName(profile.name);
          }
        }
      } catch {
        if (active) setLoading(false);
      }
    };
    initUser();
    return () => {
      active = false;
    };
  }, []);

  const getGreeting = () => {
    const hours = (currentTime || new Date()).getHours();
    if (hours < 11) return 'Selamat Pagi';
    if (hours < 15) return 'Selamat Siang';
    if (hours < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const isAdmin =
    userRole.toLowerCase() === 'admin' || userRole.toLowerCase() === 'administrator';

  const canAccessPath = (path: string) => {
    if (isAdmin) return true;
    return isPathAllowed(allowedPaths, path);
  };

  // Handler Modal Pengaturan Favorit
  const openFavoriteModal = () => {
    setTempFavs([...favoritePaths]);
    setFavModalSearch('');
    setFavSuccessMsg('');
    setIsFavModalOpen(true);
  };

  const toggleTempFav = (path: string) => {
    setTempFavs((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const selectAllFilteredTempFavs = (pathsToSelect: string[]) => {
    setTempFavs((prev) => Array.from(new Set([...prev, ...pathsToSelect])));
  };

  const clearAllTempFavs = () => {
    setTempFavs([]);
  };

  const handleSaveFavorites = async () => {
    setIsSavingFavs(true);
    try {
      await saveUserFavorites(userKey, tempFavs);
      setFavoritePaths(tempFavs);
      setFavSuccessMsg('Menu favorit berhasil disimpan!');
      setTimeout(() => {
        setIsFavModalOpen(false);
        setFavSuccessMsg('');
      }, 600);
    } catch (err) {
      console.error('Gagal menyimpan menu favorit:', err);
    } finally {
      setIsSavingFavs(false);
    }
  };

  const handleQuickToggleFavorite = async (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleUserFavorite(userKey, path);
    setFavoritePaths(res.newFavorites);
  };

  // Filter accessible menus
  const accessibleMenus = useMemo(() => {
    return menuList.filter((item) => isAdmin || allowedPaths.includes(item.path));
  }, [isAdmin, allowedPaths]);

  // Group accessible menus & urutkan seragam sesuai GROUP_META.order
  const groupedAccessible = useMemo(() => {
    const groups: Record<string, typeof menuList> = {};
    accessibleMenus.forEach((item) => {
      const g = item.group || 'Lainnya';
      if (!groups[g]) groups[g] = [];
      groups[g].push(item);
    });

    const ordered: Record<string, typeof menuList> = {};
    Object.keys(groups)
      .sort((a, b) => getGroupMeta(a).order - getGroupMeta(b).order)
      .forEach((k) => {
        ordered[k] = groups[k];
      });
    return ordered;
  }, [accessibleMenus]);

  // Workspace tabs yang disesuaikan dengan hak akses user
  const workspaceTabs = useMemo(() => {
    return WORKSPACE_CATEGORIES.map((ws) => {
      const count =
        ws.id === 'ALL'
          ? accessibleMenus.length
          : ws.groups.reduce((sum, g) => sum + (groupedAccessible[g]?.length || 0), 0);
      return { ...ws, count };
    }).filter((ws) => ws.id === 'ALL' || ws.count > 0);
  }, [accessibleMenus, groupedAccessible]);

  // Saring berdasarkan pencarian & tab workspace aktif
  const displayedGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeWs = WORKSPACE_CATEGORIES.find((w) => w.id === activeWorkspace);

    const result: Record<string, typeof menuList> = {};
    Object.entries(groupedAccessible).forEach(([groupName, items]) => {
      // Jika sedang tidak mengetik pencarian, patuhi filter tab workspace
      if (!q && activeWs && activeWs.id !== 'ALL' && !activeWs.groups.includes(groupName)) {
        return;
      }

      const matched = !q
        ? items
        : items.filter(
            (it) =>
              it.title.toLowerCase().includes(q) ||
              it.path.toLowerCase().includes(q) ||
              groupName.toLowerCase().includes(q)
          );

      if (matched.length > 0) {
        result[groupName] = matched;
      }
    });
    return result;
  }, [groupedAccessible, searchQuery, activeWorkspace]);

  // Pintasan Operasional Utama (Role-Aware & Seragam)
  const quickActions = useMemo(() => {
    const candidates = [
      {
        title: 'Analisis Tambah Pagu',
        desc: 'Evaluasi usulan unit, posisi pagu, ringkasan AI & draft surat balasan.',
        path: '/analisis',
        cta: 'Buka Analisis',
        icon: FileSpreadsheet,
        accent: 'indigo',
        badge: !analisisStats.loading && analisisStats.menunggu > 0 ? `${analisisStats.menunggu} Antrean` : undefined,
      },
      {
        title: 'Katalog & Pemetaan IKU',
        desc: 'Distribusi kegiatan RKAT per IKU, pagu, realisasi & rincian per unit.',
        path: '/anggaran/iku',
        cta: 'Buka Peta IKU',
        icon: Target,
        accent: 'blue',
        badge: 'TA 2026',
      },
      {
        title: 'RKA Pengeluaran',
        desc: 'Perencanaan RKA pengeluaran, penyesuaian anggaran & komparasi versi.',
        path: '/rka/pengeluaran',
        cta: 'Kelola RKA',
        icon: FolderTree,
        accent: 'amber',
      },
      {
        title: 'Cek Perubahan RKAT',
        desc: 'Deteksi otomatis selisih volume, satuan, dan nominal dari Excel RKAT.',
        path: '/perubahan-rkat',
        cta: 'Cek Selisih',
        icon: TrendingUp,
        accent: 'emerald',
      },
      {
        title: 'Sinkronisasi Pagu Finance',
        desc: 'Zona copas cepat tabel pagu Finance dengan pemetaan kolom otomatis.',
        path: '/copas-pagu',
        cta: 'Impor Pagu',
        icon: Database,
        accent: 'purple',
      },
      // Fallback shortcuts untuk pengguna modul Masjid
      {
        title: 'Dashboard Masjid',
        desc: 'Ringkasan saldo kas, mutasi penerimaan & pengeluaran Masjid Kampus.',
        path: '/dashboard',
        cta: 'Buka Dashboard',
        icon: Wallet,
        accent: 'emerald',
      },
      {
        title: 'Verifikasi Kas Masjid',
        desc: 'Pemeriksaan bukti transaksi kas dan persetujuan pembukuan.',
        path: '/verifikasi',
        cta: 'Verifikasi',
        icon: CheckCircle,
        accent: 'blue',
      },
      {
        title: 'Input Pengajuan Revisi MAK',
        desc: 'Formulir pengajuan revisi MAK dan tolakan verifikasi beserta lampiran.',
        path: '/input-mak',
        cta: 'Buat Pengajuan',
        icon: FileEdit,
        accent: 'purple',
      },
    ];

    return candidates.filter((item) => canAccessPath(item.path)).slice(0, 5);
  }, [isAdmin, allowedPaths, analisisStats]);

  const favoriteMenuItems = useMemo(() => {
    return accessibleMenus.filter((m) => favoritePaths.includes(m.path));
  }, [accessibleMenus, favoritePaths]);

  const totalGroupsCount = Object.keys(groupedAccessible).length;
  const totalFeaturesCount = accessibleMenus.length;

  const accentClasses: Record<
    string,
    { iconBox: string; hoverBorder: string; ctaText: string; badge: string }
  > = {
    indigo: {
      iconBox:
        'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 group-hover:bg-indigo-600 group-hover:text-white',
      hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-700',
      ctaText: 'text-indigo-600 dark:text-indigo-400',
      badge: 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    },
    blue: {
      iconBox:
        'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 group-hover:bg-blue-600 group-hover:text-white',
      hoverBorder: 'hover:border-blue-300 dark:hover:border-blue-700',
      ctaText: 'text-blue-600 dark:text-blue-400',
      badge: 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    },
    amber: {
      iconBox:
        'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 group-hover:bg-amber-500 group-hover:text-white',
      hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700',
      ctaText: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    },
    emerald: {
      iconBox:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 group-hover:bg-emerald-600 group-hover:text-white',
      hoverBorder: 'hover:border-emerald-300 dark:hover:border-emerald-700',
      ctaText: 'text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    },
    purple: {
      iconBox:
        'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 group-hover:bg-purple-600 group-hover:text-white',
      hoverBorder: 'hover:border-purple-300 dark:hover:border-purple-700',
      ctaText: 'text-purple-600 dark:text-purple-400',
      badge: 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    },
  };

  return (
    <div className="min-h-screen pb-20 space-y-6 max-w-7xl mx-auto">
      {/* ========================================================== */}
      {/* 1. COMPACT EXECUTIVE HERO & LIVE OPERATIONAL KPI STRIP      */}
      {/* ========================================================== */}
      <section className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 rounded-3xl p-6 md:p-8 overflow-hidden shadow-xl text-white border border-slate-800/90">
        {/* Ambient Glow */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          {/* Top Row: Greeting + Title on Left, Live WIB Clock on Right */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 border border-white/15 rounded-full text-indigo-200 text-xs font-bold backdrop-blur-md">
                  <Sparkles size={13} className="text-amber-400" />
                  <span>
                    {getGreeting()}, <strong className="text-white">{userName || 'Pengguna'}</strong>
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-500/20 border border-indigo-400/30 rounded-full text-indigo-200 text-[11px] font-bold">
                  <ShieldCheck size={13} className="text-indigo-300" />
                  <span className="uppercase tracking-wider">{userRole}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight leading-tight">
                Portal Kendali &amp;{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300">
                  Verifikasi Keuangan
                </span>
              </h1>
              <p className="text-slate-300/90 text-xs sm:text-sm font-medium leading-relaxed">
                Pusat kerja terpadu pengelolaan anggaran, RKA, pemetaan IKU, persuratan, dan verifikasi keuangan sesuai hak akses resmi akun Anda.
              </p>
            </div>

            {/* Live WIB Clock & Date Widget */}
            <div className="self-start lg:self-center bg-white/[0.06] border border-white/10 rounded-2xl px-4 py-3 backdrop-blur-md flex items-center gap-4 shrink-0">
              <div>
                <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">
                  Waktu Sistem (WIB)
                </p>
                <p className="font-mono font-black text-white text-lg sm:text-xl tracking-tight leading-snug">
                  {currentTime
                    ? currentTime.toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    : '--:--:--'}
                </p>
              </div>
              <div className="h-8 w-[1px] bg-white/15" />
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Hari &amp; Tanggal
                </p>
                <p className="font-bold text-slate-100 text-xs leading-snug mt-0.5">
                  {currentTime
                    ? currentTime.toLocaleDateString('id-ID', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Memuat...'}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Strip: 4 Uniform Cross-Module Live KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            {canAccessPath('/analisis') ? (
              <Link
                href="/analisis"
                className="bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-2xl p-3.5 transition-colors flex items-center gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-500/25 text-amber-300 flex items-center justify-center shrink-0">
                  <Clock size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Usulan Tambah Pagu
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight truncate">
                    {analisisStats.loading ? '...' : `${analisisStats.menunggu} Menunggu`}
                  </p>
                  <p className="text-[10.5px] text-amber-300 font-semibold truncate">
                    {analisisStats.total} total • Rp {formatShortRp(analisisStats.nominalDisetujui)} disetujui
                  </p>
                </div>
              </Link>
            ) : (
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/25 text-indigo-300 flex items-center justify-center shrink-0">
                  <Layers size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Akses Portal
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight">
                    {totalFeaturesCount} <span className="text-xs font-bold text-slate-300">Menu</span>
                  </p>
                  <p className="text-[10.5px] text-indigo-300 font-semibold truncate">
                    dalam {totalGroupsCount} grup modul
                  </p>
                </div>
              </div>
            )}

            {canAccessPath('/anggaran/mak') ? (
              <Link
                href="/anggaran/mak"
                className="bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-2xl p-3.5 transition-colors flex items-center gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-rose-500/25 text-rose-300 flex items-center justify-center shrink-0">
                  <FileEdit size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Revisi MAK &amp; RKAT
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight truncate">
                    {makStats.loading ? '...' : `${makStats.pending} Antrean`}
                  </p>
                  <p className="text-[10.5px] text-rose-300 font-semibold truncate">
                    {makStats.selesai} selesai dari {makStats.total} pengajuan
                  </p>
                </div>
              </Link>
            ) : (
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/25 text-amber-300 flex items-center justify-center shrink-0">
                  <Star size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Menu Favorit
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight">
                    {favoriteMenuItems.length} <span className="text-xs font-bold text-slate-300">Disematkan</span>
                  </p>
                  <p className="text-[10.5px] text-amber-300 font-semibold truncate">
                    Pintasan personal aktif
                  </p>
                </div>
              </div>
            )}

            {canAccessPath('/anggaran/iku') ? (
              <Link
                href="/anggaran/iku"
                className="bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-2xl p-3.5 transition-colors flex items-center gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                  <Target size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Serapan IKU 2026
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight truncate">
                    {ikuStats.loading ? '...' : `${ikuStats.persenRealisasi.toFixed(1)}%`}
                    {!ikuStats.loading && (
                      <span className="text-xs font-bold text-slate-300 ml-1.5">
                        ({ikuStats.totalKegiatan.toLocaleString('id-ID')} keg)
                      </span>
                    )}
                  </p>
                  <p className="text-[10.5px] text-emerald-300 font-semibold truncate">
                    {ikuStats.loading ? 'Memuat...' : `Rp ${formatShortRp(ikuStats.totalRealisasi)} / ${formatShortRp(ikuStats.totalAnggaran)}`}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    Status Sistem
                  </p>
                  <p className="text-sm sm:text-base font-black text-white leading-tight">
                    Optimal
                  </p>
                  <p className="text-[10.5px] text-emerald-300 font-semibold truncate">
                    Koneksi database aktif
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-2xl p-3.5 transition-colors flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/25 text-indigo-300 flex items-center justify-center shrink-0">
                <Layers size={19} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                  Akses Modul Anda
                </p>
                <p className="text-sm sm:text-base font-black text-white leading-tight">
                  {totalFeaturesCount} <span className="text-xs font-bold text-slate-300">Menu</span>
                </p>
                <p className="text-[10.5px] text-indigo-300 font-semibold truncate">
                  dalam {totalGroupsCount} grup • {favoriteMenuItems.length} favorit
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================== */}
      {/* 2. PINTASAN OPERASIONAL UTAMA (SERAGAM & ROLE-AWARE)       */}
      {/* ========================================================== */}
      {quickActions.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <Zap size={16} className="text-amber-500 fill-amber-500" />
                <span>Pintasan Kerja Utama</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Akses 1-klik ke alur kerja operasional yang paling sering digunakan
              </p>
            </div>
            <span className="hidden sm:inline-flex text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 px-2.5 py-0.5 rounded-full">
              Tahun Anggaran 2026
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              const st = accentClasses[qa.accent] || accentClasses.indigo;

              return (
                <Link
                  key={qa.path}
                  href={qa.path}
                  className={cn(
                    'group bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between',
                    st.hoverBorder
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center transition-colors shadow-2xs',
                          st.iconBox
                        )}
                      >
                        <Icon size={18} />
                      </div>
                      {qa.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                            st.badge
                          )}
                        >
                          {qa.badge}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug">
                        {qa.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2">
                        {qa.desc}
                      </p>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold',
                      st.ctaText
                    )}
                  >
                    <span>{qa.cta}</span>
                    <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ========================================================== */}
      {/* 2.5. AKTIVITAS TERAKHIR SAYA (LANJUTKAN PEKERJAAN CEPAT)   */}
      {/* ========================================================== */}
      {recentMenus.length > 0 && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-4 py-3.5 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Terakhir Dibuka
              </h2>
              <span className="text-[10px] font-bold text-slate-400">
                ({recentMenus.length} menu)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearRecentMenus(userKey);
                setRecentMenus([]);
              }}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              Bersihkan Riwayat
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 custom-scrollbar">
            {recentMenus
              .filter((r) => canAccessPath(r.path))
              .map((rec) => {
                const RecIcon = getMenuIcon(rec.icon);
                const meta = getGroupMeta(rec.group);
                return (
                  <Link
                    key={`recent-${rec.path}`}
                    href={rec.path}
                    className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50/90 hover:bg-indigo-50/80 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all shrink-0 group"
                  >
                    <div
                      className={`w-7 h-7 rounded-lg bg-gradient-to-br ${meta.gradient} text-white flex items-center justify-center shrink-0`}
                    >
                      <RecIcon size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 whitespace-nowrap leading-tight">
                        {rec.title}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                        {rec.group} • {formatRelativeTimeId(rec.visitedAt)}
                      </p>
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      )}

      {/* ========================================================== */}
      {/* 3. MENU FAVORIT SAYA (COMPACT & SERAGAM DENGAN SIDEBAR)    */}
      {/* ========================================================== */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl md:rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Star size={18} className="fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight">
                  Menu Favorit Saya
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 text-[10.5px] font-bold">
                  {favoriteMenuItems.length} Disematkan
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Tersinkron otomatis dengan bagian Favorit di Sidebar kiri Anda
              </p>
            </div>
          </div>

          <button
            onClick={openFavoriteModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-200 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95"
          >
            <SlidersHorizontal size={13.5} className="text-indigo-600 dark:text-indigo-400" />
            <span>Atur Favorit</span>
          </button>
        </div>

        {favoriteMenuItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
            {favoriteMenuItems.map((favItem) => {
              const FavIcon = getMenuIcon(favItem.icon);
              const meta = getGroupMeta(favItem.group);

              return (
                <Link
                  key={`card-fav-${favItem.path}`}
                  href={favItem.path}
                  className="group bg-slate-50/70 hover:bg-white dark:bg-slate-800/50 dark:hover:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-600 p-3.5 shadow-2xs hover:shadow-md transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${meta.gradient} text-white flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform`}
                    >
                      <FavIcon size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate transition-colors">
                        {favItem.title}
                      </h3>
                      <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {favItem.group || 'Umum'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleQuickToggleFavorite(e, favItem.path)}
                    title="Lepas dari Favorit"
                    className="p-1.5 text-amber-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors shrink-0 cursor-pointer"
                  >
                    <Star size={14} className="fill-current" />
                  </button>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl px-4 py-3 border border-dashed border-slate-200 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium text-center sm:text-left">
              Belum ada menu favorit yang disematkan. Klik ikon bintang <Star size={12} className="inline text-amber-500 fill-amber-400 mx-0.5" /> pada daftar menu di bawah atau di Sidebar untuk menyematkan pintasan.
            </p>
            <button
              onClick={openFavoriteModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all shrink-0 cursor-pointer"
            >
              <Star size={12.5} className="fill-amber-300 text-amber-300" />
              <span>Pilih Menu Favorit</span>
            </button>
          </div>
        )}
      </section>

      {/* ========================================================== */}
      {/* 4. KATALOG MODUL & MENU (INTEGRATED TABS + SEARCH + GRID)  */}
      {/* ========================================================== */}
      <section id="katalog-menu-section" className="space-y-4">
        {/* Sticky-friendly Filter & Workspace Toolbar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl md:rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <Layers size={17} className="text-indigo-600 dark:text-indigo-400" />
                <span>Katalog Modul &amp; Ruang Kerja Portal</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Saring berdasarkan kategori ruang kerja atau ketik nama fitur untuk membuka halaman
              </p>
            </div>

            {/* Search Input & View Toggle */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-68">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari fitur, modul, atau path..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-8 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title="Hapus pencarian"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* View Mode Switcher (Grid Modul vs Daftar Kompak) */}
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setCatalogView('grid')}
                  className={cn(
                    'p-1.5 rounded-lg transition-all cursor-pointer',
                    catalogView === 'grid'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  )}
                  title="Tampilan Kartu Grup Modul"
                >
                  <LayoutGrid size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogView('compact')}
                  className={cn(
                    'p-1.5 rounded-lg transition-all cursor-pointer',
                    catalogView === 'compact'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  )}
                  title="Tampilan Daftar Menu Kompak"
                >
                  <List size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Workspace Filter Pill Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
            {workspaceTabs.map((ws) => {
              const WsIcon = ws.icon;
              const isActive = activeWorkspace === ws.id && !searchQuery.trim();
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setActiveWorkspace(ws.id);
                    setSearchQuery('');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all shrink-0 cursor-pointer',
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-200 dark:shadow-none'
                      : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-indigo-50/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-slate-700 hover:border-indigo-200'
                  )}
                >
                  <WsIcon size={13.5} className={isActive ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'} />
                  <span>{ws.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.2 rounded-full text-[10px] font-black',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {ws.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Catalog Content */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-3 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Memuat katalog modul akses Anda...
            </span>
          </div>
        ) : Object.keys(displayedGroups).length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 border border-slate-200/80 dark:border-slate-800 text-center space-y-3 shadow-2xs">
            <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
              <Search size={26} />
            </div>
            <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
              Menu Tidak Ditemukan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Tidak ditemukan menu atau modul yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveWorkspace('ALL');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-800 cursor-pointer"
            >
              Tampilkan Semua Modul
            </button>
          </div>
        ) : catalogView === 'grid' ? (
          /* VIEW 1: UNIFORM MODULE GROUP CARDS WITH CLEAN SCANNABLE MENU ROWS */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Object.entries(displayedGroups).map(([groupName, items]) => {
              const meta = getGroupMeta(groupName);
              const GroupIcon = meta.icon;

              return (
                <div
                  key={groupName}
                  className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden hover:border-indigo-300/80 dark:hover:border-indigo-700/80"
                >
                  <div className="p-5 space-y-4">
                    {/* Group Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${meta.gradient} text-white flex items-center justify-center shadow-sm shrink-0`}
                        >
                          <GroupIcon size={21} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight truncate">
                            {groupName}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium line-clamp-1">
                            {meta.description}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${meta.softBg} ${meta.softText} ${meta.softBorder}`}
                      >
                        {items.length} Menu
                      </span>
                    </div>

                    {/* Scannable Menu List inside Card */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 max-h-72 overflow-y-auto pr-0.5 custom-scrollbar">
                      {items.map((subItem) => {
                        const SubIcon = getMenuIcon(subItem.icon);
                        const isFav = favoritePaths.includes(subItem.path);

                        return (
                          <Link
                            key={subItem.path}
                            href={subItem.path}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-indigo-50/70 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors group/row"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <SubIcon
                                size={15}
                                className="text-slate-400 dark:text-slate-500 group-hover/row:text-indigo-600 dark:group-hover/row:text-indigo-400 shrink-0 transition-colors"
                              />
                              <span className="text-xs font-bold truncate">{subItem.title}</span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleQuickToggleFavorite(e, subItem.path)}
                                title={isFav ? 'Lepas dari Favorit' : 'Sematkan ke Favorit'}
                                className={cn(
                                  'p-1 rounded-md transition-all cursor-pointer',
                                  isFav
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 opacity-0 group-hover/row:opacity-100'
                                )}
                              >
                                <Star size={12.5} className={isFav ? 'fill-current' : ''} />
                              </button>
                              <ArrowUpRight
                                size={13}
                                className="text-slate-300 dark:text-slate-600 group-hover/row:text-indigo-600 dark:group-hover/row:text-indigo-400 transition-colors"
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* VIEW 2: COMPACT FLAT DIRECTORY GRID FOR POWER USERS */
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-2xs space-y-5">
            {Object.entries(displayedGroups).map(([groupName, items]) => {
              const meta = getGroupMeta(groupName);
              return (
                <div key={`compact-${groupName}`} className="space-y-2.5">
                  <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    <span className={cn('w-2 h-2 rounded-full', meta.dotColor)} />
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {groupName}
                    </h3>
                    <span className="text-[10.5px] font-bold text-slate-400">({items.length})</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {items.map((item) => {
                      const ItemIcon = getMenuIcon(item.icon);
                      const isFav = favoritePaths.includes(item.path);
                      return (
                        <Link
                          key={`compact-item-${item.path}`}
                          href={item.path}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 hover:bg-indigo-50/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 hover:border-indigo-300 transition-all group/c"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemIcon
                              size={15.5}
                              className="text-indigo-600 dark:text-indigo-400 shrink-0"
                            />
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover/c:text-indigo-700 dark:group-hover/c:text-indigo-300 truncate">
                              {item.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleQuickToggleFavorite(e, item.path)}
                            className={cn(
                              'p-1 rounded-md shrink-0 cursor-pointer',
                              isFav
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 opacity-0 group-hover/c:opacity-100'
                            )}
                          >
                            <Star size={12.5} className={isFav ? 'fill-current' : ''} />
                          </button>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================== */}
      {/* 5. MODAL PENGATURAN MENU FAVORIT PERSONAL (DARK-MODE READY) */}
      {/* ========================================================== */}
      {isFavModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsFavModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[86vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Star size={19} className="fill-white" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight">
                    Atur Menu Favorit Personal
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Pilih menu pintasan untuk akun <strong className="text-slate-800 dark:text-slate-200">{userName || 'Anda'}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsFavModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                title="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {/* Search & Bulk Selection Controls */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama menu atau grup modul..."
                  value={favModalSearch}
                  onChange={(e) => setFavModalSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-bold">
                    {tempFavs.length} Dipilih
                  </span>
                  <span className="text-xs text-slate-400">
                    dari {accessibleMenus.length} menu
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const filtered = accessibleMenus
                        .filter(
                          (m) =>
                            !favModalSearch ||
                            m.title.toLowerCase().includes(favModalSearch.toLowerCase()) ||
                            (m.group && m.group.toLowerCase().includes(favModalSearch.toLowerCase()))
                        )
                        .map((m) => m.path);
                      selectAllFilteredTempFavs(filtered);
                    }}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    Pilih Hasil Pencarian
                  </button>

                  <button
                    type="button"
                    onClick={clearAllTempFavs}
                    className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable List of Menus */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 custom-scrollbar max-h-[48vh]">
              {Object.entries(groupedAccessible)
                .map(([groupName, items]) => {
                  const filtered = items.filter(
                    (m) =>
                      !favModalSearch ||
                      m.title.toLowerCase().includes(favModalSearch.toLowerCase()) ||
                      groupName.toLowerCase().includes(favModalSearch.toLowerCase()) ||
                      m.path.toLowerCase().includes(favModalSearch.toLowerCase())
                  );
                  return [groupName, filtered] as const;
                })
                .filter(([, items]) => items.length > 0)
                .map(([groupName, items]) => {
                  const meta = getGroupMeta(groupName);
                  return (
                    <div key={groupName} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className={cn('w-2 h-2 rounded-full', meta.dotColor)} />
                        <h4 className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          {groupName}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-bold">({items.length})</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {items.map((item) => {
                          const isSelected = tempFavs.includes(item.path);
                          const ItemIcon = getMenuIcon(item.icon);

                          return (
                            <div
                              key={item.path}
                              onClick={() => toggleTempFav(item.path)}
                              className={cn(
                                'p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer select-none',
                                isSelected
                                  ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700'
                                  : 'bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={cn(
                                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                                    isSelected
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                                  )}
                                >
                                  <ItemIcon size={15} />
                                </div>
                                <div className="min-w-0">
                                  <p
                                    className={cn(
                                      'text-xs truncate',
                                      isSelected
                                        ? 'text-indigo-950 dark:text-indigo-200 font-black'
                                        : 'text-slate-800 dark:text-slate-200 font-bold'
                                    )}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="text-[10px] font-mono text-slate-400 truncate">
                                    {item.path}
                                  </p>
                                </div>
                              </div>

                              <div
                                className={cn(
                                  'w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors',
                                  isSelected
                                    ? 'bg-indigo-600 text-white'
                                    : 'border border-slate-300 dark:border-slate-600 text-transparent'
                                )}
                              >
                                <Check size={12.5} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-center justify-between gap-3">
              <div>
                {favSuccessMsg && (
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle size={14} />
                    <span>{favSuccessMsg}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFavModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
                >
                  Batal
                </button>

                <button
                  type="button"
                  onClick={handleSaveFavorites}
                  disabled={isSavingFavs}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSavingFavs ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>Simpan Favorit</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

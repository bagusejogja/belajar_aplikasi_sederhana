'use client';

import Sidebar from '@/components/Sidebar';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  Menu,
  Loader2,
  ShieldAlert,
  ArrowLeft,
  Home,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  Target,
  Activity,
  BookOpen,
  Palette,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { logActivity } from '@/lib/activityLogger';
import CommandPalette from '@/components/shared/CommandPalette';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { fetchAuthUser, getCachedAuthUser, clearAuthCache } from '@/lib/authCache';
import { isPathAllowed } from '@/lib/menuAccess';
import { resolveRouteMeta, getGroupMeta } from '@/lib/menuConfig';
import { getFavoriteUserKey } from '@/lib/userFavorites';
import { recordRecentMenu } from '@/lib/recentMenus';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => !getCachedAuthUser());
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [pendingAnalisisCount, setPendingAnalisisCount] = useState<number>(0);
  const [pendingMakCount, setPendingMakCount] = useState<number>(0);

  const notifRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const lastLoggedPath = useRef<string>('');

  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [userRole, setUserRole] = useState<string>(() => {
    const cached = getCachedAuthUser();
    if (cached) return cached.role;
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('user_role') || '';
    }
    return '';
  });

  useEffect(() => {
    const savedCollapsed = localStorage.getItem('sidebar_collapsed');
    if (savedCollapsed === 'true') {
      setIsSidebarCollapsed(true);
    }
  }, []);

  const handleToggleCollapsed = (val?: boolean | ((prev: boolean) => boolean)) => {
    setIsSidebarCollapsed((prev) => {
      const next = typeof val === 'function' ? val(prev) : typeof val === 'boolean' ? val : !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  // Global Ctrl + K listener for Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close notification popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lightweight background check for pending usulan & MAK count (for notification indicator)
  useEffect(() => {
    let active = true;
    const loadPendingCount = async () => {
      try {
        const [analisisRes, makRes] = await Promise.allSettled([
          supabase.from('app_analisis_utama').select('keputusan'),
          supabase.from('mak_submissions').select('status'),
        ]);

        if (!active) return;

        if (analisisRes.status === 'fulfilled' && !analisisRes.value.error && analisisRes.value.data) {
          const waiting = analisisRes.value.data.filter((d) => {
            const k = (d.keputusan || '').toLowerCase();
            return !k || k.includes('proses') || k.includes('diajukan') || k.includes('telaah');
          }).length;
          setPendingAnalisisCount(waiting);
        }

        if (makRes.status === 'fulfilled' && !makRes.value.error && makRes.value.data) {
          const waitingMak = makRes.value.data.filter((d) => {
            const st = (d.status || '').toLowerCase();
            return st !== 'selesai';
          }).length;
          setPendingMakCount(waitingMak);
        }
      } catch {
        // silent fallback
      }
    };
    loadPendingCount();
    return () => {
      active = false;
    };
  }, []);

  const routeMeta = resolveRouteMeta(pathname);
  const groupTheme = getGroupMeta(routeMeta.group);
  const GroupBadgeIcon = groupTheme.icon;

  // 1. Initial Authentication & Role Fetching (Only runs once on mount)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash && window.location.hash.includes('type=recovery')) {
      router.push('/reset-password' + window.location.hash);
      return;
    }

    let isMounted = true;

    const initAuth = async () => {
      if (pathname.startsWith('/analisis/presentasi/')) {
        const cached = getCachedAuthUser();
        if (cached && isMounted) {
          setUserRole(cached.role);
        }
        setIsAuthChecking(false);
        return;
      }

      const user = await fetchAuthUser();
      if (!user) {
        router.push('/login');
        return;
      }

      if (isMounted) {
        setUserRole(user.role);
        setIsAuthChecking(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.push('/reset-password');
        return;
      }
      if (!session) {
        clearAuthCache();
        if (!pathname.startsWith('/analisis/presentasi/')) {
          router.push('/login');
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [router, pathname]);

  // 2. Synchronous & Instant Route Authorization Check
  useEffect(() => {
    if (pathname.startsWith('/analisis/presentasi/')) {
      setIsUnauthorized(false);
      return;
    }

    if (pathname === '/' || pathname === '/dashboard') {
      setIsUnauthorized(false);
      return;
    }

    const cached = getCachedAuthUser();
    const currentRole = cached?.role || userRole;
    const roleLower = (currentRole || '').toLowerCase();

    if (roleLower === 'admin' || roleLower === 'administrator') {
      setIsUnauthorized(false);
    } else if (cached) {
      const isAllowed = isPathAllowed(cached.allowedPaths, pathname);
      setIsUnauthorized(!isAllowed);
    }

    if (lastLoggedPath.current !== pathname && cached) {
      lastLoggedPath.current = pathname;
      const meta = resolveRouteMeta(pathname);
      const uKey = getFavoriteUserKey({ id: cached.userId, email: cached.email });
      recordRecentMenu(uKey, pathname);
      void logActivity({
        action_type: 'PAGE_VIEW',
        action_title: `Membuka menu ${meta.title}`,
        path: pathname,
        user_email: cached.email,
        user_role: cached.role,
        details: { page_title: meta.title, module_group: meta.group },
      });
    }
  }, [pathname, userRole]);

  if (isAuthChecking) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 size={44} className="animate-spin text-indigo-600 mb-3.5" />
        <p className="font-bold text-sm text-slate-600 dark:text-slate-400">Memverifikasi sesi keamanan...</p>
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
        <div className="bg-white dark:bg-slate-900 p-8 md:p-10 rounded-3xl shadow-xl border border-rose-100 dark:border-rose-900/50 max-w-lg space-y-4">
          <div className="bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto border border-rose-100 dark:border-rose-900/50">
            <ShieldAlert size={36} />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">Akses Dibatasi</h2>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                Peran Akun: {userRole || 'Staff/Unit'}
              </span>
            </div>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-medium leading-relaxed">
            Akun Anda belum memiliki hak akses ke halaman{' '}
            <code className="bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded font-mono font-bold text-xs">
              {pathname}
            </code>
            . Hubungi Administrator apabila Anda memerlukan akses modul ini.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-3">
            <button
              onClick={() => {
                setIsUnauthorized(false);
                router.back();
              }}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <ArrowLeft size={14} />
              <span>Kembali</span>
            </button>
            <button
              onClick={() => {
                setIsUnauthorized(false);
                router.push('/');
              }}
              className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-all shadow-md shadow-indigo-200 dark:shadow-none flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Home size={14} />
              <span>Ke Beranda Portal</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Tampilan mandiri untuk Lembar Presentasi Web (tanpa sidebar admin)
  if (pathname.startsWith('/analisis/presentasi/')) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans">
        {children}
      </div>
    );
  }

  const isHome = pathname === '/';

  return (
    <div className="flex h-screen bg-slate-50/70 dark:bg-slate-950 text-slate-800 dark:text-slate-100 overflow-hidden font-sans print:overflow-visible print:bg-white transition-colors duration-200">
      <div className="print:hidden">
        <Sidebar
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={handleToggleCollapsed}
        />
      </div>

      <div
        className={`flex-1 flex flex-col ${
          isSidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        } w-full h-full overflow-y-auto overflow-x-hidden transition-all duration-300 print:ml-0 print:overflow-visible print:h-auto print:block`}
      >
        {/* UNIFORM STICKY TOPBAR ACROSS ALL MENUS */}
        <header className="flex items-center justify-between gap-3 px-4 py-2.5 md:px-6 lg:px-8 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 shadow-2xs print:hidden transition-colors">
          {/* Kiri: Hamburger + Uniform Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-xl transition-all shrink-0 cursor-pointer"
              aria-label="Buka Navigasi"
            >
              <Menu size={20} />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-xs">
              <Link
                href="/"
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors shrink-0 ${
                  isHome
                    ? 'font-black text-slate-900 dark:text-slate-100 bg-slate-100/80 dark:bg-slate-800'
                    : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                }`}
                title="Beranda Portal"
              >
                <Home size={13.5} className={isHome ? 'text-indigo-600 dark:text-indigo-400' : ''} />
                <span className={isHome ? 'inline' : 'hidden sm:inline'}>Beranda</span>
              </Link>

              {!isHome ? (
                <>
                  <ChevronRight size={13} className="text-slate-300 dark:text-slate-600 shrink-0" />
                  <span
                    className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border shrink-0 ${groupTheme.softBg} ${groupTheme.softText} ${groupTheme.softBorder}`}
                  >
                    <GroupBadgeIcon size={11} />
                    <span>{routeMeta.group}</span>
                  </span>
                  <ChevronRight size={13} className="hidden md:inline text-slate-300 dark:text-slate-600 shrink-0" />
                  <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight truncate">
                    {routeMeta.title}
                  </h1>
                </>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Sistem Terkoneksi</span>
                </span>
              )}
            </nav>
          </div>

          {/* Kanan: Global Search (Ctrl+K), Layanan Publik, Theme, Pusat Status */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Command Palette Trigger Button (Ctrl + K) */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-slate-100/90 hover:bg-slate-200/80 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white rounded-xl text-xs font-medium border border-slate-200/80 dark:border-slate-700 transition-all cursor-pointer shadow-2xs group"
              title="Pencarian Cepat Menu, Nomor Surat & Data (Ctrl+K)"
            >
              <Search size={13.5} className="text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
              <span className="hidden md:inline font-semibold">Cari menu, surat &amp; data...</span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9.5px] font-mono font-bold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 rounded border border-slate-200 dark:border-slate-700 shadow-2xs">
                Ctrl+K
              </kbd>
            </button>

            {/* Quick Link to Public Service Portal (/layanan-publik) */}
            <Link
              href="/layanan-publik"
              target="_blank"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50/90 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 rounded-xl text-[11px] font-bold transition-all shadow-2xs"
              title="Buka Portal Layanan Publik (Form Pengajuan & Katalog IKU)"
            >
              <span>Portal Publik</span>
              <ExternalLink size={11.5} />
            </Link>

            {/* Theme Toggle (Dark / Light Mode) */}
            <ThemeToggle />

            {/* Interactive Status & Quick Shortcut Bell Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className="relative p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all shadow-2xs cursor-pointer"
                title="Pusat Informasi & Pintasan Cepat"
              >
                <Bell size={16} />
                {(pendingAnalisisCount + pendingMakCount) > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border border-white dark:border-slate-900 shadow-xs">
                    {(pendingAnalisisCount + pendingMakCount) > 99 ? '99+' : (pendingAnalisisCount + pendingMakCount)}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                    <div>
                      <p className="text-xs font-black text-slate-900 dark:text-slate-100">Pusat Status &amp; Pintasan</p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Ringkasan antrean &amp; akses cepat</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200/70 dark:border-indigo-800">
                      {userRole || 'USER'}
                    </span>
                  </div>

                  <div className="p-2.5 space-y-1.5">
                    {/* Status Usulan Analisis */}
                    <Link
                      href="/analisis"
                      onClick={() => setIsNotifOpen(false)}
                      className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors border border-transparent hover:border-slate-200/70 dark:hover:border-slate-700"
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        pendingAnalisisCount > 0
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {pendingAnalisisCount > 0 ? <Clock size={16} /> : <CheckCircle2 size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {pendingAnalisisCount > 0
                            ? `${pendingAnalisisCount} Usulan Tambah Pagu`
                            : 'Antrean Analisis Terkendali'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {pendingAnalisisCount > 0
                            ? 'Dalam status proses/telaah. Klik untuk meninjau.'
                            : 'Buka modul Analisis Usulan Tambah Pagu.'}
                        </p>
                      </div>
                    </Link>

                    {/* Status Pengajuan Revisi MAK / RKAT Unit */}
                    <Link
                      href="/anggaran/mak"
                      onClick={() => setIsNotifOpen(false)}
                      className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors border border-transparent hover:border-slate-200/70 dark:hover:border-slate-700"
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        pendingMakCount > 0
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {pendingMakCount > 0 ? <FileSpreadsheet size={16} /> : <CheckCircle2 size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {pendingMakCount > 0
                            ? `${pendingMakCount} Revisi MAK / RKAT Unit`
                            : 'Pengajuan MAK Terproses'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {pendingMakCount > 0
                            ? 'Menunggu verifikasi & proses dari unit kerja.'
                            : 'Buka Monitoring Revisi MAK & RKAT.'}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/anggaran/iku"
                      onClick={() => setIsNotifOpen(false)}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Target size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Katalog &amp; Pemetaan IKU</p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">Distribusi kegiatan, pagu &amp; serapan unit</p>
                      </div>
                    </Link>

                    <Link
                      href="/panduan-template"
                      onClick={() => setIsNotifOpen(false)}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <BookOpen size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Panduan, SBU &amp; Template</p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">Dokumen rujukan &amp; format Excel standar</p>
                      </div>
                    </Link>

                    <Link
                      href="/design-system"
                      onClick={() => setIsNotifOpen(false)}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                        <Palette size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Standar UI / UX Portal</p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">Komponen baku &amp; panduan antarmuka</p>
                      </div>
                    </Link>
                  </div>

                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                    <Link
                      href="/monitoring-user"
                      onClick={() => setIsNotifOpen(false)}
                      className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Activity size={12} />
                      <span>Log Aktivitas</span>
                    </Link>
                    <Link
                      href="/layanan-publik"
                      target="_blank"
                      onClick={() => setIsNotifOpen(false)}
                      className="font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 inline-flex items-center gap-1"
                    >
                      <span>Portal Publik</span>
                      <ExternalLink size={11} />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Global Command Palette Dialog */}
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
        />

        <main className="flex-1 p-3.5 md:p-5 lg:p-6 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

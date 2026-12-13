'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogOut,
  ChevronRight,
  ShieldCheck,
  X,
  Search,
  ChevronDown,
  Star,
  ChevronsUp,
  ChevronsDown,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  getFavoriteUserKey,
  loadUserFavorites,
  toggleUserFavorite,
} from '@/lib/userFavorites';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { menuList } from '../lib/mock-db';
import { supabase } from '@/lib/supabase';
import { logActivity } from '@/lib/activityLogger';
import { fetchAuthUser, getCachedAuthUser, clearAuthCache } from '@/lib/authCache';
import { getMenuIcon, getGroupMeta } from '@/lib/menuConfig';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
  isCollapsed?: boolean;
  setIsCollapsed?: (val: boolean | ((prev: boolean) => boolean)) => void;
}

export default function Sidebar({
  isOpen,
  setIsOpen,
  isCollapsed = false,
  setIsCollapsed,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState('Viewer');
  const [allowedPaths, setAllowedPaths] = useState<string[]>(['/']);
  const [menuSearch, setMenuSearch] = useState('');
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  // State untuk Menu Favorit Personal Pengguna
  const [userKey, setUserKey] = useState('guest_user');
  const [favoritePaths, setFavoritePaths] = useState<string[]>([]);
  const [isFavoritesExpanded, setIsFavoritesExpanded] = useState(true);

  // Sinkronisasi event update favorit antar komponen
  useEffect(() => {
    const handleFavUpdate = (e: any) => {
      if (e.detail && (!userKey || e.detail.userKey === userKey)) {
        setFavoritePaths(e.detail.favorites || []);
      }
    };
    window.addEventListener('app_favorites_updated', handleFavUpdate);
    return () => window.removeEventListener('app_favorites_updated', handleFavUpdate);
  }, [userKey]);

  const handleToggleFavorite = async (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleUserFavorite(userKey, path);
    setFavoritePaths(res.newFavorites);
  };

  // Urutan grup seragam mengikuti GROUP_META.order
  const orderedGroups = useMemo(() => {
    const map: Record<string, typeof menuList> = {};
    menuList.forEach((item) => {
      const grp = item.group || 'Lainnya';
      if (!map[grp]) map[grp] = [];
      map[grp].push(item);
    });
    return Object.entries(map).sort(
      ([a], [b]) => getGroupMeta(a).order - getGroupMeta(b).order
    );
  }, []);

  const allGroupsList = useMemo(
    () => orderedGroups.map(([grp]) => grp),
    [orderedGroups]
  );

  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [isGroupsInitialized, setIsGroupsInitialized] = useState(false);

  useEffect(() => {
    if (!isGroupsInitialized) {
      const savedGroups = localStorage.getItem('sidebar_expanded_groups');
      if (savedGroups) {
        try {
          setExpandedGroups(JSON.parse(savedGroups));
        } catch {
          setExpandedGroups(allGroupsList);
        }
      } else {
        setExpandedGroups(allGroupsList);
      }
      setIsGroupsInitialized(true);
    }
  }, [isGroupsInitialized, allGroupsList]);

  const isPathActive = (itemPath: string) => {
    if (pathname === itemPath) return true;
    if (itemPath === '/anggaran/iku' && (pathname === '/anggaran/iku' || pathname === '/iku')) return true;
    if (itemPath === '/gov-units' && ['/gov-units', '/gov-pics', '/gov-mapping', '/units'].includes(pathname)) return true;
    if (itemPath === '/tambah-pagu' && ['/tambah-pagu', '/tambah-pagu/tambah', '/tambah-pagu/komparasi', '/potret-mutasi-pagu', '/analisis', '/perubahan-rkat', '/copas-pagu'].some((p) => pathname === p || pathname.startsWith(p + '/'))) return true;
    if (itemPath === '/review-anggaran' && ['/review-anggaran', '/review', '/review-anggaran/review', '/review-anggaran/unit-kerja', '/review-anggaran/admin', '/review-anggaran/rules'].some((p) => pathname === p || pathname.startsWith(p + '/'))) return true;
    if (itemPath === '/dokumen' && ['/dokumen', '/surat/tambah', '/surat/convert-ai', '/surat/editor-html', '/anggaran/laporan-surat'].some((p) => pathname === p || pathname.startsWith(p + '/'))) return true;
    if (itemPath === '/catatan-penelitian' && ['/catatan-penelitian', '/catatan-penelitian/laporan', '/catatan-penelitian/mutasi'].some((p) => pathname === p || pathname.startsWith(p + '/'))) return true;
    const hasExactOtherMenu = menuList.some((m) => !m.hiddenInSidebar && m.path === pathname);
    if (!hasExactOtherMenu && itemPath !== '/' && itemPath !== '/dashboard' && pathname.startsWith(itemPath + '/')) {
      return true;
    }
    return false;
  };

  // Pastikan grup yang sedang aktif otomatis terbuka saat berpindah halaman
  useEffect(() => {
    if (!isGroupsInitialized) return;
    const activeMenu = menuList.find((m) => !m.hiddenInSidebar && isPathActive(m.path));
    if (activeMenu?.group && !expandedGroups.includes(activeMenu.group)) {
      setExpandedGroups((prev) => [...prev, activeMenu.group!]);
    }
  }, [pathname, isGroupsInitialized]);

  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => {
      const next = prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group];
      localStorage.setItem('sidebar_expanded_groups', JSON.stringify(next));
      return next;
    });
  };

  const toggleAllGroups = () => {
    if (expandedGroups.length === 0) {
      setExpandedGroups(allGroupsList);
      localStorage.setItem('sidebar_expanded_groups', JSON.stringify(allGroupsList));
    } else {
      setExpandedGroups([]);
      localStorage.setItem('sidebar_expanded_groups', JSON.stringify([]));
    }
  };

  useEffect(() => {
    const getUserProfile = async () => {
      const cached = getCachedAuthUser();
      if (cached) {
        setUserEmail(cached.email);
        setUserRole(cached.role);
        setAllowedPaths(cached.allowedPaths);
        const key = getFavoriteUserKey({ id: cached.userId, email: cached.email });
        setUserKey(key);
        loadUserFavorites(key).then((favs) => setFavoritePaths(favs));
        return;
      }

      const user = await fetchAuthUser();
      if (user) {
        setUserEmail(user.email);
        setUserRole(user.role);
        setAllowedPaths(user.allowedPaths);
        const key = getFavoriteUserKey({ id: user.userId, email: user.email });
        setUserKey(key);
        loadUserFavorites(key).then((favs) => setFavoritePaths(favs));
      }
    };
    getUserProfile();
  }, []);

  const executeLogout = async () => {
    setConfirmingLogout(false);
    clearAuthCache();
    void logActivity({
      action_type: 'LOGOUT',
      action_title: 'Pengguna melakukan Logout',
      module: 'AUTH',
      path: '/login',
      user_email: userEmail,
      user_role: userRole,
    });
    await supabase.auth.signOut();
    router.push('/login');
  };

  const isAdmin = userRole.toLowerCase() === 'admin' || userRole.toLowerCase() === 'administrator';
  const cleanSearch = menuSearch.trim().toLowerCase();

  const favoriteItems = useMemo(() => {
    return menuList.filter((item) => {
      if (item.hiddenInSidebar) return false;
      if (userRole === 'Pending') return false;
      const hasAccess = isAdmin || allowedPaths.includes(item.path);
      const matchesSearch =
        !cleanSearch ||
        item.title.toLowerCase().includes(cleanSearch) ||
        (item.group || '').toLowerCase().includes(cleanSearch);
      return favoritePaths.includes(item.path) && hasAccess && matchesSearch;
    });
  }, [favoritePaths, allowedPaths, userRole, isAdmin, cleanSearch]);

  const visibleGroups = useMemo(() => {
    return orderedGroups
      .map(([group, items]) => {
        const visibleItems = items.filter((item) => {
          if (item.hiddenInSidebar) return false;
          if (userRole === 'Pending') return false;
          const hasAccess = allowedPaths.includes(item.path) || isAdmin;
          const matchesSearch =
            !cleanSearch ||
            item.title.toLowerCase().includes(cleanSearch) ||
            group.toLowerCase().includes(cleanSearch);
          return hasAccess && matchesSearch;
        });
        return [group, visibleItems] as const;
      })
      .filter(([, items]) => items.length > 0);
  }, [orderedGroups, userRole, allowedPaths, isAdmin, cleanSearch]);

  const allGroupsExpanded = expandedGroups.length > 0;

  return (
    <>
      {/* Overlay Background Gelap untuk Mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Content */}
      <aside
        className={cn(
          'fixed left-0 top-0 h-screen bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 z-50 transition-all duration-300 ease-in-out flex flex-col shadow-2xl lg:shadow-none text-slate-800 dark:text-slate-100',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          isCollapsed ? 'lg:w-20 w-64' : 'w-64'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between',
            isCollapsed && 'lg:px-3 lg:py-3.5 lg:flex-col lg:gap-2 lg:justify-center'
          )}
        >
          <Link
            href="/"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden group cursor-pointer"
            title="Beranda Portal Kendali Terpadu"
          >
            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-2 rounded-xl text-white shadow-md shadow-indigo-200/70 dark:shadow-none shrink-0 group-hover:scale-105 transition-transform duration-200">
              <ShieldCheck size={20} />
            </div>
            {!isCollapsed && (
              <div className="text-left leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-slate-900 dark:text-slate-100 tracking-tight text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    Portal Keuangan
                  </span>
                </div>
                <span className="block text-[10.5px] font-bold text-indigo-600 dark:text-indigo-400 tracking-wide">
                  Apps Bersama UGM
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle Button */}
          <button
            onClick={() => setIsCollapsed && setIsCollapsed((prev: boolean) => !prev)}
            className="hidden lg:flex p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
            title={isCollapsed ? 'Perlebar Sidebar' : 'Ciutkan Sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>

          {/* Mobile Close Button */}
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 lg:hidden text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-all cursor-pointer"
            aria-label="Tutup Sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search Input & Expand/Collapse Controls (Visible when expanded) */}
        {!isCollapsed && (
          <div className="px-3 pt-2.5 pb-1.5 space-y-2 border-b border-slate-100/80 dark:border-slate-800/80">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Filter menu cepat..."
                className="w-full h-8 pl-8 pr-7 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
              />
              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Bersihkan filter"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="px-1 flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                Daftar Modul ({visibleGroups.reduce((acc, [, list]) => acc + list.length, 0)})
              </span>
              <button
                type="button"
                onClick={toggleAllGroups}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/80 dark:hover:bg-slate-800 transition-all cursor-pointer"
                title={allGroupsExpanded ? 'Ciutkan Semua Grup' : 'Buka Semua Grup'}
              >
                {allGroupsExpanded ? (
                  <>
                    <span>Tutup</span>
                    <ChevronsUp size={12} />
                  </>
                ) : (
                  <>
                    <span>Buka</span>
                    <ChevronsDown size={12} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Navigation - Grouped */}
        <nav className="flex-1 p-2.5 space-y-2.5 overflow-y-auto overflow-x-hidden custom-scrollbar">
          {/* SECTION MENU FAVORIT (PERSONAL USER) */}
          {favoriteItems.length > 0 && (
            <div className="space-y-1 pb-2.5 mb-1 border-b border-slate-100 dark:border-slate-800">
              {isCollapsed ? (
                <div className="w-full flex items-center justify-center py-1 group/fav relative">
                  <button
                    onClick={() => setIsFavoritesExpanded((prev) => !prev)}
                    className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-white shadow-md hover:from-amber-500 hover:to-amber-600 transition-all flex flex-col items-center justify-center gap-0.5 relative cursor-pointer"
                    title={`Menu Favorit Saya (${favoriteItems.length})`}
                  >
                    <Star size={16} className="fill-white" />
                    <span className="text-[9px] font-black text-amber-950 bg-white/95 px-1.5 rounded-full leading-tight">
                      {favoriteItems.length}
                    </span>
                  </button>

                  {/* Flyout for Favorit in Collapsed Mode */}
                  <div className="fixed left-20 opacity-0 invisible group-hover/fav:opacity-100 group-hover/fav:visible transition-all duration-200 z-[100] pointer-events-none group-hover/fav:pointer-events-auto">
                    <div className="absolute inset-y-0 -left-6 w-6 bg-transparent" />
                    <div className="bg-slate-900/95 backdrop-blur-xl text-white rounded-2xl p-3 shadow-2xl border border-slate-700/80 min-w-[220px] max-w-xs relative space-y-2 ml-2">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <div className="flex items-center gap-1.5">
                          <Star size={13} className="text-amber-400 fill-amber-400" />
                          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                            Favorit Saya
                          </span>
                        </div>
                        <span className="text-[9px] font-black px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded-md border border-amber-500/30">
                          {favoriteItems.length}
                        </span>
                      </div>

                      <div className="space-y-1 max-h-56 overflow-y-auto custom-scrollbar pt-0.5">
                        {favoriteItems.map((favItem) => {
                          const FavIcon = getMenuIcon(favItem.icon);
                          const isFavActive = isPathActive(favItem.path);
                          return (
                            <div key={`fav-col-${favItem.path}`} className="flex items-center justify-between group/subfav">
                              <Link
                                href={favItem.path}
                                onClick={() => setIsOpen(false)}
                                className={cn(
                                  'flex items-center gap-2 text-xs font-bold px-2 py-1.5 rounded-xl transition-all truncate flex-1',
                                  isFavActive
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                                )}
                              >
                                <FavIcon size={14} className={isFavActive ? 'text-white' : 'text-amber-400'} />
                                <span className="truncate">{favItem.title}</span>
                              </Link>
                              <button
                                type="button"
                                onClick={(e) => handleToggleFavorite(e, favItem.path)}
                                title="Hapus dari favorit"
                                className="p-1 text-slate-500 hover:text-rose-400 transition-colors opacity-0 group-hover/subfav:opacity-100 cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <button
                    onClick={() => setIsFavoritesExpanded((prev) => !prev)}
                    className="w-full px-2.5 py-1 flex items-center justify-between text-left group/btn hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <Star size={12} className="text-amber-500 fill-amber-400 shrink-0" />
                      <h3 className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 group-hover/btn:text-indigo-600 dark:group-hover/btn:text-indigo-400 transition-colors uppercase tracking-wider">
                        Favorit Saya
                      </h3>
                      <span className="px-1.5 py-0.2 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 rounded-full text-[9px] font-bold">
                        {favoriteItems.length}
                      </span>
                    </div>
                    {isFavoritesExpanded ? (
                      <ChevronDown size={13} className="text-slate-400" />
                    ) : (
                      <ChevronRight size={13} className="text-slate-400" />
                    )}
                  </button>

                  {isFavoritesExpanded && (
                    <div className="space-y-1 pt-0.5">
                      {favoriteItems.map((item) => {
                        const Icon = getMenuIcon(item.icon);
                        const isActive = isPathActive(item.path);

                        return (
                          <Link
                            key={`fav-${item.path}`}
                            href={item.path}
                            onClick={() => setIsOpen(false)}
                            className={cn(
                              'flex items-center justify-between px-2.5 py-2 rounded-xl transition-all duration-150 group w-full',
                              isActive
                                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-200/70 dark:shadow-none'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-indigo-50/80 dark:hover:bg-slate-800/80 hover:text-indigo-700 dark:hover:text-indigo-300'
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                size={16}
                                className={cn(
                                  'shrink-0 transition-colors',
                                  isActive
                                    ? 'text-white'
                                    : 'text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                                )}
                              />
                              <span className={cn('text-xs truncate font-bold', isActive ? 'text-white' : '')}>
                                {item.title}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleToggleFavorite(e, item.path)}
                              title="Hapus dari Menu Favorit"
                              className={cn(
                                'p-1 rounded-md transition-all cursor-pointer shrink-0',
                                isActive
                                  ? 'text-amber-300 fill-amber-300'
                                  : 'text-amber-500 fill-amber-400 hover:text-rose-500'
                              )}
                            >
                              <Star size={12.5} className="fill-current" />
                            </button>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* EMPTY SEARCH STATE */}
          {visibleGroups.length === 0 && !isCollapsed && (
            <div className="py-8 px-3 text-center space-y-1.5">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Menu tidak ditemukan</p>
              <p className="text-[11px] text-slate-400">
                Tidak ada menu yang cocok dengan &ldquo;{menuSearch}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setMenuSearch('')}
                className="mt-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset pencarian
              </button>
            </div>
          )}

          {/* GROUPED MENUS */}
          {visibleGroups.map(([group, visibleItems]) => {
            const isExpanded = expandedGroups.includes(group) || cleanSearch !== '';
            const grpMeta = getGroupMeta(group);
            const GroupIcon = grpMeta.icon;
            const hasActiveChild = visibleItems.some((it) => isPathActive(it.path));

            return (
              <div key={group} className="space-y-1">
                {/* Collapsed Mode Group Header */}
                {isCollapsed && (
                  isExpanded ? (
                    <div className="w-full flex items-center justify-center pt-1.5 pb-0.5 group/grp relative">
                      <button
                        onClick={() => toggleGroup(group)}
                        className={cn(
                          'p-1.5 rounded-xl transition-all flex items-center justify-center border cursor-pointer',
                          hasActiveChild
                            ? 'text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800'
                            : 'text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700 hover:text-indigo-600'
                        )}
                        title={`Grup ${group} (Klik untuk ciutkan)`}
                      >
                        <GroupIcon size={14} className="shrink-0" />
                      </button>

                      <div className="fixed left-20 opacity-0 invisible group-hover/grp:opacity-100 group-hover/grp:visible transition-all duration-200 z-[100] pointer-events-none ml-2">
                        <div className="bg-slate-900/95 backdrop-blur-xl text-white rounded-xl py-1.5 px-3 shadow-xl border border-slate-700 whitespace-nowrap text-xs font-bold flex items-center gap-2">
                          <span className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-wider">Grup:</span>
                          <span>{group}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full flex items-center justify-center py-0.5 group/grp relative">
                      <button
                        onClick={() => toggleGroup(group)}
                        className={cn(
                          'w-11 h-11 rounded-2xl text-white shadow-sm transition-all flex flex-col items-center justify-center gap-0.5 relative cursor-pointer bg-gradient-to-br',
                          grpMeta.gradient
                        )}
                        title={`Buka Grup ${group}`}
                      >
                        <GroupIcon size={17} />
                        <span className="text-[8.5px] font-black opacity-90">{visibleItems.length}</span>
                      </button>

                      {/* Submenu Flyout Popover */}
                      <div className="fixed left-20 opacity-0 invisible group-hover/grp:opacity-100 group-hover/grp:visible transition-all duration-200 z-[100] pointer-events-none group-hover/grp:pointer-events-auto">
                        <div className="absolute inset-y-0 -left-6 w-6 bg-transparent" />
                        <div className="bg-slate-900/95 backdrop-blur-xl text-white rounded-2xl p-3 shadow-2xl border border-slate-700/80 min-w-[215px] max-w-xs relative space-y-2 ml-2">
                          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                            <div className="flex items-center gap-1.5">
                              <GroupIcon size={13} className="text-indigo-400" />
                              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                                {group}
                              </span>
                            </div>
                            <button
                              onClick={() => toggleGroup(group)}
                              className="text-[9px] font-bold text-indigo-300 hover:text-white bg-indigo-950/80 hover:bg-indigo-600 px-2 py-0.5 rounded-md transition-colors border border-indigo-700/50 cursor-pointer"
                            >
                              Sematkan
                            </button>
                          </div>

                          <div className="space-y-1 max-h-56 overflow-y-auto custom-scrollbar pt-0.5">
                            {visibleItems.map((subItem) => {
                              const SubIcon = getMenuIcon(subItem.icon);
                              const isSubActive = isPathActive(subItem.path);
                              const isSubFav = favoritePaths.includes(subItem.path);
                              return (
                                <div key={subItem.path} className="flex items-center justify-between group/sub">
                                  <Link
                                    href={subItem.path}
                                    onClick={() => setIsOpen(false)}
                                    className={cn(
                                      'flex items-center gap-2 text-xs font-bold px-2.5 py-1.5 rounded-xl transition-all truncate flex-1',
                                      isSubActive
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                                    )}
                                  >
                                    <SubIcon size={13.5} className={isSubActive ? 'text-white' : 'text-slate-400 group-hover/sub:text-indigo-400'} />
                                    <span className="truncate">{subItem.title}</span>
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={(e) => handleToggleFavorite(e, subItem.path)}
                                    title={isSubFav ? 'Hapus dari Favorit' : 'Jadikan Menu Favorit'}
                                    className={cn(
                                      'p-1 transition-all shrink-0 cursor-pointer rounded-md',
                                      isSubFav
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-500 hover:text-amber-400 opacity-0 group-hover/sub:opacity-100'
                                    )}
                                  >
                                    <Star size={12} className={isSubFav ? 'fill-current' : ''} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* Expanded Mode Group Header */}
                {!isCollapsed && (
                  <button
                    onClick={() => toggleGroup(group)}
                    className="w-full px-2.5 py-1 flex items-center justify-between text-left group/btn hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', grpMeta.dotColor)} />
                      <h3
                        className={cn(
                          'text-[10px] font-extrabold uppercase tracking-wider truncate transition-colors',
                          hasActiveChild
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-400 dark:text-slate-500 group-hover/btn:text-indigo-600 dark:group-hover/btn:text-indigo-400'
                        )}
                      >
                        {group}
                      </h3>
                      <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500">
                        ({visibleItems.length})
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronDown size={13} className="text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight size={13} className="text-slate-400 shrink-0" />
                    )}
                  </button>
                )}

                {/* Group Items */}
                {isExpanded && (
                  <div className="space-y-1">
                    {visibleItems.map((item) => {
                      const Icon = getMenuIcon(item.icon);
                      const isActive = isPathActive(item.path);
                      const isFav = favoritePaths.includes(item.path);

                      return (
                        <div key={item.path} className="relative group/item flex justify-center items-center">
                          <Link
                            href={item.path}
                            onClick={() => setIsOpen(false)}
                            className={cn(
                              'flex items-center group rounded-xl transition-all duration-150 relative',
                              isCollapsed ? 'justify-center w-10 h-10' : 'justify-between px-2.5 py-2 w-full',
                              isActive
                                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-200/70 dark:shadow-none'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-indigo-50/80 dark:hover:bg-slate-800/80 hover:text-indigo-700 dark:hover:text-indigo-300'
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                size={16.5}
                                className={cn(
                                  'transition-colors shrink-0',
                                  isActive
                                    ? 'text-white'
                                    : 'text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                                )}
                              />
                              {!isCollapsed && (
                                <span
                                  className={cn(
                                    'text-xs truncate font-bold',
                                    isActive ? 'text-white' : 'text-slate-700 dark:text-slate-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300'
                                  )}
                                >
                                  {item.title}
                                </span>
                              )}
                            </div>

                            {!isCollapsed && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleFavorite(e, item.path)}
                                  title={isFav ? 'Hapus dari Menu Favorit' : 'Jadikan Menu Favorit'}
                                  className={cn(
                                    'p-1 rounded-md transition-all cursor-pointer',
                                    isFav
                                      ? isActive
                                        ? 'text-amber-300 fill-amber-300'
                                        : 'text-amber-500 fill-amber-400'
                                      : isActive
                                        ? 'text-white/70 hover:text-white opacity-0 group-hover/item:opacity-100'
                                        : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 opacity-0 group-hover/item:opacity-100'
                                  )}
                                >
                                  <Star size={12.5} className={isFav ? 'fill-current' : ''} />
                                </button>
                              </div>
                            )}
                          </Link>

                          {/* Floating Tooltip on Collapsed Mode */}
                          {isCollapsed && (
                            <div className="fixed left-20 opacity-0 invisible group-hover/item:opacity-100 group-hover/item:visible transition-all duration-200 z-[100] pointer-events-none ml-2">
                              <div className="bg-slate-900/95 backdrop-blur-xl text-white rounded-xl py-1.5 px-3 shadow-2xl border border-slate-700/80 whitespace-nowrap text-xs font-bold relative flex items-center gap-2">
                                <span className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-wider">
                                  {group} •
                                </span>
                                <span>{item.title}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Profile / Bottom Action */}
        <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
          <div
            className={cn(
              'bg-white dark:bg-slate-800/90 p-2.5 rounded-2xl flex border border-slate-200/70 dark:border-slate-700/80 shadow-2xs relative group/profile',
              isCollapsed ? 'flex-col items-center justify-center' : 'flex-col gap-2'
            )}
          >
            <div className="flex items-center justify-between w-full gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center font-black uppercase text-xs shadow-sm">
                    {userEmail ? userEmail.charAt(0) : 'U'}
                  </div>
                  <div
                    className="w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-slate-800 rounded-full absolute -bottom-0.5 -right-0.5"
                    title="Online"
                  />
                </div>
                {!isCollapsed && (
                  <div className="min-w-0">
                    <p
                      className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate"
                      title={userEmail}
                    >
                      {userEmail || 'Memuat...'}
                    </p>
                    <p className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate uppercase tracking-wider font-bold">
                      {userRole}
                    </p>
                  </div>
                )}
              </div>

              {!isCollapsed && !confirmingLogout && (
                <button
                  onClick={() => setConfirmingLogout(true)}
                  title="Keluar / Logout Aplikasi"
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-100 dark:border-slate-700/60 rounded-xl transition-all shrink-0 cursor-pointer"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>

            {/* Inline Logout Confirmation (No jarring browser alert) */}
            {!isCollapsed && confirmingLogout && (
              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-700/70 animate-in fade-in duration-150">
                <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400">Keluar sesi?</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirmingLogout(false)}
                    className="px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={executeLogout}
                    className="px-2.5 py-0.5 rounded-lg text-[10.5px] font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                  >
                    Ya, Keluar
                  </button>
                </div>
              </div>
            )}

            {/* Flyout for User Profile in Collapsed Mode */}
            {isCollapsed && (
              <div className="fixed left-20 bottom-3 pl-2 opacity-0 invisible group-hover/profile:opacity-100 group-hover/profile:visible transition-all duration-200 z-[100] pointer-events-none group-hover/profile:pointer-events-auto">
                <div className="bg-slate-900/95 backdrop-blur-xl text-white rounded-2xl p-3.5 shadow-2xl border border-slate-700/80 min-w-[215px] relative space-y-3">
                  <div className="flex items-center gap-2.5 border-b border-slate-800 pb-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-xs uppercase shrink-0">
                      {userEmail ? userEmail.charAt(0) : 'U'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate" title={userEmail}>
                        {userEmail || 'User'}
                      </p>
                      <span className="inline-block px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-wider rounded-md border border-emerald-500/30 mt-0.5">
                        ● {userRole}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={executeLogout}
                    className="flex items-center gap-2 px-3 py-1.5 bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all w-full text-left border border-rose-500/20 cursor-pointer"
                  >
                    <LogOut size={14} /> Keluar Aplikasi
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

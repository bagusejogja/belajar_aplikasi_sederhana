import { menuList } from './mock-db';
import { resolveRouteMeta } from './menuConfig';

export interface RecentMenuItem {
  path: string;
  title: string;
  group: string;
  icon: string;
  visitedAt: number;
}

const MAX_RECENT_ITEMS = 6;
const STORAGE_PREFIX = 'portalkeu_recent_menus_';

export function getRecentMenus(userKey: string): RecentMenuItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userKey || 'guest_user'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentMenu(userKey: string, pathname: string): RecentMenuItem[] {
  if (typeof window === 'undefined') return [];
  if (!pathname || pathname === '/' || pathname.startsWith('/login') || pathname.startsWith('/reset-password')) {
    return getRecentMenus(userKey);
  }

  try {
    const key = `${STORAGE_PREFIX}${userKey || 'guest_user'}`;
    const existing = getRecentMenus(userKey);

    const exactMenu = menuList.find((m) => m.path === pathname);
    const meta = resolveRouteMeta(pathname);

    const newItem: RecentMenuItem = {
      path: pathname,
      title: exactMenu?.title || meta.title,
      group: exactMenu?.group || meta.group,
      icon: exactMenu?.icon || 'LayoutDashboard',
      visitedAt: Date.now(),
    };

    const next = [
      newItem,
      ...existing.filter((item) => item.path !== pathname),
    ].slice(0, MAX_RECENT_ITEMS);

    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent('app_recent_menus_updated', {
        detail: { userKey: userKey || 'guest_user', items: next },
      })
    );
    return next;
  } catch {
    return [];
  }
}

export function clearRecentMenus(userKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${userKey || 'guest_user'}`);
    window.dispatchEvent(
      new CustomEvent('app_recent_menus_updated', {
        detail: { userKey: userKey || 'guest_user', items: [] },
      })
    );
  } catch {
    // ignore
  }
}

export function formatRelativeTimeId(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hr lalu`;
}

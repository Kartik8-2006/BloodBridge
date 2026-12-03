import { UserButton, useClerk } from '@clerk/clerk-react';
import { Bell, HelpCircle, Heart, LogOut, Menu, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { useQuery } from '@tanstack/react-query';
import { useMe } from '../../hooks/useMe';
import { ChatWidget } from '../site/ChatWidget';
import { useRealtime, type RealtimeNotice } from '../../hooks/useRealtime';
import { bloodLabel } from '../../lib/blood';
import { NAV } from '../../lib/nav';
import type { Me } from '../../lib/types';
import { Logo, PageLoader } from '../ui/Misc';
import { ThemeToggle } from '../ui/ThemeToggle';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import type { NotificationItem } from '../../lib/types';

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL as string | undefined;

function subtitle(me: Me): string {
  const { user, donor, hospital } = me;
  if (user.role === 'DONOR' && donor) return `${bloodLabel(donor.bloodGroup)} donor · ${donor.city}`;
  if (user.role === 'REQUESTER') return user.city ? `Requester · ${user.city}` : 'Requester';
  if (user.role === 'HOSPITAL') return hospital?.name ?? 'Hospital representative';
  if (user.role === 'ADMIN') return 'Administrator';
  return user.email;
}

function Sidebar({ me, onNavigate }: { me: Me; onNavigate?: () => void }) {
  const { signOut } = useClerk();
  const role = me.user.role!;
  const nav = NAV[role];

  return (
    <div className="flex h-full flex-col bg-ink-100 px-4 pb-5 pt-5">
      <Link to="/" onClick={onNavigate} className="mb-6 block px-2 lg:hidden">
        <Logo />
      </Link>

      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-white bg-ink-50 p-3 shadow-card">
        {me.user.imageUrl ? (
          <img src={me.user.imageUrl} alt="" className="size-11 shrink-0 rounded-full object-cover" />
        ) : (
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
            {me.user.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink-900">{me.user.name}</p>
          <p className="truncate text-xs text-ink-500">{subtitle(me)}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {nav.items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
                        onClick={onNavigate}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3.5 rounded-2xl px-4 py-3 text-[15px] font-semibold transition-all',
                isActive ? 'bg-brand-600 text-white shadow-glow' : 'text-ink-700 hover:bg-white hover:shadow-card',
              )
            }
          >
            <Icon className="size-5 shrink-0" />
            <span className="flex-1">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 space-y-2 border-t border-ink-200 pt-4">
        <Link
          to={nav.cta.to}
          onClick={onNavigate}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand-800 text-sm font-bold text-white shadow-card transition hover:bg-brand-900"
        >
          <Heart className="size-4 fill-white" /> {nav.cta.label}
        </Link>
        {SUPPORT_EMAIL && (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-3.5 rounded-2xl px-4 py-2.5 text-[15px] font-semibold text-ink-700 hover:bg-white">
            <HelpCircle className="size-5" /> Support
          </a>
        )}
        <button
          onClick={() => signOut({ redirectUrl: '/' })}
          className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-2.5 text-[15px] font-semibold text-brand-700 hover:bg-white"
        >
          <LogOut className="size-5" /> Logout
        </button>
      </div>
    </div>
  );
}

const APP_SEARCH_SUGGESTIONS = [
  { label: 'Find a hospital or blood bank', keywords: 'hospital blood bank city location', to: '/app/hospitals' },
  { label: 'Dashboard overview', keywords: 'dashboard home stats overview', to: '/app/dashboard' },
  { label: 'Request blood / Donor calls', keywords: 'request emergency patient need blood call donors', to: '/app/requests' },
  { label: 'Donation camps', keywords: 'camp event drive', to: '/app/camps' },
  { label: 'Manage camps (Hospital)', keywords: 'manage camp schedule', to: '/app/camps/manage' },
  { label: 'Blood inventory (Hospital)', keywords: 'inventory stock units', to: '/app/inventory' },
  { label: 'Requests for you (Donor)', keywords: 'inbox donate alert', to: '/app/inbox' },
  { label: 'My certificates', keywords: 'certificate proof', to: '/app/certificates' },
  { label: 'Notifications', keywords: 'notifications alerts', to: '/app/notifications' },
  { label: 'Profile & settings', keywords: 'profile settings account', to: '/app/profile' },
];

function Topbar({ me, onMenu }: { me: Me; onMenu: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [searchActive, setSearchActive] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationMenu = useRef<HTMLDivElement>(null);
  const recentNotifications = useQuery({
    queryKey: ['notifications', 'topbar'],
    queryFn: () => api.get<{ items: NotificationItem[]; unread: number }>('/notifications'),
    enabled: notificationsOpen,
    staleTime: 15_000,
  });
  const recent = (recentNotifications.data?.items ?? []).slice(0, 3);
  useEffect(() => {
    const dismissOutside = (event: MouseEvent) => {
      if (notificationMenu.current && !notificationMenu.current.contains(event.target as Node)) setNotificationsOpen(false);
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setSearchActive(false);
    };
    const dismissOnScroll = () => {
      setNotificationsOpen(false);
      setSearchActive(false);
    };
    document.addEventListener('mousedown', dismissOutside);
    window.addEventListener('scroll', dismissOnScroll, true);
    return () => { document.removeEventListener('mousedown', dismissOutside); window.removeEventListener('scroll', dismissOnScroll, true); };
  }, []);

  const query = q.trim().toLowerCase();
  const suggestions = query
    ? APP_SEARCH_SUGGESTIONS.filter((item) => `${item.label} ${item.keywords}`.toLowerCase().includes(query)).slice(0, 4)
    : [];

  const goSearch = (to: string) => {
    setSearchActive(false);
    navigate(to);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    goSearch(`/app/hospitals${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-4 border-b border-ink-200/70 bg-ink-100/90 px-4 backdrop-blur sm:px-6">
      <button onClick={onMenu} className="cursor-pointer rounded-xl p-2 text-ink-700 hover:bg-white lg:hidden" aria-label="Open menu">
        <Menu className="size-6" />
      </button>
      <Link to="/" className="hidden w-[256px] shrink-0 lg:block">
        <Logo />
      </Link>

      <div className="flex flex-1 justify-center">
        <div ref={searchRef} className="relative w-full max-w-md">
        <form onSubmit={submit} role="search" className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-500" />
          <input
            aria-label="Search BloodBridge"
            value={q}
            onFocus={() => setSearchActive(true)}
            onChange={(e) => { setQ(e.target.value); setSearchActive(true); }}
            placeholder="Search BloodBridge..."
            className="h-11 w-full rounded-2xl border border-ink-200 bg-white pl-11 pr-10 text-sm placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
          />
          {q && (
            <button
              type="button"
              onClick={() => { setQ(''); setSearchActive(false); }}
              aria-label="Clear search"
              className="absolute right-2.5 grid size-7 cursor-pointer place-items-center rounded-full text-ink-400 transition hover:bg-ink-100 hover:text-brand-700"
            >
              <X className="size-4" />
            </button>
          )}
        </form>
        <div className={clsx('absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-2xl border border-ink-200 bg-white p-2 shadow-xl', query && searchActive && 'phone-pop', (!query || !searchActive) && 'hidden')}>
          <p className="px-3 pb-2 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Suggestions</p>
          {suggestions.length ? suggestions.map((item) => (
            <button key={item.label} type="button" onClick={() => goSearch(item.to)} className="block w-full cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink-700 transition hover:bg-brand-50 hover:text-brand-700">
              {item.label}
            </button>
          )) : (
            <button type="button" onClick={() => goSearch(`/app/hospitals?q=${encodeURIComponent(q.trim())}`)} className="block w-full cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Search hospitals for “{q.trim()}”
            </button>
          )}
        </div>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <Link to="/app/dashboard" className="hidden rounded-xl px-2 py-1 text-sm font-semibold text-ink-600 hover:text-brand-700 md:block">
          Dashboard
        </Link>
        <Link to="/app/profile" className="hidden rounded-xl px-2 py-1 text-sm font-semibold text-ink-600 hover:text-brand-700 md:block">
          Profile
        </Link>
        <ThemeToggle className="hover:bg-white" />
        <div ref={notificationMenu} className="relative">
          <button type="button" onClick={() => setNotificationsOpen((open) => !open)} aria-expanded={notificationsOpen} aria-label="Show recent notifications" className="relative cursor-pointer rounded-xl p-2 text-ink-700 hover:bg-white">
            <Bell className="size-5" />
            {me.unreadNotifications > 0 && <span className="absolute right-1.5 top-1.5 flex size-2.5 rounded-full bg-brand-600 ring-2 ring-ink-100" />}
          </button>
          {notificationsOpen && (
            <section className="phone-pop absolute right-0 top-[calc(100%+0.7rem)] z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl" aria-label="Recent notifications">
              <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3"><p className="font-extrabold text-ink-900">Recent notifications</p><span className="text-xs font-bold text-brand-700">{me.unreadNotifications ? `${me.unreadNotifications} new` : 'All caught up'}</span></div>
              {recentNotifications.isLoading && <p className="px-4 py-5 text-sm text-ink-500">Loading notifications…</p>}
              {!recentNotifications.isLoading && recent.length === 0 && <p className="px-4 py-5 text-sm text-ink-500">No notifications yet.</p>}
              {recent.map((notification) => (
                <Link key={notification.id} to="/app/notifications" onClick={() => setNotificationsOpen(false)} className={clsx('block border-b border-ink-100 px-4 py-3 transition hover:bg-ink-50', !notification.readAt && 'bg-brand-50/40')}>
                  <span className="block truncate text-sm font-bold text-ink-900">{notification.title}</span><span className="mt-0.5 block line-clamp-2 text-sm text-ink-600">{notification.body}</span><span className="mt-1 block text-xs font-semibold text-ink-400">{timeAgo(notification.createdAt)}</span>
                </Link>
              ))}
              <Link to="/app/notifications" onClick={() => setNotificationsOpen(false)} className="block px-4 py-3 text-center text-sm font-extrabold text-brand-700 hover:bg-brand-50">View all notifications</Link>
            </section>
          )}
        </div>
        <UserButton appearance={{ elements: { avatarBox: 'size-10' } }} />
      </div>
    </header>
  );
}

export function AppShell() {
  const { data: me, isLoading } = useMe();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [toast, setToast] = useState<RealtimeNotice | null>(null);
  const showToast = useCallback((notice: RealtimeNotice) => setToast(notice), []);
  useRealtime(!!me, showToast);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(id);
  }, [toast]);

  if (isLoading || !me) return <PageLoader />;

  return (
    <div className="min-h-full bg-ink-50">
      <Topbar me={me} onMenu={() => setOpen(true)} />

      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-[72px] hidden h-[calc(100vh-72px)] w-[288px] shrink-0 border-r border-ink-200/70 lg:block">
          <Sidebar me={me} />
        </aside>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-[300px] max-w-[85vw] shadow-2xl">
              <button onClick={() => setOpen(false)} className="absolute right-3 top-3 z-10 cursor-pointer rounded-xl p-2 hover:bg-white" aria-label="Close menu">
                <X className="size-5" />
              </button>
              <Sidebar me={me} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        )}

        <main key={pathname} className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div className="mx-auto max-w-6xl">
            <Outlet context={me} />
          </div>
        </main>
      </div>
      <ChatWidget />
      {toast && (
        <aside role="status" aria-live="polite" className="no-print phone-pop fixed right-4 top-20 z-[60] w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl sm:right-6">
          <Link to="/app/notifications" onClick={() => setToast(null)} className="flex items-start gap-3 px-4 py-4 transition hover:bg-brand-50">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><Bell className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-ink-900">{toast.title}</span><span className="mt-1 block text-sm leading-snug text-ink-600">{toast.body}</span><span className="mt-2 block text-xs font-bold text-brand-700">Tap to view notification</span></span>
          </Link>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="absolute right-2 top-2 grid size-8 cursor-pointer place-items-center rounded-full text-ink-400 transition hover:bg-ink-100 hover:text-ink-800"><X className="size-4" /></button>
        </aside>
      )}
    </div>
  );
}

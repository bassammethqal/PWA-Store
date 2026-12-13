import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Moon, Search, Star, Sun, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { useTheme } from '../contexts/ThemeContext';
import { prefetchRoute } from '../lib/prefetch';
import { fetchWithCache } from '../lib/queryCache';
import { apiClient } from '../services/api';
import { AppIcon } from './AppIcon';
import { Icon3D } from './icons3d/Icon3D';
import type { ApiEnvelope, AppCardItem, CategoryItem, NotificationItem } from '../types/api';

export const StoreHeader: React.FC = () => {
  const { locale, t } = useLocale();
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<{ apps: AppCardItem[]; categories: CategoryItem[] }>({
    apps: [],
    categories: [],
  });
  const headerRef = useRef<HTMLElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    fetchWithCache<{ items: NotificationItem[]; unreadCount: number }>(
      `notifications:${user.id}`,
      async () => {
        const res = await apiClient.get<ApiEnvelope<{ items: NotificationItem[]; unreadCount: number }>>(
          '/notifications',
        );
        return res.data?.success && res.data.data ? res.data.data : { items: [], unreadCount: 0 };
      },
      { staleTime: 25_000 },
    )
      .then((payload) => {
        setNotifications(payload.items);
        setUnreadCount(payload.unreadCount);
      })
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions({ apps: [], categories: [] });
      return;
    }

    const timer = window.setTimeout(() => {
      fetchWithCache<{ apps: AppCardItem[]; categories: CategoryItem[] }>(
        `apps:suggest:${trimmed.toLowerCase()}`,
        async () => {
          const res = await apiClient.get<ApiEnvelope<{ apps: AppCardItem[]; categories: CategoryItem[] }>>(
            '/apps/suggest',
            { params: { q: trimmed } },
          );
          return res.data?.success && res.data.data ? res.data.data : { apps: [], categories: [] };
        },
        { staleTime: 30_000 },
      )
        .then((payload) => setSuggestions(payload))
        .catch(() => {});
    }, 220);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (mobileSearchOpen) {
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const onOpenMobileSearch = () => {
      setMobileSearchOpen(true);
      setSuggestOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('pwa-store:open-mobile-search', onOpenMobileSearch);
    return () => window.removeEventListener('pwa-store:open-mobile-search', onOpenMobileSearch);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSuggestOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestOpen(false);
    setMobileSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await apiClient.patch(`/notifications/${id}/read`).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await apiClient.post('/notifications/read-all').catch(() => {});
  };

  const hasSuggestions = suggestions.apps.length > 0 || suggestions.categories.length > 0;

  const renderSuggestionsDropdown = (mobileMode: boolean) => {
    if (!suggestOpen || !hasSuggestions) return null;

    return (
      <div
        className={
          mobileMode
            ? 'fixed left-3 right-3 top-[116px] z-50 max-h-[70dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl md:hidden dark:border-slate-700 dark:bg-[#11192E]'
            : 'absolute start-0 end-0 top-12 z-40 hidden max-h-[75dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl md:block dark:border-slate-700 dark:bg-[#11192E]'
        }
      >
        {suggestions.apps.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[11px] font-bold text-slate-400">{t.search.suggestionsApps}</p>
            {suggestions.apps.map((app) => (
              <Link
                key={app.id}
                to={`/apps/${app.slug}`}
                onClick={() => {
                  setSuggestOpen(false);
                  setMobileSearchOpen(false);
                }}
                className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <AppIcon
                  src={app.iconUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-slate-200/70 dark:ring-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {locale === 'ar' ? app.nameAr : app.nameEn}
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                      <Star className="h-3 w-3 fill-[#FACC15] text-[#F59E0B]" />
                      {app.ratingAverage > 0 ? app.ratingAverage.toFixed(1) : '—'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                    <span className="truncate">{app.publisherName}</span>
                    {app.primaryCategory && (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {locale === 'ar' ? app.primaryCategory.nameAr : app.primaryCategory.nameEn}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {suggestions.categories.length > 0 && (
          <div className="border-t border-slate-100 p-2 dark:border-slate-800">
            <p className="px-2.5 py-1 text-[11px] font-bold text-slate-400">
              {t.search.suggestionsCategories}
            </p>
            <div className="flex flex-wrap gap-1.5 px-2 py-1">
              {suggestions.categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/search?category=${encodeURIComponent(cat.slug)}`}
                  onClick={() => {
                    setSuggestOpen(false);
                    setMobileSearchOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-[#38BDF8]"
                >
                  <Icon3D name={cat.slug} size={18} />
                  <span>{locale === 'ar' ? cat.nameAr : cat.nameEn}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleSearchSubmit}
          className="w-full border-t border-slate-100 bg-slate-50 py-2.5 text-center text-xs font-bold text-[#2563EB] hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-[#38BDF8]"
        >
          {t.search.viewAll}
        </button>
      </div>
    );
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#0B1224]/85"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
        {/* Brand */}
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <img src="/logo-icon.png" alt="PWA Store" className="h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9" />
          <div className="min-w-0">
            <span className="block truncate text-sm font-extrabold leading-tight text-[#182860] sm:text-base dark:text-white">
              {t.brand.name}
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
              {t.brand.subtitle}
            </span>
          </div>
        </Link>

        {/* Desktop Search Bar (>= md) */}
        <div className="relative hidden max-w-xl flex-1 md:block">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onFocus={() => setSuggestOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSuggestOpen(true);
              }}
              placeholder={t.search.placeholder}
              aria-label={t.search.placeholder}
              className="h-10 w-full rounded-full border border-slate-200/90 bg-slate-100/75 ps-10 pe-9 text-sm text-slate-900 shadow-2xs transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/10 focus:outline-none dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-900 dark:focus:ring-[#38BDF8]/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute end-3 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>

          {renderSuggestionsDropdown(false)}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Mobile Search Toggle (< md) */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((open) => {
                const next = !open;
                setSuggestOpen(next);
                return next;
              });
            }}
            aria-label={t.search.button}
            aria-expanded={mobileSearchOpen}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition md:hidden ${
              mobileSearchOpen
                ? 'border-[#FACC15] bg-[#FACC15]/20 text-[#182860] dark:border-[#FACC15] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t.status.themeLight : t.status.themeDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-[#FACC15]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Notifications Bell */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label={t.notifications.title}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FACC15] px-1 text-[10px] font-extrabold text-[#182860] ring-1 ring-amber-400">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-80 dark:border-slate-700 dark:bg-[#11192E]">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Icon3D name="notification-bell" size={24} />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {t.notifications.title}
                    </span>
                  </div>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#38BDF8]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>{t.notifications.markAllRead}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">{t.notifications.allRead}</span>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center px-4 py-8 text-center">
                      <Icon3D name="empty-notifications" size={56} />
                      <p className="mt-2 text-xs font-medium text-slate-500">{t.notifications.empty}</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void handleMarkRead(n.id);
                          if (n.actionUrl) {
                            setNotifOpen(false);
                            navigate(n.actionUrl);
                          }
                        }}
                        className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-start transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                          !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <Icon3D name="notification-bell" size={28} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {locale === 'ar' ? n.titleAr : n.titleEn || n.titleAr}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                            {locale === 'ar' ? n.bodyAr : n.bodyEn || n.bodyAr}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {isAuthenticated && user ? (
            <Link
              to="/profile"
              onMouseEnter={() => prefetchRoute('/profile')}
              onFocus={() => prefetchRoute('/profile')}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FACC15]/70 bg-[#182860] px-3 text-xs font-bold text-white shadow-xs hover:bg-[#1E3A8A] sm:h-10 sm:px-3.5 dark:bg-[#2563EB]"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#FACC15]" />
              <span className="hidden sm:inline">
                {user.profile?.firstName || user.username}
              </span>
            </Link>
          ) : (
            <Link
              to="/login"
              onMouseEnter={() => prefetchRoute('/login')}
              onFocus={() => prefetchRoute('/login')}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FACC15] px-3.5 text-xs font-extrabold text-[#182860] shadow-sm shadow-amber-400/20 transition hover:bg-yellow-300 sm:h-10 sm:px-4"
            >
              <span>{t.nav.login}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Full-Width Mobile Search Row (< md) */}
      {mobileSearchOpen && (
        <div className="border-t border-slate-200/75 bg-white/95 px-3 py-2.5 md:hidden dark:border-slate-800 dark:bg-[#0B1224]/95">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                ref={mobileInputRef}
                type="search"
                value={query}
                onFocus={() => setSuggestOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSuggestOpen(true);
                }}
                placeholder={t.search.placeholder}
                aria-label={t.search.placeholder}
                className="h-10 w-full rounded-full border border-slate-200 bg-slate-100/85 ps-10 pe-9 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:focus:bg-slate-900"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute end-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              {t.search.button}
            </button>
          </form>

          {renderSuggestionsDropdown(true)}
        </div>
      )}
    </header>
  );
};

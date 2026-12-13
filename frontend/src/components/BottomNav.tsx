import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Grid2X2, Heart, Home, Search, User } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';
import { prefetchRoute } from '../lib/prefetch';

export const BottomNav: React.FC = () => {
  const { t } = useLocale();
  const location = useLocation();

  const items = [
    { to: '/', label: t.nav.home, icon: Home, isSearch: false },
    { to: '/categories', label: t.nav.categories, icon: Grid2X2, isSearch: false },
    { to: '/search', label: t.nav.search, icon: Search, isSearch: true },
    { to: '/favorites', label: t.nav.favorites, icon: Heart, isSearch: false },
    { to: '/profile', label: t.nav.profile, icon: User, isSearch: false },
  ];

  const handleSearchClick = () => {
    window.dispatchEvent(new CustomEvent('pwa-store:open-mobile-search'));
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#0E1528]/95"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const active = location.pathname === item.to;
          const Icon = item.icon;
          if (item.isSearch) {
            return (
              <button
                key={item.to}
                type="button"
                onClick={handleSearchClick}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-t-2 border-[#FACC15] bg-[#FACC15]/10 font-extrabold text-[#182860] dark:bg-[#FACC15]/10 dark:text-[#FACC15]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.to}
              to={item.to}
              onTouchStart={() => prefetchRoute(item.to)}
              onMouseEnter={() => prefetchRoute(item.to)}
              onFocus={() => prefetchRoute(item.to)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? 'border-t-2 border-[#FACC15] bg-[#FACC15]/10 font-extrabold text-[#182860] dark:bg-[#FACC15]/10 dark:text-[#FACC15]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

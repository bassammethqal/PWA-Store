import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Code2, Compass, Flame, Grid2X2, Heart, Home, ShieldCheck, Sparkles, Star, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { prefetchRoute } from '../lib/prefetch';

export const StoreSidebar: React.FC = () => {
  const { locale, t } = useLocale();
  const { hasPermission } = useAuth();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path && !location.search;
  const isSearchSort = (sort: string) => location.pathname === '/search' && location.search.includes(`sort=${sort}`);

  const navClass = (active: boolean) =>
    `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition active:scale-[0.98] ${
      active
        ? 'border-s-4 border-[#FACC15] bg-gradient-to-r from-[#182860] to-[#2563EB] text-white shadow-md shadow-blue-600/20 ring-1 ring-[#FACC15]/50 backdrop-blur-md'
        : 'text-slate-700 hover:bg-[#FACC15]/15 hover:text-[#182860] hover:shadow-2xs dark:text-slate-100 dark:hover:bg-[#FACC15]/10 dark:hover:text-[#FACC15]'
    }`;

  const prefetch = (to: string) => () => prefetchRoute(to);

  return (
    <aside className="no-scrollbar sticky top-[76px] my-6 ms-4 hidden h-[calc(100dvh-6rem)] w-64 shrink-0 overflow-y-auto rounded-3xl border border-white/75 bg-white/45 px-3.5 py-5 shadow-[0_12px_36px_rgba(24,40,96,0.08)] ring-1 ring-inset ring-white/70 backdrop-blur-2xl lg:block dark:border-white/10 dark:bg-[#0D152D]/55 dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] dark:ring-white/5">
      <nav aria-label="Main navigation" className="space-y-6">
        <div className="space-y-1">
          <Link to="/" onMouseEnter={prefetch('/')} onFocus={prefetch('/')} className={navClass(isActive('/'))}>
            <Home className="h-4 w-4 shrink-0" />
            <span>{t.nav.home}</span>
          </Link>
          <Link
            to="/categories"
            onMouseEnter={prefetch('/categories')}
            onFocus={prefetch('/categories')}
            className={navClass(isActive('/categories'))}
          >
            <Grid2X2 className="h-4 w-4 shrink-0" />
            <span>{t.nav.categories}</span>
          </Link>
          <Link
            to="/search"
            onMouseEnter={prefetch('/search')}
            onFocus={prefetch('/search')}
            className={navClass(location.pathname === '/search' && !location.search)}
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span>{t.nav.search}</span>
          </Link>
        </div>

        <div className="space-y-1 border-t border-slate-200/60 pt-4 dark:border-white/10">
          <p className="px-3 pb-1 text-[11px] font-bold text-slate-400 dark:text-slate-300/80">
            {locale === 'ar' ? 'اكتشف' : 'Discover'}
          </p>
          <Link
            to="/search?sort=most_downloaded"
            onMouseEnter={prefetch('/search?sort=most_downloaded')}
            onFocus={prefetch('/search?sort=most_downloaded')}
            className={navClass(isSearchSort('most_downloaded'))}
          >
            <Flame className="h-4 w-4 shrink-0" />
            <span>{t.search.sortDownloads}</span>
          </Link>
          <Link
            to="/search?sort=top_rated"
            onMouseEnter={prefetch('/search?sort=top_rated')}
            onFocus={prefetch('/search?sort=top_rated')}
            className={navClass(isSearchSort('top_rated'))}
          >
            <Star className="h-4 w-4 shrink-0" />
            <span>{t.search.sortRating}</span>
          </Link>
          <Link
            to="/search?sort=recently_updated"
            onMouseEnter={prefetch('/search?sort=recently_updated')}
            onFocus={prefetch('/search?sort=recently_updated')}
            className={navClass(isSearchSort('recently_updated'))}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{t.search.sortUpdated}</span>
          </Link>
        </div>

        <div className="space-y-1 border-t border-slate-200/60 pt-4 dark:border-white/10">
          <p className="px-3 pb-1 text-[11px] font-bold text-slate-400 dark:text-slate-300/80">
            {locale === 'ar' ? 'حسابي' : 'Account'}
          </p>
          <Link
            to="/favorites"
            onMouseEnter={prefetch('/favorites')}
            onFocus={prefetch('/favorites')}
            className={navClass(isActive('/favorites'))}
          >
            <Heart className="h-4 w-4 shrink-0" />
            <span>{t.nav.favorites}</span>
          </Link>
          <Link
            to="/profile"
            onMouseEnter={prefetch('/profile')}
            onFocus={prefetch('/profile')}
            className={navClass(isActive('/profile'))}
          >
            <User className="h-4 w-4 shrink-0" />
            <span>{t.nav.profile}</span>
          </Link>
        </div>

        <div className="space-y-1 border-t border-slate-200/60 pt-4 dark:border-white/10">
          <Link
            to="/developer"
            onMouseEnter={prefetch('/developer')}
            onFocus={prefetch('/developer')}
            className={navClass(isActive('/developer'))}
          >
            <Code2 className="h-4 w-4 shrink-0" />
            <span>{t.nav.developer}</span>
          </Link>
          {hasPermission('admin.dashboard.view') && (
            <Link
              to="/admin"
              onMouseEnter={prefetch('/admin')}
              onFocus={prefetch('/admin')}
              className={navClass(isActive('/admin'))}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t.nav.admin}</span>
            </Link>
          )}
        </div>
      </nav>
    </aside>
  );
};

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Heart, Star, WifiOff } from 'lucide-react';
import { useFavorites } from '../contexts/FavoritesContext';
import { useLocale } from '../contexts/LocaleContext';
import { prefetchRoute } from '../lib/prefetch';
import type { AppCardItem } from '../types/api';
import { AppIcon } from './AppIcon';

interface AppCardProps {
  app: AppCardItem;
  compact?: boolean;
  onAuthRequired?: (reason: 'auth' | 'verify') => void;
}

export const AppCard: React.FC<AppCardProps> = ({ app, compact = false, onAuthRequired }) => {
  const { locale, t } = useLocale();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  const title = locale === 'ar' ? app.nameAr : app.nameEn || app.nameAr;
  const shortDesc =
    locale === 'ar' ? app.shortDescriptionAr : app.shortDescriptionEn || app.shortDescriptionAr;
  const categoryName = app.primaryCategory
    ? locale === 'ar'
      ? app.primaryCategory.nameAr
      : app.primaryCategory.nameEn
    : '';
  const fav = isFavorite(app.id);

  const handleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleFavorite(app);
    if (!res.ok && (res.reason === 'auth' || res.reason === 'verify')) {
      onAuthRequired?.(res.reason);
    }
  };

  const handlePrefetch = () => prefetchRoute(`/apps/${app.slug}`);

  if (compact) {
    return (
      <Link
        to={`/apps/${app.slug}`}
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onTouchStart={handlePrefetch}
        className="group relative flex w-40 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-[#FACC15]/80 hover:shadow-lg active:scale-[0.98] dark:border-slate-800 dark:bg-[#11192E]/95"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FACC15] via-[#38BDF8] to-[#2563EB] opacity-0 transition group-hover:opacity-100" />
        <div className="relative mb-2.5 aspect-square w-full overflow-hidden rounded-2xl bg-slate-100 shadow-xs ring-1 ring-slate-200/60 dark:bg-slate-800 dark:ring-slate-700">
          <AppIcon
            src={app.iconUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          {app.isFeatured && (
            <span className="absolute top-1.5 end-1.5 rounded-full bg-[#FACC15] px-1.5 py-0.5 text-[10px] font-bold text-[#182860] shadow-xs">
              ★
            </span>
          )}
        </div>
        <h3 className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{app.publisherName}</p>
        <div className="mt-2 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#F59E0B]" />
            <span>{app.ratingAverage > 0 ? app.ratingAverage.toFixed(1) : '—'}</span>
          </span>
          <span className="text-[11px] text-[#2563EB] dark:text-[#38BDF8]">PWA</span>
        </div>
      </Link>
    );
  }

  return (
    <article
      onClick={() => navigate(`/apps/${app.slug}`)}
      onMouseEnter={handlePrefetch}
      onTouchStart={handlePrefetch}
      className="group relative flex w-full min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-[#FACC15]/80 hover:shadow-lg dark:border-slate-800 dark:bg-[#11192E]/95"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FACC15] via-[#38BDF8] to-[#2563EB] opacity-0 transition group-hover:opacity-100" />
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <AppIcon
              src={app.iconUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-12 w-12 shrink-0 rounded-2xl bg-slate-100 object-cover shadow-sm ring-1 ring-slate-200/60 sm:h-14 sm:w-14 dark:bg-slate-800 dark:ring-slate-700"
            />
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-1 text-sm font-bold text-slate-900 group-hover:text-[#2563EB] sm:text-base dark:text-white dark:group-hover:text-[#38BDF8]">
                {title}
              </h3>
              <p className="line-clamp-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {app.publisherName}
              </p>
              {categoryName && (
                <span className="mt-1 inline-block max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {categoryName}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleFav}
            aria-label={fav ? t.app.favorited : t.app.favorite}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
              fav
                ? 'border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-900/50 dark:bg-rose-950/50'
                : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800/80'
            }`}
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-rose-500' : ''}`} />
          </button>
        </div>

        <p className="mt-3 line-clamp-2 text-xs leading-[1.75] text-slate-600 dark:text-slate-400">
          {shortDesc}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#F59E0B]" />
            <span>{app.ratingAverage > 0 ? app.ratingAverage.toFixed(1) : '—'}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Download className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#38BDF8]" />
            <span>{app.installClicksCount}</span>
          </span>
          {app.supportsOffline && (
            <span
              title={t.home.featureOfflineTitle}
              className="inline-flex items-center text-emerald-600 dark:text-emerald-400"
            >
              <WifiOff className="h-3.5 w-3.5" />
            </span>
          )}
        </div>

        <Link
          to={`/apps/${app.slug}`}
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 whitespace-nowrap rounded-full bg-[#FACC15] px-3.5 py-1.5 text-[11px] font-extrabold text-[#182860] shadow-xs transition hover:bg-yellow-300 active:scale-[0.97]"
        >
          {t.app.install}
        </Link>
      </div>
    </article>
  );
};

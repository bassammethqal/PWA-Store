import React from 'react';
import { Link } from 'react-router-dom';
import { AppCard } from '../components/AppCard';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useAuth } from '../contexts/AuthContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { useLocale } from '../contexts/LocaleContext';

export const FavoritesPage: React.FC = () => {
  const { t } = useLocale();
  const { isAuthenticated } = useAuth();
  const { favorites, loading } = useFavorites();

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-[#11192E]">
        <Icon3D name="empty-favorites" size={80} />
        <h1 className="mt-4 text-xl font-extrabold text-[#182860] dark:text-white">{t.favorites.title}</h1>
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{t.app.loginToInteract}</p>
        <Link to="/login" className="mt-5 rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Icon3D name="empty-favorites" size={44} />
        <div>
          <h1 className="text-2xl font-extrabold text-[#182860] dark:text-white">{t.favorites.title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.favorites.subtitle}</p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-[#11192E]">
          <Icon3D name="empty-favorites" size={76} />
          <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">{t.favorites.emptyTitle}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.favorites.emptyDesc}</p>
          <Link to="/" className="mt-5 rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-bold text-white">
            {t.favorites.browseStore}
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {favorites.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
};

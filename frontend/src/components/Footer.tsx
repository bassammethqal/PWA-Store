import React from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../contexts/LocaleContext';

export const Footer: React.FC = () => {
  const { locale, t } = useLocale();

  return (
    <footer className="mt-14 w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 text-sm text-slate-600 shadow-2xs backdrop-blur-md dark:border-slate-800 dark:bg-[#0E1528]/90 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-7 text-center sm:px-6 lg:flex-row lg:text-start">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <img src="/logo-icon.png" alt="PWA Store" className="h-7 w-7 shrink-0 object-contain" />
          <span className="font-bold text-[#182860] dark:text-white">{t.brand.name}</span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs">{t.brand.tagline}</span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="grid w-full max-w-sm grid-cols-3 gap-x-3 gap-y-2.5 text-xs font-semibold sm:flex sm:w-auto sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-5"
        >
          <Link to="/" className="truncate hover:text-[#2563EB] dark:hover:text-[#38BDF8]">
            {t.nav.home}
          </Link>
          <Link to="/categories" className="truncate hover:text-[#2563EB] dark:hover:text-[#38BDF8]">
            {t.nav.categories}
          </Link>
          <Link to="/search" className="truncate hover:text-[#2563EB] dark:hover:text-[#38BDF8]">
            {t.nav.search}
          </Link>
          <Link to="/favorites" className="truncate hover:text-[#2563EB] dark:hover:text-[#38BDF8]">
            {t.nav.favorites}
          </Link>
          <Link to="/profile" className="truncate hover:text-[#2563EB] dark:hover:text-[#38BDF8]">
            {t.nav.profile}
          </Link>
        </nav>

        <p className="text-xs leading-relaxed text-slate-400">
          © {new Date().getFullYear()} PWA Store — {locale === 'ar' ? 'تطبيقات ويب تقدمية فقط' : 'PWA Apps Only'}
        </p>
      </div>
    </footer>
  );
};

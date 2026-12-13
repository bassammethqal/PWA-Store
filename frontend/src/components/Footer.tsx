import React from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../contexts/LocaleContext';

export const Footer: React.FC = () => {
  const { locale, t } = useLocale();

  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white py-8 text-sm text-slate-600 dark:border-slate-800 dark:bg-[#0E1528] dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <img src="/logo-icon.png" alt="PWA Store" className="h-7 w-7 object-contain" />
          <span className="font-bold text-[#182860] dark:text-white">{t.brand.name}</span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs">{t.brand.tagline}</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <Link to="/" className="hover:text-[#2563EB]">{t.nav.home}</Link>
          <Link to="/categories" className="hover:text-[#2563EB]">{t.nav.categories}</Link>
          <Link to="/search" className="hover:text-[#2563EB]">{t.nav.search}</Link>
          <Link to="/favorites" className="hover:text-[#2563EB]">{t.nav.favorites}</Link>
          <Link to="/profile" className="hover:text-[#2563EB]">{t.nav.profile}</Link>
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} PWA Store — {locale === 'ar' ? 'تطبيقات ويب تقدمية فقط' : 'PWA Apps Only'}
        </p>
      </div>
    </footer>
  );
};

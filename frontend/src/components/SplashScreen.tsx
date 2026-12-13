import React, { useEffect, useState } from 'react';
import { useLocale } from '../contexts/LocaleContext';

export const SplashScreen: React.FC = () => {
  const { t } = useLocale();
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>(() => {
    if (sessionStorage.getItem('pwa_store_splash_seen') === '1') {
      return 'done';
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'done') return;

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 320);

    const doneTimer = window.setTimeout(() => {
      sessionStorage.setItem('pwa_store_splash_seen', '1');
      setPhase('done');
    }, 550);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#F8FAFC] via-white to-[#EFF6FF] transition-opacity duration-300 dark:from-[#0A0F1D] dark:via-[#0F172A] dark:to-[#182860] ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-8 rounded-full bg-[#38BDF8]/20 blur-2xl dark:bg-[#2563EB]/25" />
        <div className="relative mb-5 flex h-28 w-28 items-center justify-center rounded-3xl bg-white p-4 shadow-xl ring-1 ring-slate-200/70 transition-transform duration-500 dark:bg-[#111C35] dark:ring-slate-700/60">
          <img
            src="/logo-thumb.png"
            alt="PWA Store"
            decoding="async"
            fetchPriority="high"
            className="h-full w-full object-contain"
          />
        </div>
        <h2 className="relative text-2xl font-extrabold tracking-tight text-[#182860] dark:text-white">
          {t.brand.name}
        </h2>
        <p className="relative mt-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#38BDF8]">
          {t.brand.tagline}
        </p>
        <div className="relative mt-6 h-1 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-full origin-start animate-pulse rounded-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#FACC15]" />
        </div>
      </div>
    </div>
  );
};

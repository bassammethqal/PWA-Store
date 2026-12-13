import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  ShieldCheck,
  Sparkles,
  Star,
  WifiOff,
} from 'lucide-react';
import { AppCard } from '../components/AppCard';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useLocale } from '../contexts/LocaleContext';
import { apiClient } from '../services/api';
import type { ApiEnvelope, BannerItem, CategoryItem, HomepageSectionItem } from '../types/api';

interface HomepagePayload {
  banners: BannerItem[];
  sections: HomepageSectionItem[];
  categories: CategoryItem[];
}

export const HomePage: React.FC = () => {
  const { locale, t } = useLocale();
  const [data, setData] = useState<HomepagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [authToast, setAuthToast] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<ApiEnvelope<HomepagePayload>>('/storefront/homepage')
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setData(res.data.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAuthNotice = (reason: 'auth' | 'verify') => {
    setAuthToast(reason === 'auth' ? t.app.loginToInteract : t.app.verifyEmailPrompt);
    window.setTimeout(() => setAuthToast(null), 4000);
  };

  const activeBanner = data?.banners?.[bannerIdx] ?? null;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  const marqueeItems =
    locale === 'ar'
      ? [
          'PWA Store — متجر تطبيقات الويب التقدمية',
          'تثبيت مباشر بدون APK',
          'فحص HTTPS وManifest موثوق',
          'دعم العمل دون اتصال بالإنترنت',
          'تجربة متكاملة على Android وiPhone والكمبيوتر',
          'أذكى · أسهل · معاً',
        ]
      : [
          'PWA Store — Curated Web App Marketplace',
          'Instant Install · Zero APK',
          'Verified HTTPS & Web Manifest',
          'Offline Ready Service Workers',
          'Built for Android, iPhone, Tablet & Desktop',
          'SMARTER · EASIER · TOGETHER',
        ];

  const bApp = activeBanner?.targetApplication ?? null;

  return (
    <div className="space-y-10">
      {authToast && (
        <div className="fixed bottom-20 end-4 z-40 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 shadow-lg lg:bottom-6 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          {authToast}
        </div>
      )}

      {/* Asymmetric Editorial Hero Stage + Living PWA Canvas */}
      {activeBanner && (
        <section className="animate-fade-up relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0F1B44] via-[#182860] to-[#2563EB] p-5 text-white shadow-xl sm:rounded-[2rem] sm:p-8 lg:p-10">
          {/* Precision atmospheric layers */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="pointer-events-none absolute -top-24 -end-20 h-72 w-72 rounded-full bg-[#38BDF8]/30 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-24 start-8 h-60 w-60 rounded-full bg-[#FACC15]/25 blur-[90px]" />

          {/* Corner architectural registration marks */}
          <span className="pointer-events-none absolute top-4 start-4 h-3 w-3 border-t-2 border-s-2 border-white/30" />
          <span className="pointer-events-none absolute top-4 end-4 h-3 w-3 border-t-2 border-e-2 border-white/30" />
          <span className="pointer-events-none absolute bottom-4 start-4 h-3 w-3 border-b-2 border-s-2 border-white/30" />
          <span className="pointer-events-none absolute bottom-4 end-4 h-3 w-3 border-b-2 border-e-2 border-white/30" />

          <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Editorial Copy (7 columns) */}
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold backdrop-blur-md">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                <span className="text-[#FACC15]">{t.home.featuredBadge}</span>
                <span className="text-white/40">|</span>
                <span className="font-mono text-[11px] tracking-wider text-sky-200">
                  {t.home.pwaReadyBadge}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold leading-[1.18] sm:text-4xl">
                {locale === 'ar' ? activeBanner.titleAr : activeBanner.titleEn || activeBanner.titleAr}
              </h1>

              {(activeBanner.subtitleAr || activeBanner.subtitleEn) && (
                <p className="max-w-xl text-sm leading-[1.8] text-blue-100/95 sm:text-base">
                  {locale === 'ar'
                    ? activeBanner.subtitleAr
                    : activeBanner.subtitleEn || activeBanner.subtitleAr}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {bApp ? (
                  <Link
                    to={`/apps/${bApp.slug}`}
                    className="group inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-6 py-3 text-xs font-extrabold text-[#182860] shadow-lg shadow-amber-500/20 transition hover:bg-yellow-300 active:scale-[0.98]"
                  >
                    <Download className="h-4 w-4 transition-transform group-hover:-translate-y-0.5" />
                    <span>{t.home.installNow}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </Link>
                ) : activeBanner.targetUrl ? (
                  <a
                    href={activeBanner.targetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-6 py-3 text-xs font-extrabold text-[#182860] shadow-lg transition hover:bg-yellow-300 active:scale-[0.98]"
                  >
                    <span>{t.home.installNow}</span>
                  </a>
                ) : null}

                {data && data.banners.length > 1 && (
                  <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-xs">
                    {data.banners.map((b, i) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBannerIdx(i)}
                        aria-label={`Banner ${i + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          i === bannerIdx ? 'w-7 bg-[#FACC15]' : 'w-2 bg-white/40 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Living Software Canvas Mockup (5 columns) */}
            {bApp && (
              <div className="min-w-0 lg:col-span-5">
                <Link
                  to={`/apps/${bApp.slug}`}
                  className="group block overflow-hidden rounded-2xl border border-white/20 bg-[#0A1330]/75 shadow-2xl backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-[#38BDF8]/60"
                >
                  {/* Realistic PWA Window Topbar */}
                  <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-2.5 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="inline-flex items-center gap-1.5 truncate font-mono text-[10px] text-sky-200/80">
                      <Globe className="h-3 w-3 text-[#38BDF8]" />
                      {bApp.appUrl.replace(/^https?:\/\//, '').split('/')[0]}
                    </span>
                    <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      HTTPS
                    </span>
                  </div>

                  {/* Interactive Spotlight Body */}
                  <div className="space-y-4 p-5">
                    <div className="flex items-center gap-4">
                      <div className="relative shrink-0">
                        <img
                          src={bApp.iconUrl || '/logo-icon.png'}
                          alt=""
                          className="h-16 w-16 rounded-2xl bg-white object-cover shadow-lg ring-2 ring-white/25 transition duration-300 group-hover:scale-105"
                        />
                        <span className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#FACC15] text-[10px] font-black text-[#182860] shadow-xs">
                          ✓
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-extrabold text-white">
                          {locale === 'ar' ? bApp.nameAr : bApp.nameEn}
                        </p>
                        <p className="truncate text-xs text-sky-200/85">{bApp.publisherName}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-bold text-[#FACC15]">
                            <Star className="h-3 w-3 fill-[#FACC15]" />
                            {bApp.ratingAverage.toFixed(1)}
                          </span>
                          <span className="font-mono text-sky-100/80">v{bApp.currentVersion}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5 text-center text-[11px]">
                      <div>
                        <span className="block font-mono text-xs font-extrabold text-white">
                          {bApp.installClicksCount}
                        </span>
                        <span className="text-[10px] text-sky-200/75">
                          {locale === 'ar' ? 'تثبيت' : 'Installs'}
                        </span>
                      </div>
                      <div className="border-x border-white/10">
                        <span className="block font-mono text-xs font-extrabold text-[#38BDF8]">
                          {bApp.supportsOffline ? 'OFFLINE' : 'ONLINE'}
                        </span>
                        <span className="text-[10px] text-sky-200/75">
                          {locale === 'ar' ? 'النمط' : 'Mode'}
                        </span>
                      </div>
                      <div>
                        <span className="block font-mono text-xs font-extrabold text-[#FACC15]">PWA</span>
                        <span className="text-[10px] text-sky-200/75">
                          {locale === 'ar' ? 'جاهز' : 'Ready'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Bidirectional Kinetic Trust Strip */}
      <div className="marquee-wrapper overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 py-2.5 shadow-2xs backdrop-blur-md dark:border-slate-800 dark:bg-[#10182E]/85">
        <div className="animate-marquee items-center gap-8 text-xs font-bold text-[#182860] dark:text-sky-200">
          {[...marqueeItems, ...marqueeItems].map((text, idx) => (
            <span key={idx} className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] dark:bg-[#38BDF8]" />
              <span>{text}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Dynamic Storefront Sections */}
      {data?.sections.map((section, sectionIndex) => {
        if (section.sectionType === 'CATEGORIES') {
          return (
            <section key={section.id} className="animate-fade-up stagger-1 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-5 w-5 text-[#2563EB] dark:text-[#38BDF8]" />
                  <h2 className="font-display text-lg font-extrabold text-[#182860] sm:text-xl dark:text-white">
                    {locale === 'ar' ? section.titleAr : section.titleEn}
                  </h2>
                </div>
                <Link
                  to="/categories"
                  className="group inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB] transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-[#38BDF8]"
                >
                  <span>{t.home.seeAll}</span>
                  {locale === 'ar' ? (
                    <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  ) : (
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  )}
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {data.categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/search?category=${encodeURIComponent(cat.slug)}`}
                    className="group relative flex flex-col items-center overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-4 text-center shadow-xs transition duration-200 hover:-translate-y-1 hover:border-[#2563EB]/45 hover:shadow-lg active:scale-[0.98] dark:border-slate-800 dark:bg-[#11192E]/95"
                  >
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#FACC15] opacity-0 transition group-hover:opacity-100" />
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 transition group-hover:scale-105 group-hover:bg-blue-50/70 dark:bg-slate-800/80 dark:ring-slate-700">
                      <Icon3D name={cat.slug} size={44} />
                    </div>
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {locale === 'ar' ? cat.nameAr : cat.nameEn}
                    </span>
                    <span className="mt-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {cat.appsCount ?? 0} {locale === 'ar' ? 'تطبيق' : 'apps'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        }

        if (section.sectionType === 'MOST_DOWNLOADED') {
          return (
            <section key={section.id} className="animate-fade-up stagger-2 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Icon3D name="most_downloaded" size={34} />
                  <h2 className="font-display text-lg font-extrabold text-[#182860] sm:text-xl dark:text-white">
                    {locale === 'ar' ? section.titleAr : section.titleEn}
                  </h2>
                </div>
                <Link
                  to="/search?sort=most_downloaded"
                  className="group inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB] transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-[#38BDF8]"
                >
                  <span>{t.home.seeAll}</span>
                  {locale === 'ar' ? (
                    <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  ) : (
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  )}
                </Link>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {section.apps.slice(0, 9).map((app, idx) => {
                  const rankBadgeStyle =
                    idx === 0
                      ? 'bg-[#FACC15] text-[#182860] ring-2 ring-amber-300/60'
                      : idx === 1
                        ? 'bg-[#38BDF8]/25 text-[#182860] dark:bg-sky-500/25 dark:text-sky-200'
                        : idx === 2
                          ? 'bg-[#2563EB]/15 text-[#2563EB] dark:bg-blue-500/20 dark:text-sky-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

                  return (
                    <Link
                      key={app.id}
                      to={`/apps/${app.slug}`}
                      className="group flex w-full min-w-0 items-center gap-3.5 rounded-2xl border border-slate-200/85 bg-white/95 p-3.5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/45 hover:shadow-md active:scale-[0.99] dark:border-slate-800 dark:bg-[#11192E]/95"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-black ${rankBadgeStyle}`}
                      >
                        {idx + 1}
                      </span>
                      <img
                        src={app.iconUrl || '/logo-icon.png'}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-xs ring-1 ring-slate-200/70 transition group-hover:scale-105 dark:ring-slate-700"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold text-slate-900 group-hover:text-[#2563EB] dark:text-white dark:group-hover:text-[#38BDF8]">
                          {locale === 'ar' ? app.nameAr : app.nameEn}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {app.primaryCategory
                            ? locale === 'ar'
                              ? app.primaryCategory.nameAr
                              : app.primaryCategory.nameEn
                            : app.publisherName}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="h-3 w-3 fill-[#FACC15] text-[#F59E0B]" />
                            {app.ratingAverage > 0 ? app.ratingAverage.toFixed(1) : '—'}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono">{app.installClicksCount}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        }

        const sectionIconMap: Record<string, string> = {
          FEATURED: 'featured',
          RECOMMENDED: 'recommended',
          TOP_RATED: 'top_rated',
          NEWEST: 'newest',
          RECENTLY_UPDATED: 'recently_updated',
          GAMES: 'games',
        };

        const sortQueryMap: Record<string, string> = {
          TOP_RATED: 'top_rated',
          NEWEST: 'newest',
          RECENTLY_UPDATED: 'recently_updated',
          GAMES: 'most_downloaded',
        };

        const staggerClass = sectionIndex <= 1 ? 'stagger-1' : sectionIndex === 2 ? 'stagger-2' : 'stagger-3';

        return (
          <section key={section.id} className={`animate-fade-up ${staggerClass} min-w-0 space-y-4`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon3D name={sectionIconMap[section.sectionType] || 'featured'} size={34} className="shrink-0" />
                <h2 className="truncate font-display text-base font-extrabold text-[#182860] sm:text-xl dark:text-white">
                  {locale === 'ar' ? section.titleAr : section.titleEn}
                </h2>
              </div>
              <Link
                to={
                  section.sectionType === 'GAMES'
                    ? '/search?category=games'
                    : `/search?sort=${sortQueryMap[section.sectionType] || 'relevance'}`
                }
                className="group inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB] transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-[#38BDF8]"
              >
                <span>{t.home.seeAll}</span>
                {locale === 'ar' ? (
                  <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                ) : (
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </Link>
            </div>

            {section.sectionType === 'RECOMMENDED' || section.sectionType === 'GAMES' ? (
              <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2">
                {section.apps.map((app) => (
                  <AppCard key={app.id} app={app} compact onAuthRequired={handleAuthNotice} />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {section.apps.slice(0, 6).map((app) => (
                  <AppCard key={app.id} app={app} onAuthRequired={handleAuthNotice} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {/* Asymmetric Bento Feature Showcase */}
      <section className="animate-fade-up stagger-4 relative overflow-hidden rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#11192E]/95">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#182860] sm:text-xl dark:text-white">
              {t.home.whyTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {locale === 'ar'
                ? 'هندسة تطبيقات ويب حديثة تجمع الأمان وسرعة التثبيت بدون حزم APK'
                : 'Modern progressive web architecture built for speed, offline cache, and zero-APK security'}
            </p>
          </div>
          <span className="rounded-full border border-[#2563EB]/20 bg-blue-50 px-3 py-1 font-mono text-[11px] font-bold text-[#2563EB] dark:bg-blue-950/60 dark:text-[#38BDF8]">
            WEB STANDARDS // W3C
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          {/* Primary Spotlight Feature (7 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2563EB]/15 bg-gradient-to-br from-[#F0F6FF] to-white p-5 md:col-span-7 dark:border-sky-500/20 dark:from-[#162244] dark:to-[#10182E]">
            <div className="flex items-start gap-4">
              <Icon3D name="feature-fast" size={48} className="shrink-0" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-extrabold text-[#182860] dark:text-white">
                    {t.home.featureFastTitle}
                  </h3>
                  <span className="rounded-full bg-[#2563EB]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB] dark:text-[#38BDF8]">
                    INSTANT SHELL
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-[1.8] text-slate-600 dark:text-slate-300">
                  {t.home.featureFastDesc}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-[11px] font-bold dark:border-slate-700/60">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <WifiOff className="h-3.5 w-3.5" />
                {t.home.featureOfflineTitle}
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400">Workbox Cache + Service Worker</span>
            </div>
          </div>

          {/* Secondary Telemetry Feature (5 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/90 p-5 md:col-span-5 dark:border-slate-800 dark:bg-[#0D1426]">
            <div className="flex items-start gap-3.5">
              <Icon3D name="feature-shield" size={44} className="shrink-0" />
              <div>
                <h3 className="font-display text-base font-extrabold text-[#182860] dark:text-white">
                  {t.home.featureShieldTitle}
                </h3>
                <p className="mt-1.5 text-xs leading-[1.8] text-slate-600 dark:text-slate-300">
                  {t.home.featureShieldDesc}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[11px] font-bold shadow-2xs dark:bg-[#141D36]">
              <span className="text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'بروتوكول الأمان الإلزامي' : 'Mandatory Transport'}
              </span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">HTTPS + TLS 1.3</span>
            </div>
          </div>

          {/* Bottom Pair (6 + 6) */}
          <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 md:col-span-6 dark:border-slate-800 dark:bg-[#0D1426]">
            <Icon3D name="feature-offline" size={42} className="shrink-0" />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#182860] dark:text-white">
                {t.home.featureOfflineTitle}
              </h3>
              <p className="mt-1 text-xs leading-[1.8] text-slate-600 dark:text-slate-400">
                {t.home.featureOfflineDesc}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 md:col-span-6 dark:border-slate-800 dark:bg-[#0D1426]">
            <Icon3D name="feature-devices" size={42} className="shrink-0" />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#182860] dark:text-white">
                {t.home.featureDevicesTitle}
              </h3>
              <p className="mt-1 text-xs leading-[1.8] text-slate-600 dark:text-slate-400">
                {t.home.featureDevicesDesc}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

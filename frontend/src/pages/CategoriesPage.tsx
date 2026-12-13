import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useLocale } from '../contexts/LocaleContext';
import { fetchCategoriesTree, prefetchRoute } from '../lib/prefetch';
import { useCachedQuery } from '../lib/queryCache';

export const CategoriesPage: React.FC = () => {
  const { locale, t } = useLocale();
  const { data: categories = [], loading } = useCachedQuery('categories:tree', fetchCategoriesTree, {
    staleTime: 120_000,
    persist: true,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Icon3D name="recommended" size={44} />
        <div>
          <h1 className="text-2xl font-extrabold text-[#182860] dark:text-white">{t.nav.categories}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'استكشف التصنيفات الرئيسية والفرعية لتطبيقات الويب التقدمية'
              : 'Explore main and nested categories of Progressive Web Apps'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FACC15]/80 hover:shadow-md dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FACC15] via-[#38BDF8] to-[#2563EB] opacity-0 transition group-hover:opacity-100" />
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <Icon3D name={cat.slug} size={50} />
                  <span className="rounded-full border border-amber-300/70 bg-[#FACC15]/20 px-2.5 py-1 text-xs font-extrabold text-[#182860] dark:border-[#FACC15]/40 dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                    {cat.appsCount ?? 0} {locale === 'ar' ? 'تطبيق' : 'apps'}
                  </span>
                </div>

                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {locale === 'ar' ? cat.nameAr : cat.nameEn}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {locale === 'ar' ? cat.descriptionAr : cat.descriptionEn}
                </p>

                {cat.children && cat.children.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cat.children.map((sub) => (
                      <Link
                        key={sub.id}
                        to={`/search?category=${encodeURIComponent(sub.slug)}`}
                        onMouseEnter={() => prefetchRoute(`/search?category=${encodeURIComponent(sub.slug)}`)}
                        onFocus={() => prefetchRoute(`/search?category=${encodeURIComponent(sub.slug)}`)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {locale === 'ar' ? sub.nameAr : sub.nameEn}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link
                  to={`/search?category=${encodeURIComponent(cat.slug)}`}
                  onMouseEnter={() => prefetchRoute(`/search?category=${encodeURIComponent(cat.slug)}`)}
                  onFocus={() => prefetchRoute(`/search?category=${encodeURIComponent(cat.slug)}`)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline dark:text-[#38BDF8]"
                >
                  <span>{locale === 'ar' ? 'تصفح التطبيقات' : 'Explore apps'}</span>
                  {locale === 'ar' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

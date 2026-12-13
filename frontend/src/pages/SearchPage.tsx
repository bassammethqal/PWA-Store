import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AppCard } from '../components/AppCard';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useLocale } from '../contexts/LocaleContext';
import { apiClient } from '../services/api';
import type { ApiEnvelope, AppCardItem, CategoryItem } from '../types/api';

export const SearchPage: React.FC = () => {
  const { locale, t } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'relevance';
  const minRating = searchParams.get('minRating') || '';

  const [input, setInput] = useState(q);
  const [apps, setApps] = useState<AppCardItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setInput(q);
  }, [q]);

  useEffect(() => {
    apiClient
      .get<ApiEnvelope<CategoryItem[]>>('/categories')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setCategories(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<ApiEnvelope<{ items: AppCardItem[]; meta: { total: number } }>>('/apps', {
        params: {
          search: q || undefined,
          category: category || undefined,
          sort,
          minRating: minRating || undefined,
          perPage: 24,
        },
      })
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setApps(res.data.data.items);
          setTotal(res.data.data.meta.total);
        }
      })
      .catch(() => setApps([]))
      .finally(() => setLoading(false));
  }, [q, category, sort, minRating]);

  const updateFilter = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val) next.delete(key);
    else next.set(key, val);
    setSearchParams(next);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="mb-3 text-xl font-extrabold text-[#182860] dark:text-white">{t.search.title}</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilter('q', input.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.search.placeholder}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-10 pe-4 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-xl bg-[#2563EB] px-6 text-sm font-bold text-white hover:bg-[#1D4ED8]"
          >
            {t.search.button}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </div>

          <select
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            aria-label={t.search.allCategories}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t.search.allCategories}</option>
            {categories.map((c) => (
              <React.Fragment key={c.id}>
                <option value={c.slug}>{locale === 'ar' ? c.nameAr : c.nameEn}</option>
                {c.children?.map((sub) => (
                  <option key={sub.id} value={sub.slug}>
                    — {locale === 'ar' ? sub.nameAr : sub.nameEn}
                  </option>
                ))}
              </React.Fragment>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => updateFilter('minRating', e.target.value)}
            aria-label={t.search.minRating}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t.search.anyRating}</option>
            <option value="4.5">4.5 ★+</option>
            <option value="4">4.0 ★+</option>
            <option value="3">3.0 ★+</option>
          </select>

          <select
            value={sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            aria-label={t.search.sortBy}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="relevance">{t.search.sortRelevance}</option>
            <option value="most_downloaded">{t.search.sortDownloads}</option>
            <option value="top_rated">{t.search.sortRating}</option>
            <option value="newest">{t.search.sortNewest}</option>
            <option value="recently_updated">{t.search.sortUpdated}</option>
          </select>

          <span className="ms-auto text-xs font-bold text-slate-500">
            {total} {t.search.resultsCount}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-[#11192E]">
          <Icon3D name="empty-search" size={76} />
          <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">{t.search.emptyTitle}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.search.emptyDesc}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {apps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
};

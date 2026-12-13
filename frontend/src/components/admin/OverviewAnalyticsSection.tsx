import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Flag,
  Layers,
  MousePointerClick,
  Package,
  RefreshCw,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { useLocale } from '../../contexts/LocaleContext';
import { useCachedQuery } from '../../lib/queryCache';
import { apiClient } from '../../services/api';
import type { ApiEnvelope } from '../../types/api';
import type { AnalyticsPayload, ChartPoint, DashboardPayload } from './adminTypes';

const TrendChart: React.FC<{ data: ChartPoint[]; locale: 'ar' | 'en' }> = ({ data, locale }) => {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.views, d.installClicks, d.confirmedInstalls)),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
            {locale === 'ar' ? 'الزيارات' : 'Page Views'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            {locale === 'ar' ? 'نقرات التثبيت' : 'Install Clicks'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            {locale === 'ar' ? 'تثبيتات مؤكدة' : 'Confirmed Installs'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-14 items-end gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 pt-8 dark:border-slate-800 dark:bg-[#0B1224]" style={{ gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))` }}>
        {data.map((pt) => {
          const hViews = Math.max(4, Math.round((pt.views / maxVal) * 120));
          const hClicks = Math.max(4, Math.round((pt.installClicks / maxVal) * 120));
          const hConf = Math.max(3, Math.round((pt.confirmedInstalls / maxVal) * 120));
          return (
            <div
              key={pt.date}
              title={`${pt.date}: ${pt.views} views · ${pt.installClicks} clicks · ${pt.confirmedInstalls} installs`}
              className="group flex flex-col items-center gap-1.5"
            >
              <div className="flex h-32 items-end gap-0.5">
                <div
                  className="w-2 rounded-t bg-[#2563EB]/85 transition-all group-hover:bg-[#2563EB]"
                  style={{ height: `${hViews}px` }}
                />
                <div
                  className="w-2 rounded-t bg-[#10B981]/85 transition-all group-hover:bg-[#10B981]"
                  style={{ height: `${hClicks}px` }}
                />
                <div
                  className="w-1.5 rounded-t bg-[#F59E0B]/85 transition-all group-hover:bg-[#F59E0B]"
                  style={{ height: `${hConf}px` }}
                />
              </div>
              <span className="text-[10px] font-medium text-slate-400">
                {pt.date.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const OverviewSection: React.FC<{ onNavigateTab: (tab: string) => void }> = ({ onNavigateTab }) => {
  const { locale } = useLocale();
  const { data: queryData, loading, refetch } = useCachedQuery<DashboardPayload | null>(
    'admin:dashboard',
    async () => {
      const res = await apiClient.get<ApiEnvelope<DashboardPayload>>('/admin/dashboard');
      return res.data?.success && res.data.data ? res.data.data : null;
    },
    { staleTime: 20_000, keepPreviousData: true },
  );
  const data = queryData ?? null;
  const load = () => refetch();

  if (loading && !data) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    );
  }

  if (!data) return null;
  const { kpis } = data;

  const kpiCards = [
    {
      label: locale === 'ar' ? 'إجمالي المستخدمين' : 'Total Users',
      value: kpis.totalUsers,
      icon: Users,
      tone: 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-sky-300',
      tab: 'users',
    },
    {
      label: locale === 'ar' ? 'المطورون المعتمدون' : 'Developers',
      value: kpis.totalDevelopers,
      icon: UserCheck,
      tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300',
      tab: 'developers',
    },
    {
      label: locale === 'ar' ? 'التطبيقات المنشورة' : 'Published Apps',
      value: kpis.publishedApps,
      icon: Package,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
      tab: 'apps',
    },
    {
      label: locale === 'ar' ? 'تطبيقات بانتظار المراجعة' : 'Pending App Reviews',
      value: kpis.pendingApps,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
      tab: 'submissions',
    },
    {
      label: locale === 'ar' ? 'طلبات المطورين المعلقة' : 'Developer Requests',
      value: kpis.pendingDeveloperRequests,
      icon: Layers,
      tone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
      tab: 'developers',
    },
    {
      label: locale === 'ar' ? 'متوسط التقييم العام' : 'Avg Store Rating',
      value: `${kpis.averageRating.toFixed(2)} (${kpis.totalReviews})`,
      icon: Star,
      tone: 'bg-yellow-50 text-amber-500 dark:bg-yellow-950/40 dark:text-amber-300',
      tab: 'reviews',
    },
    {
      label: locale === 'ar' ? 'إجمالي الزيارات' : 'Total Page Views',
      value: kpis.totalPageViews,
      icon: Eye,
      tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
      tab: 'analytics',
    },
    {
      label: locale === 'ar' ? 'ضغطات التثبيت' : 'Install Clicks',
      value: `${kpis.totalInstallClicks} (${kpis.totalConfirmedInstalls} ${locale === 'ar' ? 'مؤكد' : 'ok'})`,
      icon: MousePointerClick,
      tone: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300',
      tab: 'analytics',
    },
    {
      label: locale === 'ar' ? 'تحديثات قيد المراجعة' : 'Pending Updates',
      value: kpis.pendingUpdates,
      icon: Download,
      tone: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-300',
      tab: 'versions',
    },
    {
      label: locale === 'ar' ? 'البلاغات المعلقة' : 'Open Reports',
      value: kpis.pendingReports,
      icon: Flag,
      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300',
      tab: 'reviews',
    },
  ];

  const maxCatCount = Math.max(1, ...data.categoryBreakdown.map((c) => c.appsCount));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'النظرة العامة للمتجر' : 'Store Operations Overview'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'إحصائيات حية ومباشرة من قاعدة بيانات Supabase PostgreSQL'
              : 'Live operational metrics pulled directly from Supabase PostgreSQL'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {locale === 'ar' ? 'تحديث البيانات' : 'Refresh'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-start shadow-xs transition hover:-translate-y-0.5 hover:border-[#2563EB]/40 dark:border-slate-800 dark:bg-[#111936]"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{card.label}</p>
                <p className="mt-1.5 text-xl font-extrabold text-[#182860] dark:text-white">{card.value}</p>
              </div>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 xl:col-span-2 dark:border-slate-800 dark:bg-[#111936]">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#182860] dark:text-white">
              <BarChart3 className="h-4 w-4 text-[#2563EB]" />
              {locale === 'ar' ? 'نشاط آخر 14 يوماً' : 'Last 14 Days Activity'}
            </h3>
          </div>
          <TrendChart data={data.chartSeries} locale={locale} />
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-[#182860] dark:text-white">
            <Layers className="h-4 w-4 text-[#2563EB]" />
            {locale === 'ar' ? 'توزيع التطبيقات حسب التصنيف' : 'Apps by Category'}
          </h3>
          <div className="space-y-3">
            {data.categoryBreakdown.map((cat) => (
              <div key={cat.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-200">
                    {locale === 'ar' ? cat.nameAr : cat.nameEn}
                  </span>
                  <span className="text-slate-500">{cat.appsCount}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8]"
                    style={{ width: `${Math.max(6, Math.round((cat.appsCount / maxCatCount) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#182860] dark:text-white">
            <Activity className="h-4 w-4 text-[#2563EB]" />
            {locale === 'ar' ? 'آخر العمليات الإدارية المسجلة' : 'Recent Admin Activity'}
          </h3>
        </div>
        {data.recentActivity.length === 0 ? (
          <p className="text-xs text-slate-500">{locale === 'ar' ? 'لا توجد عمليات مسجلة بعد.' : 'No activity logs yet.'}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentActivity.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="font-bold text-[#182860] dark:text-white">{log.action}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {log.entityType}
                  </span>
                </div>
                <div className="text-slate-500">
                  {log.actor?.username ?? 'system'} · {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AnalyticsSection: React.FC = () => {
  const { locale } = useLocale();
  const [days, setDays] = useState(14);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<ApiEnvelope<AnalyticsPayload>>('/admin/analytics', { params: { days } })
      .then((res) => {
        if (res.data?.success && res.data.data) setData(res.data.data);
      })
      .finally(() => setLoading(false));
  }, [days]);

  if (loading && !data) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'الإحصائيات والتقارير' : 'Analytics & Insights'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar' ? 'مؤشرات الأداء والتثبيت والزيارات الفعلية' : 'Real traffic, install clicks, and top-performing PWAs'}
          </p>
        </div>
        <div className="flex gap-2">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                days === d
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              {d} {locale === 'ar' ? 'يوم' : 'Days'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <p className="text-xs text-slate-500">{locale === 'ar' ? 'المستخدمون' : 'Total Users'}</p>
          <p className="mt-1 text-2xl font-extrabold text-[#182860] dark:text-white">{data.summary.totalUsers}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <p className="text-xs text-slate-500">{locale === 'ar' ? 'إجمالي الزيارات' : 'Page Views'}</p>
          <p className="mt-1 text-2xl font-extrabold text-[#2563EB]">{data.summary.totalPageViews}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <p className="text-xs text-slate-500">{locale === 'ar' ? 'نقرات التثبيت' : 'Install Clicks'}</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">{data.summary.totalInstallClicks}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <p className="text-xs text-slate-500">{locale === 'ar' ? 'طلبات النشر المعلقة' : 'Pending Queue'}</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-500">{data.summary.pendingQueueCount}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
        <TrendChart data={data.timeSeries} locale={locale} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 xl:col-span-2 dark:border-slate-800 dark:bg-[#111936]">
          <h3 className="mb-4 text-base font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'أعلى التطبيقات أداءً' : 'Top Performing Applications'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 text-start">{locale === 'ar' ? 'التطبيق' : 'App'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'الزيارات' : 'Views'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'نقرات التثبيت' : 'Clicks'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'المؤكد' : 'Confirmed'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'التقييم' : 'Rating'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.topApps.map((app) => (
                  <tr key={app.id}>
                    <td className="py-2.5 font-bold text-[#182860] dark:text-white">
                      {locale === 'ar' ? app.nameAr : app.nameEn}
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{app.viewsCount}</td>
                    <td className="py-2.5 font-semibold text-[#2563EB]">{app.installClicksCount}</td>
                    <td className="py-2.5 text-emerald-600">{app.confirmedInstallsCount}</td>
                    <td className="py-2.5 text-amber-500">★ {app.ratingAverage.toFixed(1)} ({app.reviewsCount})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
          <h3 className="mb-4 text-base font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'توزيع المنصات' : 'Platform Breakdown'}
          </h3>
          {data.platformBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">{locale === 'ar' ? 'لا توجد أحداث تثبيت مسجلة بعد.' : 'No platform events yet.'}</p>
          ) : (
            <div className="space-y-3">
              {data.platformBreakdown.map((item) => (
                <div key={item.platform} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold dark:bg-[#0B1224]">
                  <span className="text-slate-700 dark:text-slate-200">{item.platform}</span>
                  <span className="text-[#2563EB]">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

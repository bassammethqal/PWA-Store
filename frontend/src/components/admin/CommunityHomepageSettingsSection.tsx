import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  LayoutGrid,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  Settings,
  Trash2,
} from 'lucide-react';
import { useLocale } from '../../contexts/LocaleContext';
import { apiClient } from '../../services/api';
import type { ApiEnvelope, AppCardItem } from '../../types/api';
import {
  extractApiError,
  type AdminBannerItem,
  type AdminHomepageSectionItem,
  type AdminReportItem,
  type AdminReviewItem,
  type AuditLogItem,
  type NotificationTemplate,
} from './adminTypes';

export const ReviewsReportsSection: React.FC = () => {
  const { locale } = useLocale();
  const [tab, setTab] = useState<'reports' | 'reviews'>('reports');
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadReports = async () => {
    const res = await apiClient.get<ApiEnvelope<AdminReportItem[]>>('/admin/reports');
    if (res.data?.success && res.data.data) setReports(res.data.data);
  };

  const loadReviews = async () => {
    const res = await apiClient.get<ApiEnvelope<{ items: AdminReviewItem[] }>>('/admin/reviews', {
      params: { search: search.trim() || undefined },
    });
    if (res.data?.success && res.data.data) setReviews(res.data.data.items);
  };

  useEffect(() => {
    void loadReports();
    void loadReviews();
  }, []);

  const handleResolveReport = async (
    id: string,
    status: 'RESOLVED' | 'DISMISSED',
    actionOnReview: 'NONE' | 'HIDE' | 'DELETE',
  ) => {
    setFeedback(null);
    try {
      await apiClient.patch(`/admin/reports/${id}`, {
        status,
        actionOnReview,
        resolutionNote: `${status} (${actionOnReview})`,
      });
      setFeedback(locale === 'ar' ? 'تمت معالجة البلاغ بنجاح.' : 'Report updated.');
      await Promise.all([loadReports(), loadReviews()]);
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to resolve report'));
    }
  };

  const handleToggleReviewVisibility = async (rev: AdminReviewItem) => {
    try {
      await apiClient.patch(`/admin/reviews/${rev.id}/visibility`, { isHidden: !rev.isHidden });
      await loadReviews();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to update review visibility'));
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await apiClient.delete(`/admin/reviews/${id}`);
      setFeedback(locale === 'ar' ? 'تم حذف التعليق وتحديث تقييم التطبيق.' : 'Review deleted.');
      await loadReviews();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to delete review'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة التعليقات والتقييمات والبلاغات' : 'Reviews & Abuse Reports'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'مراجعة بلاغات المحتوى المسيء وإخفاء أو حذف التعليقات المخالفة'
              : 'Moderate abusive comments, resolve reports, and preserve accurate ratings'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              tab === 'reports'
                ? 'bg-[#2563EB] text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            {locale === 'ar' ? `البلاغات (${reports.filter((r) => r.status === 'PENDING').length})` : 'Reports'}
          </button>
          <button
            type="button"
            onClick={() => setTab('reviews')}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              tab === 'reviews'
                ? 'bg-[#2563EB] text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
            }`}
          >
            {locale === 'ar' ? 'جميع التقييمات' : 'All Reviews'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {tab === 'reports' ? (
        reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#111936]">
            {locale === 'ar' ? 'لا توجد بلاغات مسجلة.' : 'No reports submitted.'}
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#182860] dark:text-white">{rep.reason}</span>
                    <p className="text-xs text-slate-500">
                      {rep.application ? (locale === 'ar' ? rep.application.nameAr : rep.application.nameEn) : ''} ·{' '}
                      {rep.reporter?.username || 'user'}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold dark:bg-slate-800">
                    {rep.status}
                  </span>
                </div>
                {rep.review?.comment && (
                  <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-[#0B1224] dark:text-slate-300">
                    “{rep.review.comment}” — @{rep.review.user.username}
                  </p>
                )}
                {rep.status === 'PENDING' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleResolveReport(rep.id, 'RESOLVED', 'DELETE')}
                      className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {locale === 'ar' ? 'حذف التعليق وإغلاق البلاغ' : 'Delete Comment & Resolve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveReport(rep.id, 'RESOLVED', 'HIDE')}
                      className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {locale === 'ar' ? 'إخفاء التعليق' : 'Hide Comment'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveReport(rep.id, 'DISMISSED', 'NONE')}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold dark:border-slate-700"
                    >
                      {locale === 'ar' ? 'رفض البلاغ' : 'Dismiss'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === 'ar' ? 'ابحث في التعليقات...' : 'Search comments...'}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#111936] dark:text-white"
            />
            <button
              type="button"
              onClick={() => void loadReviews()}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              {locale === 'ar' ? 'بحث' : 'Search'}
            </button>
          </div>
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#182860] dark:text-white">
                    {locale === 'ar' ? rev.application.nameAr : rev.application.nameEn} · ★ {rev.rating} · @
                    {rev.user.username}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment || '—'}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleReviewVisibility(rev)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700"
                  >
                    {rev.isHidden ? <EyeOff className="h-3.5 w-3.5 text-amber-500" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReview(rev.id)}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationsManagementSection: React.FC = () => {
  const { locale } = useLocale();
  const [fcmActive, setFcmActive] = useState(false);
  const [activeTokensCount, setActiveTokensCount] = useState(0);
  const [totalNotifications, setTotalNotifications] = useState(0);
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [recent, setRecent] = useState<Array<{ id: string; titleAr: string; bodyAr: string; createdAt: string; user: { username: string } }>>([]);
  const [form, setForm] = useState({
    targetType: 'ALL' as 'ALL' | 'ROLE' | 'USER',
    targetRoleKey: 'developer',
    targetUserId: '',
    titleAr: '',
    titleEn: '',
    bodyAr: '',
    bodyEn: '',
    actionUrl: '/',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = async () => {
    const res = await apiClient.get<
      ApiEnvelope<{
        fcmActive: boolean;
        activeTokensCount: number;
        totalNotificationsCount: number;
        templates: NotificationTemplate[];
        recentNotifications: Array<{ id: string; titleAr: string; bodyAr: string; createdAt: string; user: { username: string } }>;
      }>
    >('/admin/notifications/overview');
    if (res.data?.success && res.data.data) {
      setFcmActive(res.data.data.fcmActive);
      setActiveTokensCount(res.data.data.activeTokensCount);
      setTotalNotifications(res.data.data.totalNotificationsCount);
      setTemplates(res.data.data.templates || []);
      setRecent(res.data.data.recentNotifications || []);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiClient.post<ApiEnvelope<{ sentCount: number }>>('/admin/notifications/broadcast', {
        targetType: form.targetType,
        targetRoleKey: form.targetType === 'ROLE' ? form.targetRoleKey : undefined,
        targetUserId: form.targetType === 'USER' ? form.targetUserId : undefined,
        titleAr: form.titleAr,
        titleEn: form.titleEn || undefined,
        bodyAr: form.bodyAr,
        bodyEn: form.bodyEn || undefined,
        actionUrl: form.actionUrl || '/',
      });
      setFeedback(
        locale === 'ar'
          ? `تم إرسال الإشعار إلى ${res.data?.data?.sentCount ?? 0} مستخدم.`
          : `Notification dispatched to ${res.data?.data?.sentCount ?? 0} users.`,
      );
      setForm({ ...form, titleAr: '', titleEn: '', bodyAr: '', bodyEn: '' });
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, 'Broadcast failed'));
    }
  };

  const handleAddTemplate = async () => {
    if (!form.titleAr.trim() || !form.bodyAr.trim()) return;
    const next: NotificationTemplate[] = [
      ...templates,
      {
        key: `tpl_${Date.now()}`,
        nameAr: form.titleAr.slice(0, 40),
        nameEn: (form.titleEn || form.titleAr).slice(0, 40),
        titleAr: form.titleAr,
        titleEn: form.titleEn || form.titleAr,
        bodyAr: form.bodyAr,
        bodyEn: form.bodyEn || form.bodyAr,
      },
    ];
    await apiClient.put('/admin/notifications/templates', { templates: next });
    setTemplates(next);
    setFeedback(locale === 'ar' ? 'تم حفظ القالب.' : 'Template saved.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة الإشعارات والقوالب' : 'Notifications & Push Broadcasts'}
          </h2>
          <p className="text-xs text-slate-500">
            {locale === 'ar'
              ? 'إرسال إشعارات عامة أو لمجموعات أو لمستخدم محدد عبر الجرس وFirebase FCM'
              : 'Send in-app + Firebase FCM push notifications to users and roles'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span
            className={`rounded-full px-3 py-1 ${
              fcmActive ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {fcmActive ? 'FCM Active' : locale === 'ar' ? 'داخلي (بدون FCM)' : 'In-App Fallback Active'}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {activeTokensCount} {locale === 'ar' ? 'جهاز مسجل' : 'FCM Tokens'} · {totalNotifications}{' '}
            {locale === 'ar' ? 'إشعار' : 'Total'}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <form
          onSubmit={(e) => void handleBroadcast(e)}
          className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 xl:col-span-2 dark:border-slate-800 dark:bg-[#111936]"
        >
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#182860] dark:text-white">
            <Megaphone className="h-4 w-4 text-[#2563EB]" />
            {locale === 'ar' ? 'إرسال إشعار جديد' : 'Compose Notification'}
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={form.targetType}
              onChange={(e) => setForm({ ...form, targetType: e.target.value as 'ALL' | 'ROLE' | 'USER' })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            >
              <option value="ALL">{locale === 'ar' ? 'جميع المستخدمين' : 'All Active Users'}</option>
              <option value="ROLE">{locale === 'ar' ? 'مجموعة حسب الدور' : 'By Role Group'}</option>
              <option value="USER">{locale === 'ar' ? 'مستخدم محدد (UUID)' : 'Specific User UUID'}</option>
            </select>
            {form.targetType === 'ROLE' && (
              <select
                value={form.targetRoleKey}
                onChange={(e) => setForm({ ...form, targetRoleKey: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              >
                <option value="developer">developer</option>
                <option value="user">user</option>
                <option value="content_manager">content_manager</option>
                <option value="review_moderator">review_moderator</option>
              </select>
            )}
            {form.targetType === 'USER' && (
              <input
                required
                value={form.targetUserId}
                onChange={(e) => setForm({ ...form, targetUserId: e.target.value })}
                placeholder="User UUID..."
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            )}
            <input
              value={form.actionUrl}
              onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
              placeholder="/search"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              value={form.titleAr}
              onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
              placeholder={locale === 'ar' ? 'عنوان الإشعار بالعربية' : 'Arabic Title'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
            <input
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
              placeholder={locale === 'ar' ? 'عنوان الإشعار بالإنجليزية' : 'English Title'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
          </div>
          <textarea
            required
            rows={3}
            value={form.bodyAr}
            onChange={(e) => setForm({ ...form, bodyAr: e.target.value })}
            placeholder={locale === 'ar' ? 'نص الإشعار...' : 'Notification body...'}
            className="w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <Bell className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'إرسال الإشعار' : 'Send Notification'}
            </button>
            <button
              type="button"
              onClick={() => void handleAddTemplate()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold dark:border-slate-700"
            >
              <Save className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'حفظ كقالب' : 'Save as Template'}
            </button>
          </div>
        </form>

        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
          <h3 className="text-sm font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'القوالب المحفوظة' : 'Saved Templates'}
          </h3>
          {templates.length === 0 ? (
            <p className="text-xs text-slate-500">{locale === 'ar' ? 'لا توجد قوالب محفوظة.' : 'No templates yet.'}</p>
          ) : (
            <div className="space-y-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      titleAr: tpl.titleAr,
                      titleEn: tpl.titleEn,
                      bodyAr: tpl.bodyAr,
                      bodyEn: tpl.bodyEn,
                    }))
                  }
                  className="block w-full rounded-xl border border-slate-200 p-2.5 text-start text-xs hover:border-[#2563EB] dark:border-slate-700"
                >
                  <div className="font-bold text-[#182860] dark:text-white">{tpl.titleAr}</div>
                  <div className="truncate text-slate-500">{tpl.bodyAr}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
        <h3 className="mb-3 text-sm font-extrabold text-[#182860] dark:text-white">
          {locale === 'ar' ? 'أحدث الإشعارات المرسلة' : 'Recent Sent Notifications'}
        </h3>
        <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
          {recent.slice(0, 10).map((n) => (
            <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <span className="font-bold text-[#182860] dark:text-white">{n.titleAr}</span> ·{' '}
                <span className="text-slate-600 dark:text-slate-300">{n.bodyAr}</span>
              </div>
              <span className="text-slate-400">
                @{n.user.username} · {new Date(n.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const HomepageCurationSection: React.FC = () => {
  const { locale } = useLocale();
  const [banners, setBanners] = useState<AdminBannerItem[]>([]);
  const [sections, setSections] = useState<AdminHomepageSectionItem[]>([]);
  const [apps, setApps] = useState<AppCardItem[]>([]);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [sectionEdits, setSectionEdits] = useState<Record<string, { titleAr: string; titleEn: string; sortOrder: number }>>({});
  const [bannerForm, setBannerForm] = useState({
    titleAr: '',
    titleEn: '',
    subtitleAr: '',
    targetApplicationId: '',
    sortOrder: 0,
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    const [bRes, sRes, aRes] = await Promise.all([
      apiClient.get<ApiEnvelope<AdminBannerItem[]>>('/admin/banners'),
      apiClient.get<ApiEnvelope<AdminHomepageSectionItem[]>>('/admin/homepage-sections'),
      apiClient.get<ApiEnvelope<{ items: AppCardItem[] }>>('/apps', { params: { perPage: 40 } }),
    ]);
    if (bRes.data?.success && bRes.data.data) setBanners(bRes.data.data);
    if (sRes.data?.success && sRes.data.data) {
      setSections(sRes.data.data);
      const editMap: Record<string, { titleAr: string; titleEn: string; sortOrder: number }> = {};
      for (const sec of sRes.data.data) {
        editMap[sec.id] = { titleAr: sec.titleAr, titleEn: sec.titleEn, sortOrder: sec.sortOrder };
      }
      setSectionEdits(editMap);
    }
    if (aRes.data?.success && aRes.data.data) setApps(aRes.data.data.items);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        titleAr: bannerForm.titleAr,
        titleEn: bannerForm.titleEn || undefined,
        subtitleAr: bannerForm.subtitleAr || undefined,
        targetApplicationId: bannerForm.targetApplicationId || null,
        sortOrder: Number(bannerForm.sortOrder) || 0,
      };
      if (editingBannerId) {
        await apiClient.patch(`/admin/banners/${editingBannerId}`, payload);
        setFeedback(locale === 'ar' ? 'تم تحديث البنر بنجاح.' : 'Banner updated.');
      } else {
        await apiClient.post('/admin/banners', payload);
        setFeedback(locale === 'ar' ? 'تمت إضافة البنر بنجاح.' : 'Banner created.');
      }
      setEditingBannerId(null);
      setBannerForm({ titleAr: '', titleEn: '', subtitleAr: '', targetApplicationId: '', sortOrder: 0 });
      await loadAll();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to save banner'));
    }
  };

  const handleSaveSectionMeta = async (s: AdminHomepageSectionItem) => {
    const draft = sectionEdits[s.id];
    if (!draft) return;
    try {
      await apiClient.patch(`/admin/homepage-sections/${s.id}`, {
        titleAr: draft.titleAr,
        titleEn: draft.titleEn,
        sortOrder: Number(draft.sortOrder) || 0,
      });
      setFeedback(locale === 'ar' ? 'تم حفظ بيانات القسم.' : 'Section updated.');
      await loadAll();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to update section'));
    }
  };

  const handleToggleBanner = async (b: AdminBannerItem) => {
    await apiClient.patch(`/admin/banners/${b.id}`, { isActive: !b.isActive });
    await loadAll();
  };

  const handleDeleteBanner = async (id: string) => {
    await apiClient.delete(`/admin/banners/${id}`);
    await loadAll();
  };

  const handleToggleSectionVisible = async (s: AdminHomepageSectionItem) => {
    try {
      await apiClient.patch(`/admin/homepage-sections/${s.id}`, { isVisible: !s.isVisible });
      await loadAll();
    } catch (err) {
      setFeedback(extractApiError(err, 'Cannot toggle reserved section'));
    }
  };

  const handleToggleSectionApp = async (s: AdminHomepageSectionItem, appId: string) => {
    const current = s.applications.map((a) => a.application.id);
    const next = current.includes(appId) ? current.filter((id) => id !== appId) : [...current, appId];
    await apiClient.put(`/admin/homepage-sections/${s.id}/apps`, { applicationIds: next });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
          {locale === 'ar' ? 'إدارة الصفحة الرئيسية والبنرات' : 'Homepage Banners & Sections'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {locale === 'ar'
            ? 'تنظيم البنرات الرئيسية وترتيب وإظهار الأقسام واختيار التطبيقات المخصصة لكل قسم'
            : 'Manage Hero banners, reorder/toggle sections, and curate apps per section'}
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#182860] dark:text-white">
          <LayoutGrid className="h-4 w-4 text-[#2563EB]" />
          {locale === 'ar' ? 'البنرات الترويجية' : 'Storefront Banners'}
        </h3>

        <form onSubmit={(e) => void handleSaveBanner(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            required
            value={bannerForm.titleAr}
            onChange={(e) => setBannerForm({ ...bannerForm, titleAr: e.target.value })}
            placeholder={locale === 'ar' ? 'عنوان البنر بالعربية' : 'Banner Arabic Title'}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
          />
          <input
            value={bannerForm.subtitleAr}
            onChange={(e) => setBannerForm({ ...bannerForm, subtitleAr: e.target.value })}
            placeholder={locale === 'ar' ? 'وصف مختصر' : 'Subtitle'}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
          />
          <select
            value={bannerForm.targetApplicationId}
            onChange={(e) => setBannerForm({ ...bannerForm, targetApplicationId: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
          >
            <option value="">{locale === 'ar' ? 'تطبيق مستهدف (اختياري)' : 'Target App (Optional)'}</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {locale === 'ar' ? a.nameAr : a.nameEn}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingBannerId
                ? locale === 'ar'
                  ? 'حفظ التعديل'
                  : 'Save Banner'
                : locale === 'ar'
                  ? 'إضافة بنر'
                  : 'Add Banner'}
            </button>
            {editingBannerId && (
              <button
                type="button"
                onClick={() => {
                  setEditingBannerId(null);
                  setBannerForm({ titleAr: '', titleEn: '', subtitleAr: '', targetApplicationId: '', sortOrder: 0 });
                }}
                className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold dark:bg-slate-800"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {banners.length === 0 ? (
            <p className="py-3 text-xs text-slate-500">
              {locale === 'ar' ? 'لا توجد بنرات مضافة بعد.' : 'No banners configured yet.'}
            </p>
          ) : (
            banners.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <span className="font-bold text-[#182860] dark:text-white">{b.titleAr}</span>
                  {b.targetApplication && (
                    <span className="ms-2 text-slate-500">→ {b.targetApplication.nameAr}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBannerId(b.id);
                      setBannerForm({
                        titleAr: b.titleAr,
                        titleEn: b.titleEn || '',
                        subtitleAr: b.subtitleAr || '',
                        targetApplicationId: b.targetApplicationId || '',
                        sortOrder: b.sortOrder,
                      });
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    {locale === 'ar' ? 'تعديل' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleBanner(b)}
                    className={`rounded-lg px-2.5 py-1 font-bold ${
                      b.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {b.isActive ? (locale === 'ar' ? 'مفعل' : 'Active') : locale === 'ar' ? 'مخفي' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteBanner(b.id)}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="space-y-4">
        {sections.map((sec) => {
          const selectedIds = new Set(sec.applications.map((a) => a.application.id));
          const isReservedAd = sec.sectionType === 'AD_SLOT_RESERVED';
          return (
            <div
              key={sec.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#182860] dark:text-white">
                    {sec.titleAr} / {sec.titleEn}
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    key: {sec.key} · type: {sec.sectionType} · order: {sec.sortOrder}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isReservedAd}
                    onClick={() => void handleToggleSectionVisible(sec)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                      sec.isVisible ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    } disabled:opacity-50`}
                  >
                    {isReservedAd
                      ? locale === 'ar'
                        ? 'محجوز للإعلانات المستقبلية (معطل)'
                        : 'Reserved Ad Slot (Phase 2+)'
                      : sec.isVisible
                        ? locale === 'ar'
                          ? 'ظاهر'
                          : 'Visible'
                        : locale === 'ar'
                          ? 'مخفي'
                          : 'Hidden'}
                  </button>
                </div>
              </div>

              {!isReservedAd && sectionEdits[sec.id] && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input
                    value={sectionEdits[sec.id].titleAr}
                    onChange={(e) =>
                      setSectionEdits((prev) => ({
                        ...prev,
                        [sec.id]: { ...prev[sec.id], titleAr: e.target.value },
                      }))
                    }
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                  />
                  <input
                    value={sectionEdits[sec.id].titleEn}
                    onChange={(e) =>
                      setSectionEdits((prev) => ({
                        ...prev,
                        [sec.id]: { ...prev[sec.id], titleEn: e.target.value },
                      }))
                    }
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                  />
                  <input
                    type="number"
                    value={sectionEdits[sec.id].sortOrder}
                    onChange={(e) =>
                      setSectionEdits((prev) => ({
                        ...prev,
                        [sec.id]: { ...prev[sec.id], sortOrder: Number(e.target.value) },
                      }))
                    }
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveSectionMeta(sec)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FACC15] px-3 py-1.5 text-xs font-extrabold text-[#182860] hover:bg-yellow-300"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {locale === 'ar' ? 'حفظ القسم' : 'Save Section'}
                  </button>
                </div>
              )}

              {sec.sectionType !== 'CATEGORIES' && !isReservedAd && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {apps.length === 0 ? (
                    <span className="text-[11px] text-slate-400">
                      {locale === 'ar' ? 'لا توجد تطبيقات منشورة بعد.' : 'No published apps available yet.'}
                    </span>
                  ) : (
                    apps.slice(0, 12).map((a) => {
                      const active = selectedIds.has(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => void handleToggleSectionApp(sec, a.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            active
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {locale === 'ar' ? a.nameAr : a.nameEn}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SettingsAndAuditSection: React.FC<{ mode: 'settings' | 'audit' }> = ({ mode }) => {
  const { locale } = useLocale();
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSettings = async () => {
    const res = await apiClient.get<ApiEnvelope<Record<string, unknown>>>('/admin/settings');
    if (res.data?.success && res.data.data) setSettings(res.data.data);
  };

  const loadLogs = async () => {
    const res = await apiClient.get<ApiEnvelope<{ items: AuditLogItem[] }>>('/admin/audit-logs', {
      params: { perPage: 35 },
    });
    if (res.data?.success && res.data.data) setLogs(res.data.data.items);
  };

  useEffect(() => {
    if (mode === 'settings') void loadSettings();
    else void loadLogs();
  }, [mode]);

  if (mode === 'audit') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#182860] dark:text-white">
              <ScrollText className="h-5 w-5 text-[#2563EB]" />
              {locale === 'ar' ? 'سجل العمليات الإدارية' : 'Admin Activity Audit Logs'}
            </h2>
            <p className="text-xs text-slate-500">
              {locale === 'ar' ? 'تتبع كافة قرارات الإدارة والتعديلات الحساسة' : 'Tamper-evident log of administrative operations'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-[#111936]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {locale === 'ar' ? 'تحديث' : 'Refresh'}
          </button>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 text-start">{locale === 'ar' ? 'العملية' : 'Action'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الكيان' : 'Entity'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'المنفذ' : 'Actor'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الوقت' : 'Time'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 font-mono font-bold text-[#182860] dark:text-white">{log.action}</td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300">{log.entityType}</td>
                  <td className="py-2.5 text-slate-500">{log.actor?.username || 'system'}</td>
                  <td className="py-2.5 text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiClient.put<ApiEnvelope<Record<string, unknown>>>('/admin/settings', { settings });
      if (res.data?.success && res.data.data) setSettings(res.data.data);
      setFeedback(locale === 'ar' ? 'تم حفظ إعدادات المتجر بنجاح.' : 'Store settings saved.');
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to save settings'));
    }
  };

  return (
    <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#182860] dark:text-white">
          <Settings className="h-5 w-5 text-[#2563EB]" />
          {locale === 'ar' ? 'إعدادات المتجر والنظام' : 'Store & System Settings'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {locale === 'ar'
            ? 'إدارة اسم المتجر والشعار واللغات والإشعارات وإعدادات المساحات الإعلانية المستقبلية'
            : 'Configure store identity, locales, notifications, and Phase 2+ ad slot flags'}
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {(() => {
        const readBilingual = (key: string, fallback = '') => {
          const val = settings[key];
          if (val && typeof val === 'object') {
            const obj = val as Record<string, unknown>;
            return { ar: String(obj.ar ?? fallback), en: String(obj.en ?? fallback) };
          }
          const str = typeof val === 'string' ? val : fallback;
          return { ar: str, en: str };
        };
        const storeName = readBilingual('store.name', 'PWA Store');
        const storeTagline = readBilingual('store.tagline', '');
        const colors = (settings['store.colors'] as Record<string, string> | undefined) || {
          primary: '#2563EB',
          navy: '#182860',
          sky: '#38BDF8',
          yellow: '#FACC15',
        };

        return (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-[#111936]">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'اسم المتجر (عربي)' : 'Store Name (AR)'}
              </label>
              <input
                value={storeName.ar}
                onChange={(e) =>
                  setSettings({ ...settings, 'store.name': { ...storeName, ar: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'اسم المتجر (إنجليزي)' : 'Store Name (EN)'}
              </label>
              <input
                value={storeName.en}
                onChange={(e) =>
                  setSettings({ ...settings, 'store.name': { ...storeName, en: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'الشعار النصي (عربي)' : 'Tagline (AR)'}
              </label>
              <input
                value={storeTagline.ar}
                onChange={(e) =>
                  setSettings({ ...settings, 'store.tagline': { ...storeTagline, ar: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'الشعار النصي (إنجليزي)' : 'Tagline (EN)'}
              </label>
              <input
                value={storeTagline.en}
                onChange={(e) =>
                  setSettings({ ...settings, 'store.tagline': { ...storeTagline, en: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'اللغة الافتراضية' : 'Default Locale'}
              </label>
              <select
                value={String(settings['store.default_locale'] || 'ar')}
                onChange={(e) => setSettings({ ...settings, 'store.default_locale': e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'رابط الشعار' : 'Logo URL'}
              </label>
              <input
                value={String(settings['store.logo_url'] || '/logo.png')}
                onChange={(e) => setSettings({ ...settings, 'store.logo_url': e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'ألوان الهوية:' : 'Brand Colors:'}
              </span>
              {Object.entries(colors).map(([k, hex]) => (
                <span key={k} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-mono dark:border-slate-700">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: hex }} />
                  {k}: {hex}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(settings['homepage.show_games_section'] ?? true)}
                  onChange={(e) => setSettings({ ...settings, 'homepage.show_games_section': e.target.checked })}
                />
                {locale === 'ar' ? 'إظهار قسم الألعاب في الرئيسية' : 'Show Games Section'}
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(settings['notifications.in_app_enabled'] ?? true)}
                  onChange={(e) => setSettings({ ...settings, 'notifications.in_app_enabled': e.target.checked })}
                />
                {locale === 'ar' ? 'تفعيل الإشعارات الداخلية' : 'In-App Notifications Enabled'}
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-400">
                <input type="checkbox" checked={false} disabled />
                {locale === 'ar'
                  ? 'الإعلانات المدفوعة (بنية جاهزة ومقفلة في المرحلة الأولى)'
                  : 'Sponsored Ads Infrastructure (Disabled in Phase 1)'}
              </label>
            </div>
          </div>
        );
      })()}

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1D4ED8]"
      >
        <CheckCircle2 className="h-4 w-4" />
        {locale === 'ar' ? 'حفظ الإعدادات' : 'Save Store Settings'}
      </button>
    </form>
  );
};

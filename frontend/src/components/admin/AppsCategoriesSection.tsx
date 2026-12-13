import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  History,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLocale } from '../../contexts/LocaleContext';
import { invalidateQuery } from '../../lib/queryCache';
import { apiClient } from '../../services/api';
import type { ApiEnvelope } from '../../types/api';
import { AppIcon } from '../AppIcon';
import {
  extractApiError,
  type AdminAppItem,
  type AdminCategoryItem,
  type AdminDeveloperProfileItem,
} from './adminTypes';

export const AppsManagementSection: React.FC = () => {
  const { locale } = useLocale();
  const [apps, setApps] = useState<AdminAppItem[]>([]);
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [developers, setDevelopers] = useState<AdminDeveloperProfileItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [inspectingManifest, setInspectingManifest] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [versionsModal, setVersionsModal] = useState<{
    appName: string;
    versions: Array<{ id: string; versionNumber: string; releaseDate: string; isCurrent: boolean; releaseNotesAr?: string | null }>;
  } | null>(null);

  const [form, setForm] = useState({
    developerId: '',
    nameAr: '',
    nameEn: '',
    publisherName: '',
    categoryIds: [] as string[],
    shortDescriptionAr: '',
    shortDescriptionEn: '',
    descriptionAr: '',
    featuresText: '',
    appUrl: '',
    manifestUrl: '',
    iconUrl: '',
    privacyPolicyUrl: '',
    version: '1.0.0',
    supportsOffline: true,
    isPwaInstallable: true,
    isPublished: true,
    isFeatured: false,
    screenshots: [] as Array<{ imageUrl: string; caption?: string }>,
  });

  const loadApps = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<{ items: AdminAppItem[] }>>('/admin/apps', {
        params: { search: search.trim() || undefined, status: statusFilter || undefined, perPage: 40 },
      });
      if (res.data?.success && res.data.data) {
        setApps(res.data.data.items);
      }
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to load applications'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApps();
    apiClient
      .get<ApiEnvelope<AdminCategoryItem[]>>('/categories')
      .then((res) => {
        if (res.data?.success && res.data.data) setCategories(res.data.data);
      })
      .catch(() => {});
    apiClient
      .get<ApiEnvelope<AdminDeveloperProfileItem[]>>('/admin/developers')
      .then((res) => {
        if (res.data?.success && res.data.data) setDevelopers(res.data.data);
      })
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      developerId: developers[0]?.id || '',
      nameAr: '',
      nameEn: '',
      publisherName: '',
      categoryIds: categories[0]?.id ? [categories[0].id] : [],
      shortDescriptionAr: '',
      shortDescriptionEn: '',
      descriptionAr: '',
      featuresText: '',
      appUrl: '',
      manifestUrl: '',
      iconUrl: '',
      privacyPolicyUrl: '',
      version: '1.0.0',
      supportsOffline: true,
      isPwaInstallable: true,
      isPublished: true,
      isFeatured: false,
      screenshots: [],
    });
    setModalOpen(true);
  };

  const openEdit = (app: AdminAppItem) => {
    setEditingId(app.id);
    setForm({
      developerId: app.developer?.id || '',
      nameAr: app.nameAr,
      nameEn: app.nameEn,
      publisherName: app.publisherName,
      categoryIds: app.categories?.map((c) => c.category.id) || [],
      shortDescriptionAr: app.shortDescriptionAr,
      shortDescriptionEn: app.shortDescriptionEn || '',
      descriptionAr: app.descriptionAr || '',
      featuresText: Array.isArray(app.features) ? app.features.join('\n') : '',
      appUrl: app.appUrl,
      manifestUrl: app.manifestUrl,
      iconUrl: app.iconUrl === '/app-icons/monjez.svg' ? '' : app.iconUrl || '',
      privacyPolicyUrl: app.privacyPolicyUrl || '',
      version: app.currentVersion,
      supportsOffline: app.supportsOffline,
      isPwaInstallable: app.isPwaInstallable,
      isPublished: app.isPublished,
      isFeatured: app.isFeatured,
      screenshots: (app.images || []).map((img) => ({ imageUrl: img.imageUrl, caption: img.caption || undefined })),
    });
    setModalOpen(true);
  };

  const handleUpload = async (file: File, folder: 'icons' | 'screenshots') => {
    setUploadingAsset(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiClient.post<ApiEnvelope<{ url: string }>>(`/storage/upload?folder=${folder}`, fd, {
        headers: { 'Content-Type': undefined },
      });
      if (res.data?.success && res.data.data?.url) {
        if (folder === 'icons') {
          setForm((p) => ({ ...p, iconUrl: res.data.data!.url }));
        } else {
          setForm((p) => ({
            ...p,
            screenshots: [...p.screenshots, { imageUrl: res.data.data!.url }].slice(0, 8),
          }));
        }
        setFeedback(locale === 'ar' ? 'تم رفع الصورة بنجاح.' : 'Image uploaded successfully.');
      }
    } catch (err) {
      setFeedback(
        extractApiError(
          err,
          locale === 'ar' ? 'فشل رفع الصورة، تأكد من الصيغة والحجم أو استخدم رابط مباشر' : 'Image upload failed',
        ),
      );
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleInspectManifest = async () => {
    const target = (form.manifestUrl || form.appUrl).trim();
    if (!target.startsWith('https://')) {
      setFeedback(locale === 'ar' ? 'أدخل رابط Manifest أو تطبيق يبدأ بـ https://' : 'Enter a valid https:// URL first');
      return;
    }
    setInspectingManifest(true);
    setFeedback(null);
    try {
      const res = await apiClient.post<
        ApiEnvelope<{
          resolvedManifestUrl?: string;
          name?: string;
          shortName?: string;
          description?: string;
          startUrl?: string;
          iconUrl?: string;
          warnings: string[];
        }>
      >('/admin/apps/inspect-manifest', { manifestUrl: target });
      const m = res.data?.data;
      if (m) {
        setForm((p) => ({
          ...p,
          manifestUrl: m.resolvedManifestUrl || p.manifestUrl || target,
          appUrl: p.appUrl || m.startUrl || target,
          nameEn: p.nameEn || m.name || m.shortName || '',
          iconUrl: m.iconUrl || p.iconUrl,
          shortDescriptionEn: p.shortDescriptionEn || m.description?.slice(0, 280) || '',
        }));
        setFeedback(
          m.iconUrl
            ? locale === 'ar'
              ? 'تم استخراج الأيقونة وبيانات Manifest بنجاح.'
              : 'Manifest icon & metadata imported.'
            : locale === 'ar'
              ? `تحذير: ${m.warnings.join(' · ') || 'لم يتم العثور على أيقونة داخل الملف'}`
              : m.warnings.join(' · '),
        );
      }
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر قراءة ملف Manifest' : 'Manifest inspection failed'));
    } finally {
      setInspectingManifest(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      ...(editingId ? {} : { developerId: form.developerId || undefined, version: form.version || '1.0.0' }),
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      publisherName: form.publisherName,
      categoryIds: form.categoryIds,
      shortDescriptionAr: form.shortDescriptionAr,
      shortDescriptionEn: form.shortDescriptionEn || undefined,
      descriptionAr: form.descriptionAr || undefined,
      features: form.featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      appUrl: form.appUrl,
      manifestUrl: form.manifestUrl,
      iconUrl: form.iconUrl || undefined,
      privacyPolicyUrl: form.privacyPolicyUrl || undefined,
      supportsOffline: form.supportsOffline,
      isPwaInstallable: form.isPwaInstallable,
      isPublished: form.isPublished,
      isFeatured: form.isFeatured,
      screenshots: form.screenshots,
    };

    try {
      if (editingId) {
        await apiClient.patch(`/admin/apps/${editingId}`, payload);
        setFeedback(locale === 'ar' ? 'تم تحديث التطبيق بنجاح.' : 'Application updated.');
      } else {
        await apiClient.post('/admin/apps', payload);
        setFeedback(locale === 'ar' ? 'تمت إضافة التطبيق بنجاح.' : 'Application created.');
      }
      setModalOpen(false);
      invalidateQuery('storefront:');
      invalidateQuery('apps:');
      await loadApps();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'فشل حفظ التطبيق' : 'Failed to save application'));
    }
  };

  const handleTogglePublish = async (app: AdminAppItem) => {
    try {
      await apiClient.patch(`/admin/apps/${app.id}/publish`, { isPublished: !app.isPublished });
      await loadApps();
    } catch (err) {
      setFeedback(extractApiError(err, 'Action failed'));
    }
  };

  const handleToggleFeature = async (app: AdminAppItem) => {
    try {
      await apiClient.patch(`/admin/apps/${app.id}/feature`, { isFeatured: !app.isFeatured });
      await loadApps();
    } catch (err) {
      setFeedback(extractApiError(err, 'Action failed'));
    }
  };

  const handleDelete = async (app: AdminAppItem) => {
    try {
      await apiClient.delete(`/admin/apps/${app.id}`);
      setFeedback(locale === 'ar' ? 'تم حذف التطبيق.' : 'Application deleted.');
      await loadApps();
    } catch (err) {
      setFeedback(extractApiError(err, 'Delete failed'));
    }
  };

  const openVersions = async (app: AdminAppItem) => {
    try {
      const res = await apiClient.get<
        ApiEnvelope<{
          app: { nameAr: string; nameEn: string };
          versions: Array<{ id: string; versionNumber: string; releaseDate: string; isCurrent: boolean; releaseNotesAr?: string | null }>;
        }>
      >(`/admin/apps/${app.id}/versions`);
      if (res.data?.success && res.data.data) {
        setVersionsModal({
          appName: locale === 'ar' ? res.data.data.app.nameAr : res.data.data.app.nameEn,
          versions: res.data.data.versions,
        });
      }
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to load versions'));
    }
  };

  const toggleCategory = (catId: string) => {
    setForm((prev) => {
      const exists = prev.categoryIds.includes(catId);
      if (exists && prev.categoryIds.length === 1) return prev;
      return {
        ...prev,
        categoryIds: exists ? prev.categoryIds.filter((c) => c !== catId) : [...prev.categoryIds, catId].slice(0, 4),
      };
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة التطبيقات' : 'Applications Management'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'إضافة وتعديل ونشر وإخفاء وتمييز تطبيقات PWA وإدارة صورها وإصداراتها'
              : 'Create, edit, publish, hide, feature, and manage PWA icons, screenshots, and versions'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8]"
        >
          <Plus className="h-4 w-4" />
          {locale === 'ar' ? 'إضافة تطبيق' : 'Add App'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === 'ar' ? 'ابحث باسم التطبيق أو الناشر...' : 'Search by name or publisher...'}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-xs dark:border-slate-700 dark:bg-[#111936] dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-[#111936] dark:text-white"
        >
          <option value="">{locale === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PENDING_REVIEW">PENDING_REVIEW</option>
          <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
          <option value="HIDDEN">HIDDEN</option>
          <option value="REJECTED">REJECTED</option>
        </select>
        <button
          type="button"
          onClick={() => void loadApps()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold dark:border-slate-700 dark:bg-[#111936] dark:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {locale === 'ar' ? 'تصفية' : 'Filter'}
        </button>
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 text-start">{locale === 'ar' ? 'التطبيق' : 'Application'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الإصدار' : 'Version'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'التقييم / التثبيت' : 'Rating / Clicks'}</th>
                <th className="py-2 text-end">{locale === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {apps.map((app) => (
                <tr key={app.id}>
                  <td className="py-3">
                    <div className="flex items-center gap-2.5">
                      <AppIcon
                        src={app.iconUrl}
                        alt={app.nameAr}
                        className="h-9 w-9 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                      />
                      <div>
                        <div className="font-bold text-[#182860] dark:text-white">
                          {locale === 'ar' ? app.nameAr : app.nameEn}
                        </div>
                        <div className="text-[11px] text-slate-500">{app.publisherName}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        app.isPublished
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {app.status}
                    </span>
                  </td>
                  <td className="py-3 font-mono">v{app.currentVersion}</td>
                  <td className="py-3 text-slate-600 dark:text-slate-300">
                    ★ {app.ratingAverage.toFixed(1)} · {app.installClicksCount}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        title={locale === 'ar' ? 'تعديل' : 'Edit'}
                        onClick={() => openEdit(app)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={app.isPublished ? (locale === 'ar' ? 'إخفاء' : 'Hide') : locale === 'ar' ? 'نشر' : 'Publish'}
                        onClick={() => void handleTogglePublish(app)}
                        className={`rounded-lg border p-1.5 ${
                          app.isPublished
                            ? 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                            : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {app.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        title={locale === 'ar' ? 'تمييز التطبيق' : 'Toggle Featured'}
                        onClick={() => void handleToggleFeature(app)}
                        className={`rounded-lg border p-1.5 ${
                          app.isFeatured
                            ? 'border-amber-300 bg-amber-50 text-amber-500'
                            : 'border-slate-200 text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={locale === 'ar' ? 'سجل الإصدارات' : 'Versions'}
                        onClick={() => void openVersions(app)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={locale === 'ar' ? 'حذف' : 'Delete'}
                        onClick={() => void handleDelete(app)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111936]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#182860] dark:text-white">
                {editingId
                  ? locale === 'ar'
                    ? 'تعديل بيانات التطبيق'
                    : 'Edit Application'
                  : locale === 'ar'
                    ? 'إضافة تطبيق جديد'
                    : 'Add New Application'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold dark:bg-slate-800 dark:text-slate-200"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                placeholder={locale === 'ar' ? 'اسم التطبيق بالعربية' : 'Arabic App Name'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
              <input
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                placeholder={locale === 'ar' ? 'اسم التطبيق بالإنجليزية' : 'English App Name'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
              <input
                required
                value={form.publisherName}
                onChange={(e) => setForm({ ...form, publisherName: e.target.value })}
                placeholder={locale === 'ar' ? 'اسم الناشر' : 'Publisher Name'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
              {!editingId && developers.length > 0 && (
                <select
                  value={form.developerId}
                  onChange={(e) => setForm({ ...form, developerId: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                >
                  {developers.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.displayName} {dev.studioName ? `(${dev.studioName})` : ''}
                    </option>
                  ))}
                </select>
              )}
              {!editingId && (
                <input
                  required
                  value={form.version}
                  onChange={(e) => setForm({ ...form, version: e.target.value })}
                  placeholder="1.0.0"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                />
              )}
              <input
                required
                type="url"
                value={form.appUrl}
                onChange={(e) => setForm({ ...form, appUrl: e.target.value })}
                placeholder="https://app.example.com/"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
              <div className="flex gap-2 sm:col-span-2">
                <input
                  required
                  type="url"
                  value={form.manifestUrl}
                  onChange={(e) => setForm({ ...form, manifestUrl: e.target.value })}
                  placeholder="https://app.example.com/manifest.json"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                />
                <button
                  type="button"
                  disabled={inspectingManifest}
                  onClick={() => void handleInspectManifest()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#182860] px-3 py-2 text-xs font-bold text-[#FACC15] hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {inspectingManifest
                      ? '...'
                      : locale === 'ar'
                        ? 'جلب الأيقونة من Manifest'
                        : 'Fetch from Manifest'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={form.shortDescriptionAr}
                onChange={(e) => setForm({ ...form, shortDescriptionAr: e.target.value })}
                placeholder={locale === 'ar' ? 'وصف مختصر بالعربية' : 'Arabic Short Description'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
              <input
                value={form.shortDescriptionEn}
                onChange={(e) => setForm({ ...form, shortDescriptionEn: e.target.value })}
                placeholder={locale === 'ar' ? 'وصف مختصر بالإنجليزية' : 'English Short Description'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
              />
            </div>

            <textarea
              rows={3}
              value={form.descriptionAr}
              onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
              placeholder={locale === 'ar' ? 'الوصف التفصيلي للتطبيق...' : 'Detailed description...'}
              className="w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />

            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'التصنيفات (اختر 1 إلى 4)' : 'Categories (1-4)'}
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = form.categoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`rounded-xl px-3 py-1 text-xs font-bold ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {locale === 'ar' ? cat.nameAr : cat.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {locale === 'ar'
                    ? 'أيقونة التطبيق (رفع ملف أو رابط مباشر أو manifest.json)'
                    : 'App Icon (upload, direct URL, or manifest.json)'}
                </label>
                <div className="flex items-center gap-2">
                  <AppIcon
                    src={form.iconUrl}
                    alt={form.nameEn || 'Preview'}
                    className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white object-cover dark:border-slate-700"
                  />
                  <input
                    value={form.iconUrl}
                    onChange={(e) => setForm({ ...form, iconUrl: e.target.value })}
                    placeholder="https://.../icon.png أو .../manifest.json"
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingAsset ? '...' : locale === 'ar' ? 'رفع' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUpload(f, 'icons');
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {locale === 'ar' ? 'رفع لقطة شاشة' : 'Upload Screenshot'}
                </label>
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  <Upload className="h-3.5 w-3.5" />
                  {locale === 'ar' ? `إضافة صورة (${form.screenshots.length}/8)` : `Upload (${form.screenshots.length}/8)`}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleUpload(f, 'screenshots');
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                {locale === 'ar' ? 'منشور في المتجر' : 'Published'}
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                {locale === 'ar' ? 'تطبيق مميز' : 'Featured'}
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.supportsOffline}
                  onChange={(e) => setForm({ ...form, supportsOffline: e.target.checked })}
                />
                {locale === 'ar' ? 'يدعم العمل دون إنترنت' : 'Supports Offline'}
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#FACC15] py-2.5 text-sm font-extrabold text-[#182860] shadow-sm transition hover:bg-yellow-300"
            >
              {locale === 'ar' ? 'حفظ التطبيق' : 'Save Application'}
            </button>
          </form>
        </div>
      )}

      {versionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111936]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                {locale === 'ar' ? `إصدارات: ${versionsModal.appName}` : `Versions: ${versionsModal.appName}`}
              </h3>
              <button
                type="button"
                onClick={() => setVersionsModal(null)}
                className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
            <div className="space-y-2">
              {versionsModal.versions.map((v) => (
                <div key={v.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between font-bold">
                    <span>v{v.versionNumber}</span>
                    <span>{new Date(v.releaseDate).toLocaleDateString()}</span>
                  </div>
                  {v.releaseNotesAr && <p className="mt-1 text-slate-600 dark:text-slate-300">{v.releaseNotesAr}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const CategoriesManagementSection: React.FC = () => {
  const { locale } = useLocale();
  const [items, setItems] = useState<AdminCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminCategoryItem | null>(null);
  const [form, setForm] = useState({
    parentId: '',
    nameAr: '',
    nameEn: '',
    slug: '',
    descriptionAr: '',
    sortOrder: 10,
    isActive: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<AdminCategoryItem[]>>('/admin/categories');
      if (res.data?.success && res.data.data) setItems(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      parentId: form.parentId || null,
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      slug: form.slug.trim() || undefined,
      descriptionAr: form.descriptionAr || undefined,
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
    };

    try {
      if (editing) {
        await apiClient.patch(`/admin/categories/${editing.id}`, payload);
        setFeedback(locale === 'ar' ? 'تم تحديث التصنيف.' : 'Category updated.');
      } else {
        await apiClient.post('/admin/categories', payload);
        setFeedback(locale === 'ar' ? 'تم إنشاء التصنيف بنجاح.' : 'Category created.');
      }
      setEditing(null);
      setForm({ parentId: '', nameAr: '', nameEn: '', slug: '', descriptionAr: '', sortOrder: 10, isActive: true });
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر حفظ التصنيف' : 'Save failed'));
    }
  };

  const handleDelete = async (cat: AdminCategoryItem) => {
    setFeedback(null);
    try {
      await apiClient.delete(`/admin/categories/${cat.id}`);
      setFeedback(locale === 'ar' ? 'تم حذف التصنيف.' : 'Category deleted.');
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'لا يمكن حذف تصنيف يحتوي على تصنيفات فرعية' : 'Delete failed'));
    }
  };

  const handleToggleActive = async (cat: AdminCategoryItem) => {
    setFeedback(null);
    try {
      await apiClient.patch(`/admin/categories/${cat.id}`, { isActive: !cat.isActive });
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to update category'));
    }
  };

  const handleMoveOrder = async (idx: number, direction: -1 | 1) => {
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    const payload = reordered.map((c, i) => ({ id: c.id, sortOrder: (i + 1) * 10 }));
    try {
      await apiClient.patch('/admin/categories/reorder', { items: payload });
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, 'Reorder failed'));
    }
  };

  const parentCategories = items.filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
          {locale === 'ar' ? 'إدارة التصنيفات الرئيسية والفرعية' : 'Categories & Subcategories'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {locale === 'ar'
            ? 'إضافة وتعديل وترتيب وحذف التصنيفات وربط التصنيفات الفرعية'
            : 'Create, edit, sort, and organize parent and child categories'}
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-[#111936]"
      >
        <input
          required
          value={form.nameAr}
          onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
          placeholder={locale === 'ar' ? 'اسم التصنيف بالعربية' : 'Arabic Name'}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        />
        <input
          required
          value={form.nameEn}
          onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
          placeholder={locale === 'ar' ? 'اسم التصنيف بالإنجليزية' : 'English Name'}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        />
        <input
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
          placeholder="slug-name (optional)"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        />
        <select
          value={form.parentId}
          onChange={(e) => setForm({ ...form, parentId: e.target.value })}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        >
          <option value="">{locale === 'ar' ? 'تصنيف رئيسي (بدون أب)' : 'Root Category (No Parent)'}</option>
          {parentCategories.map((p) => (
            <option key={p.id} value={p.id}>
              {locale === 'ar' ? p.nameAr : p.nameEn}
            </option>
          ))}
        </select>
        <input
          type="number"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
          placeholder="Order"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        />
        <input
          value={form.descriptionAr}
          onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
          placeholder={locale === 'ar' ? 'وصف مختصر للتصنيف (اختياري)' : 'Short Description (optional)'}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
        />
        <label className="inline-flex items-center gap-2 px-1 text-xs font-bold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          {locale === 'ar' ? 'تصنيف ظاهر ومفعّل' : 'Active Category'}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8]"
          >
            <FolderPlus className="h-4 w-4" />
            {editing
              ? locale === 'ar'
                ? 'حفظ التعديل'
                : 'Update'
              : locale === 'ar'
                ? 'إضافة تصنيف'
                : 'Add Category'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ parentId: '', nameAr: '', nameEn: '', slug: '', descriptionAr: '', sortOrder: 10, isActive: true });
              }}
              className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold dark:bg-slate-800"
            >
              {locale === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 text-start">{locale === 'ar' ? 'الاسم' : 'Name'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الأب' : 'Parent'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'الترتيب' : 'Order'}</th>
                <th className="py-2 text-start">{locale === 'ar' ? 'التطبيقات' : 'Apps'}</th>
                <th className="py-2 text-end">{locale === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((cat, idx) => (
                <tr key={cat.id}>
                  <td className="py-2.5">
                    <div className="font-bold text-[#182860] dark:text-white">
                      {cat.nameAr} / {cat.nameEn}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">{cat.slug}</div>
                  </td>
                  <td className="py-2.5 text-slate-500">
                    {cat.parent ? (locale === 'ar' ? cat.parent.nameAr : cat.parent.nameEn) : '—'}
                  </td>
                  <td className="py-2.5">
                    <div className="inline-flex items-center gap-1 font-mono">
                      <span>{cat.sortOrder}</span>
                      <button
                        type="button"
                        title={locale === 'ar' ? 'تحريك للأعلى' : 'Move up'}
                        disabled={idx === 0}
                        onClick={() => void handleMoveOrder(idx, -1)}
                        className="rounded border border-slate-200 p-0.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-700"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title={locale === 'ar' ? 'تحريك للأسفل' : 'Move down'}
                        disabled={idx === items.length - 1}
                        onClick={() => void handleMoveOrder(idx, 1)}
                        className="rounded border border-slate-200 p-0.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-700"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 font-bold text-[#2563EB]">{cat._count?.applicationCategories ?? 0}</td>
                  <td className="py-2.5">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        title={cat.isActive ? (locale === 'ar' ? 'تعطيل' : 'Disable') : locale === 'ar' ? 'تفعيل' : 'Enable'}
                        onClick={() => void handleToggleActive(cat)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          cat.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800'
                        }`}
                      >
                        {cat.isActive ? (locale === 'ar' ? 'نشط' : 'Active') : locale === 'ar' ? 'معطل' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(cat);
                          setForm({
                            parentId: cat.parentId || '',
                            nameAr: cat.nameAr,
                            nameEn: cat.nameEn,
                            slug: cat.slug,
                            descriptionAr: cat.descriptionAr || '',
                            sortOrder: cat.sortOrder,
                            isActive: cat.isActive,
                          });
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(cat)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

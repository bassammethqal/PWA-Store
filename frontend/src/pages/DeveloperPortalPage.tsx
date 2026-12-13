import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { apiClient } from '../services/api';
import type { ApiEnvelope, CategoryItem } from '../types/api';

interface DeveloperStatusPayload {
  profile: {
    id: string;
    displayName: string;
    studioName?: string | null;
    isVerified: boolean;
    isSuspended: boolean;
  } | null;
  latestRequest: {
    id: string;
    displayName: string;
    studioName?: string | null;
    contactEmail: string;
    bio: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    rejectionReason?: string | null;
    createdAt: string;
  } | null;
}

interface DeveloperDashboardPayload {
  summary: {
    totalApps: number;
    publishedApps: number;
    pendingApps: number;
    changesRequestedApps: number;
    rejectedApps: number;
    totalViews: number;
    totalInstallClicks: number;
    totalConfirmedInstalls: number;
    totalReviews: number;
    averageRating: number;
  };
  recentReviews: Array<{
    id: string;
    rating: number;
    comment?: string | null;
    developerReply?: string | null;
    application: { id: string; nameAr: string; nameEn: string; slug: string };
    user: { username: string; profile?: { firstName: string; lastName: string } | null };
  }>;
}

interface DeveloperAppItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  publisherName: string;
  shortDescriptionAr: string;
  shortDescriptionEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  features?: string[];
  appUrl: string;
  manifestUrl: string;
  iconUrl?: string | null;
  privacyPolicyUrl?: string | null;
  currentVersion: string;
  supportsOffline: boolean;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  rejectionReason?: string | null;
  viewsCount: number;
  installClicksCount: number;
  ratingAverage: number;
  categories: CategoryItem[];
  images: Array<{ imageUrl: string; caption?: string | null }>;
  updateSubmissions: Array<{
    id: string;
    versionNumber: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    decisionNote?: string | null;
  }>;
}

export const DeveloperPortalPage: React.FC = () => {
  const { locale, t } = useLocale();
  const { isAuthenticated, user, hasPermission, refreshUser } = useAuth();
  const isAr = locale === 'ar';

  const [devStatus, setDevStatus] = useState<DeveloperStatusPayload | null>(null);
  const [dashboard, setDashboard] = useState<DeveloperDashboardPayload | null>(null);
  const [apps, setApps] = useState<DeveloperAppItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  // Onboarding request form
  const [reqForm, setReqForm] = useState({
    displayName: '',
    studioName: '',
    contactEmail: user?.email || '',
    phone: '',
    websiteUrl: '',
    bio: '',
  });
  const [submittingReq, setSubmittingReq] = useState(false);

  // Submit / Edit App Modal
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [appForm, setAppForm] = useState({
    nameAr: '',
    nameEn: '',
    publisherName: '',
    categoryIds: [] as string[],
    shortDescriptionAr: '',
    shortDescriptionEn: '',
    descriptionAr: '',
    descriptionEn: '',
    featuresText: '',
    appUrl: '',
    manifestUrl: '',
    iconUrl: '',
    screenshotsText: '',
    version: '1.0.0',
    privacyPolicyUrl: '',
    supportsOffline: true,
  });
  const [validatingManifest, setValidatingManifest] = useState(false);
  const [manifestHint, setManifestHint] = useState<string | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [savingApp, setSavingApp] = useState(false);

  // Submit Update Modal
  const [updateTarget, setUpdateTarget] = useState<DeveloperAppItem | null>(null);
  const [updateForm, setUpdateForm] = useState({
    versionNumber: '',
    appUrl: '',
    manifestUrl: '',
    changelogAr: '',
    changelogEn: '',
    fixesImprovements: '',
  });
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Review reply
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const isApprovedDeveloper = hasPermission('developer.dashboard') && Boolean(devStatus?.profile);

  const notify = (text: string, ok = true) => {
    setToast({ text, ok });
    window.setTimeout(() => setToast(null), 4500);
  };

  const loadAll = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statusRes, catsRes] = await Promise.all([
        apiClient.get<ApiEnvelope<DeveloperStatusPayload>>('/developers/request/me'),
        apiClient.get<ApiEnvelope<CategoryItem[]>>('/categories'),
      ]);

      const statusData = statusRes.data?.data ?? null;
      setDevStatus(statusData);
      if (catsRes.data?.data) setCategories(catsRes.data.data);

      if (statusData?.profile && hasPermission('developer.dashboard')) {
        const [dashRes, appsRes] = await Promise.all([
          apiClient.get<ApiEnvelope<DeveloperDashboardPayload>>('/developer/dashboard'),
          apiClient.get<ApiEnvelope<DeveloperAppItem[]>>('/developer/apps'),
        ]);
        if (dashRes.data?.data) setDashboard(dashRes.data.data);
        if (appsRes.data?.data) setApps(appsRes.data.data);
      }
    } catch {
      // handled cleanly in UI
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isAuthenticated, user?.roles.join(',')]);

  const handleDeveloperRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    try {
      await apiClient.post('/developers/request', {
        displayName: reqForm.displayName.trim(),
        studioName: reqForm.studioName.trim() || undefined,
        contactEmail: reqForm.contactEmail.trim(),
        phone: reqForm.phone.trim() || undefined,
        websiteUrl: reqForm.websiteUrl.trim() || undefined,
        bio: reqForm.bio.trim(),
      });
      notify(isAr ? 'تم إرسال طلب الانضمام كمطور بنجاح للمراجعة' : 'Developer request submitted for review');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || 'Failed to submit developer request', false);
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleValidateManifest = async () => {
    if (!appForm.manifestUrl.startsWith('https://')) {
      setManifestHint(isAr ? 'يجب أن يبدأ رابط Manifest بـ https://' : 'Manifest URL must start with https://');
      return;
    }
    setValidatingManifest(true);
    setManifestHint(null);
    try {
      const res = await apiClient.post<
        ApiEnvelope<{
          valid: boolean;
          name?: string;
          shortName?: string;
          description?: string;
          startUrl?: string;
          iconUrl?: string;
          warnings: string[];
        }>
      >('/developer/validate-manifest', { manifestUrl: appForm.manifestUrl.trim() });

      const m = res.data?.data;
      if (m) {
        setAppForm((prev) => ({
          ...prev,
          nameEn: prev.nameEn || m.name || m.shortName || '',
          appUrl: prev.appUrl || m.startUrl || '',
          manifestUrl: (m as { resolvedManifestUrl?: string }).resolvedManifestUrl || prev.manifestUrl,
          iconUrl: prev.iconUrl || m.iconUrl || '',
          shortDescriptionEn: prev.shortDescriptionEn || m.description?.slice(0, 280) || '',
        }));
        setManifestHint(
          m.valid
            ? isAr
              ? 'تم التحقق من ملف Manifest بنجاح واستيراد البيانات المتاحة.'
              : 'Manifest validated and metadata imported.'
            : `${isAr ? 'تحذيرات:' : 'Warnings:'} ${m.warnings.join(' · ')}`,
        );
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setManifestHint(msg || 'Manifest inspection failed');
    } finally {
      setValidatingManifest(false);
    }
  };

  const handleUploadImage = async (file: File, folder: 'icons' | 'screenshots') => {
    setUploadingAsset(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiClient.post<ApiEnvelope<{ url: string }>>(`/storage/upload?folder=${folder}`, fd, {
        headers: { 'Content-Type': undefined },
      });
      const url = res.data?.data?.url;
      if (url) {
        if (folder === 'icons') {
          setAppForm((p) => ({ ...p, iconUrl: url }));
        } else {
          setAppForm((p) => ({
            ...p,
            screenshotsText: p.screenshotsText ? `${p.screenshotsText}\n${url}` : url,
          }));
        }
        notify(isAr ? 'تم رفع الصورة بنجاح' : 'Image uploaded successfully');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || (isAr ? 'تعذر رفع الصورة (تحقق من إعداد Storage)' : 'Upload failed'), false);
    } finally {
      setUploadingAsset(false);
    }
  };

  const openNewAppModal = () => {
    setEditingAppId(null);
    setAppForm({
      nameAr: '',
      nameEn: '',
      publisherName: devStatus?.profile?.studioName || devStatus?.profile?.displayName || '',
      categoryIds: [],
      shortDescriptionAr: '',
      shortDescriptionEn: '',
      descriptionAr: '',
      descriptionEn: '',
      featuresText: '',
      appUrl: '',
      manifestUrl: '',
      iconUrl: '',
      screenshotsText: '',
      version: '1.0.0',
      privacyPolicyUrl: '',
      supportsOffline: true,
    });
    setManifestHint(null);
    setAppModalOpen(true);
  };

  const openEditAppModal = (app: DeveloperAppItem) => {
    setEditingAppId(app.id);
    setAppForm({
      nameAr: app.nameAr,
      nameEn: app.nameEn,
      publisherName: app.publisherName,
      categoryIds: app.categories.map((c) => c.id),
      shortDescriptionAr: app.shortDescriptionAr,
      shortDescriptionEn: app.shortDescriptionEn || '',
      descriptionAr: app.descriptionAr || '',
      descriptionEn: app.descriptionEn || '',
      featuresText: Array.isArray(app.features) ? app.features.join('\n') : '',
      appUrl: app.appUrl,
      manifestUrl: app.manifestUrl,
      iconUrl: app.iconUrl || '',
      screenshotsText: app.images.map((i) => i.imageUrl).join('\n'),
      version: app.currentVersion,
      privacyPolicyUrl: app.privacyPolicyUrl || '',
      supportsOffline: app.supportsOffline,
    });
    setManifestHint(null);
    setAppModalOpen(true);
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApp(true);
    const features = appForm.featuresText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const screenshots = appForm.screenshotsText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('https://'))
      .map((imageUrl) => ({ imageUrl }));

    const payload = {
      nameAr: appForm.nameAr.trim(),
      nameEn: appForm.nameEn.trim(),
      publisherName: appForm.publisherName.trim(),
      categoryIds: appForm.categoryIds,
      shortDescriptionAr: appForm.shortDescriptionAr.trim(),
      shortDescriptionEn: appForm.shortDescriptionEn.trim() || undefined,
      descriptionAr: appForm.descriptionAr.trim() || undefined,
      descriptionEn: appForm.descriptionEn.trim() || undefined,
      features,
      appUrl: appForm.appUrl.trim(),
      manifestUrl: appForm.manifestUrl.trim(),
      iconUrl: appForm.iconUrl.trim() || undefined,
      screenshots,
      version: appForm.version.trim(),
      privacyPolicyUrl: appForm.privacyPolicyUrl.trim() || undefined,
      supportsOffline: appForm.supportsOffline,
    };

    try {
      if (editingAppId) {
        const editPayload = { ...payload } as Record<string, unknown>;
        const existing = apps.find((a) => a.id === editingAppId);
        if (existing?.status === 'APPROVED') {
          delete editPayload.appUrl;
          delete editPayload.manifestUrl;
          delete editPayload.version;
        }
        await apiClient.patch(`/developer/apps/${editingAppId}`, editPayload);
        notify(isAr ? 'تم تحديث بيانات التطبيق' : 'Application updated');
      } else {
        await apiClient.post('/developer/apps', payload);
        notify(isAr ? 'تم إرسال التطبيق للمراجعة بنجاح' : 'Application submitted for review');
      }
      setAppModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string; errors?: string[] } } })?.response?.data;
      notify(Array.isArray(data?.errors) ? data.errors.join(' · ') : data?.message || 'Save failed', false);
    } finally {
      setSavingApp(false);
    }
  };

  const handleResubmit = async (appId: string) => {
    try {
      await apiClient.post(`/developer/apps/${appId}/resubmit`);
      notify(isAr ? 'تمت إعادة إرسال التطبيق للمراجعة' : 'Application resubmitted for review');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || 'Resubmit failed', false);
    }
  };

  const handleSubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTarget) return;
    setSavingUpdate(true);
    try {
      await apiClient.post(`/developer/apps/${updateTarget.id}/updates`, {
        versionNumber: updateForm.versionNumber.trim(),
        appUrl: updateForm.appUrl.trim(),
        manifestUrl: updateForm.manifestUrl.trim() || undefined,
        changelogAr: updateForm.changelogAr.trim(),
        changelogEn: updateForm.changelogEn.trim() || undefined,
        fixesImprovements: updateForm.fixesImprovements.trim() || undefined,
      });
      notify(isAr ? 'تم إرسال التحديث للمراجعة (الإصدار المنشور لم يتأثر)' : 'Update submitted for review');
      setUpdateTarget(null);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || 'Failed to submit update', false);
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleReplyReview = async (appId: string, reviewId: string) => {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (reply.length < 2) return;
    try {
      await apiClient.post(`/developer/apps/${appId}/reviews/${reviewId}/reply`, { reply });
      notify(isAr ? 'تم إرسال ردك للمستخدم' : 'Reply posted');
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      await loadAll();
    } catch {
      notify(isAr ? 'تعذر إرسال الرد' : 'Failed to post reply', false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#11192E]">
        <Icon3D name="feature-shield" size={68} className="mx-auto" />
        <h1 className="mt-4 text-xl font-extrabold text-[#182860] dark:text-white">{t.nav.developer}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {isAr ? 'سجّل الدخول أولاً لتقديم طلب انضمام كمطور أو إدارة تطبيقاتك.' : 'Sign in first to apply as a developer or manage your apps.'}
        </p>
        <Link to="/login" className="mt-5 inline-block rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />;
  }

  // User is NOT yet an approved developer -> Onboarding Request UI
  if (!isApprovedDeveloper) {
    const req = devStatus?.latestRequest;
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        {toast && (
          <div className={`rounded-2xl px-4 py-3 text-xs font-bold ${toast.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
            {toast.text}
          </div>
        )}

        <div className="rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
          <div className="flex items-center gap-3">
            <Icon3D name="feature-fast" size={48} />
            <div>
              <h1 className="text-xl font-extrabold text-[#182860] dark:text-white">
                {isAr ? 'طلب الانضمام كمطور في PWA Store' : 'Apply to Join as a Developer'}
              </h1>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'يخضع نشر التطبيقات لمراجعة الإدارة. قدّم طلبك ليتم تفعيل لوحة المطور بعد الاعتماد.'
                  : 'All publishers are verified by admins before submitting apps.'}
              </p>
            </div>
          </div>

          {!user?.emailVerified && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {t.app.verifyEmailPrompt}
            </div>
          )}

          {req?.status === 'PENDING' && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
              <div className="text-xs leading-relaxed">
                <p className="font-extrabold text-[#182860] dark:text-white">
                  {isAr ? 'طلبك قيد المراجعة حالياً' : 'Your developer request is under review'}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  {req.displayName} {req.studioName ? `· ${req.studioName}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void refreshUser();
                    void loadAll();
                  }}
                  className="mt-2 inline-flex items-center gap-1 font-bold text-[#2563EB]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تحديث الحالة' : 'Refresh status'}</span>
                </button>
              </div>
            </div>
          )}

          {req?.status === 'REJECTED' && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs dark:border-rose-900 dark:bg-rose-950/40">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-extrabold text-rose-800 dark:text-rose-200">
                  {isAr ? 'تم رفض الطلب السابق' : 'Previous request was rejected'}
                </p>
                <p className="mt-1 text-rose-700 dark:text-rose-300">{req.rejectionReason}</p>
              </div>
            </div>
          )}

          {(!req || req.status === 'REJECTED') && (
            <form onSubmit={handleDeveloperRequestSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">{isAr ? 'الاسم المعروض / المطور *' : 'Display Name *'}</label>
                  <input
                    required
                    value={reqForm.displayName}
                    onChange={(e) => setReqForm((p) => ({ ...p, displayName: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{isAr ? 'اسم الاستوديو / الشركة' : 'Studio / Company'}</label>
                  <input
                    value={reqForm.studioName}
                    onChange={(e) => setReqForm((p) => ({ ...p, studioName: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{isAr ? 'بريد التواصل *' : 'Contact Email *'}</label>
                  <input
                    type="email"
                    required
                    value={reqForm.contactEmail}
                    onChange={(e) => setReqForm((p) => ({ ...p, contactEmail: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{isAr ? 'الموقع الإلكتروني (HTTPS)' : 'Website (HTTPS)'}</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={reqForm.websiteUrl}
                    onChange={(e) => setReqForm((p) => ({ ...p, websiteUrl: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">{isAr ? 'نبذة تعريفية وخبرتك في PWA *' : 'Bio & PWA Experience *'}</label>
                <textarea
                  required
                  minLength={15}
                  rows={3}
                  value={reqForm.bio}
                  onChange={(e) => setReqForm((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReq || !user?.emailVerified}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{submittingReq ? t.status.loading : isAr ? 'إرسال طلب المطور' : 'Submit Developer Request'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const statusBadge = (status: DeveloperAppItem['status']) => {
    const map: Record<DeveloperAppItem['status'], { labelAr: string; labelEn: string; cls: string }> = {
      APPROVED: { labelAr: 'منشور', labelEn: 'Published', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
      PENDING_REVIEW: { labelAr: 'قيد المراجعة', labelEn: 'Pending Review', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
      CHANGES_REQUESTED: { labelAr: 'مطلوب تعديل', labelEn: 'Changes Requested', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300' },
      REJECTED: { labelAr: 'مرفوض', labelEn: 'Rejected', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
      DRAFT: { labelAr: 'مسودة', labelEn: 'Draft', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
      HIDDEN: { labelAr: 'مخفي', labelEn: 'Hidden', cls: 'bg-slate-200 text-slate-600' },
    };
    const item = map[status];
    return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.cls}`}>{isAr ? item.labelAr : item.labelEn}</span>;
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-20 end-4 z-50 rounded-2xl px-4 py-3 text-xs font-bold shadow-lg lg:bottom-6 ${
            toast.ok ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex items-center gap-3">
          <Icon3D name="productivity" size={48} />
          <div>
            <h1 className="text-xl font-extrabold text-[#182860] dark:text-white">{t.nav.developer}</h1>
            <p className="text-xs text-slate-500">
              {devStatus?.profile?.displayName} {devStatus?.profile?.studioName ? `· ${devStatus.profile.studioName}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNewAppModal}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white shadow-sm hover:bg-[#1D4ED8]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? 'تقديم تطبيق جديد' : 'Submit New App'}</span>
        </button>
      </div>

      {/* Real KPI Cards */}
      {dashboard && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: isAr ? 'التطبيقات' : 'Apps', value: dashboard.summary.totalApps, icon: Package },
            { label: isAr ? 'المنشورة' : 'Published', value: dashboard.summary.publishedApps, icon: CheckCircle2 },
            { label: isAr ? 'قيد المراجعة' : 'Pending', value: dashboard.summary.pendingApps, icon: Clock },
            { label: isAr ? 'المشاهدات' : 'Views', value: dashboard.summary.totalViews, icon: Eye },
            { label: isAr ? 'ضغطات التثبيت' : 'Install Clicks', value: dashboard.summary.totalInstallClicks, icon: ArrowUpCircle },
            { label: isAr ? 'متوسط التقييم' : 'Avg Rating', value: dashboard.summary.averageRating.toFixed(1), icon: Star },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#11192E]"
              >
                <Icon className="mb-2 h-4 w-4 text-[#2563EB] dark:text-[#38BDF8]" />
                <p className="text-xl font-extrabold text-slate-900 dark:text-white">{kpi.value}</p>
                <p className="text-[11px] font-medium text-slate-500">{kpi.label}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Apps List */}
      <section className="space-y-3 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
        <h2 className="text-lg font-extrabold text-[#182860] dark:text-white">
          {isAr ? 'تطبيقاتي' : 'My Applications'}
        </h2>

        {apps.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {isAr ? 'لم تقدم أي تطبيقات بعد. اضغط على «تقديم تطبيق جديد» للبدء.' : 'No applications yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {apps.map((app) => (
              <div
                key={app.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 p-4 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div className="flex items-start gap-3">
                  <AppIcon
                    src={app.iconUrl}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {isAr ? app.nameAr : app.nameEn}
                      </h3>
                      {statusBadge(app.status)}
                      <span className="text-[11px] font-bold text-slate-400">v{app.currentVersion}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {isAr ? app.shortDescriptionAr : app.shortDescriptionEn || app.shortDescriptionAr}
                    </p>
                    {app.rejectionReason && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs font-bold text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>{app.rejectionReason}</span>
                      </p>
                    )}
                    {app.updateSubmissions?.[0]?.status === 'PENDING' && (
                      <p className="mt-1 text-[11px] font-bold text-amber-600">
                        {isAr
                          ? `تحديث v${app.updateSubmissions[0].versionNumber} قيد المراجعة`
                          : `Update v${app.updateSubmissions[0].versionNumber} pending review`}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {app.status !== 'PENDING_REVIEW' && (
                    <button
                      type="button"
                      onClick={() => openEditAppModal(app)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t.app.edit}</span>
                    </button>
                  )}

                  {(app.status === 'REJECTED' || app.status === 'CHANGES_REQUESTED' || app.status === 'DRAFT') && (
                    <button
                      type="button"
                      onClick={() => handleResubmit(app.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إعادة إرسال' : 'Resubmit'}</span>
                    </button>
                  )}

                  {app.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setUpdateTarget(app);
                        setUpdateForm({
                          versionNumber: '',
                          appUrl: app.appUrl,
                          manifestUrl: app.manifestUrl,
                          changelogAr: '',
                          changelogEn: '',
                          fixesImprovements: '',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#182860] px-3.5 py-1.5 text-xs font-bold text-white dark:bg-[#2563EB]"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إرسال تحديث' : 'Send Update'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Reviews with Reply */}
      {dashboard && dashboard.recentReviews.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="text-lg font-extrabold text-[#182860] dark:text-white">
            {isAr ? 'أحدث التقييمات والتعليقات' : 'Recent User Reviews'}
          </h2>
          <div className="space-y-3">
            {dashboard.recentReviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    {rev.user.profile ? `${rev.user.profile.firstName} ${rev.user.profile.lastName}` : rev.user.username} ·{' '}
                    <span className="text-[#2563EB]">{isAr ? rev.application.nameAr : rev.application.nameEn}</span>
                  </span>
                  <span className="text-amber-500">{rev.rating} ★</span>
                </div>
                {rev.comment && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>}
                {rev.developerReply ? (
                  <p className="mt-2 rounded-xl bg-blue-50 px-3 py-2 text-xs text-[#182860] dark:bg-blue-950/40 dark:text-sky-200">
                    <MessageSquare className="me-1 inline h-3.5 w-3.5" />
                    {rev.developerReply}
                  </p>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={replyDrafts[rev.id] || ''}
                      onChange={(e) => setReplyDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                      placeholder={isAr ? 'اكتب رداً للمستخدم...' : 'Write a reply...'}
                      className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleReplyReview(rev.application.id, rev.id)}
                      className="rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white"
                    >
                      {isAr ? 'رد' : 'Reply'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Submit / Edit App Modal */}
      {appModalOpen && (
        <div onClick={() => setAppModalOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#11192E]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#182860] dark:text-white">
                {editingAppId ? (isAr ? 'تعديل بيانات التطبيق' : 'Edit Application') : isAr ? 'تقديم تطبيق PWA للمراجعة' : 'Submit PWA for Review'}
              </h3>
              <button type="button" onClick={() => setAppModalOpen(false)} className="rounded-full p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="space-y-4 text-xs">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900">
                <label className="mb-1 block font-bold">{isAr ? 'رابط ملف Manifest (HTTPS) *' : 'Manifest URL (HTTPS) *'}</label>
                <div className="flex gap-2">
                  <input
                    required
                    type="url"
                    placeholder="https://example.com/manifest.json"
                    value={appForm.manifestUrl}
                    onChange={(e) => setAppForm((p) => ({ ...p, manifestUrl: e.target.value }))}
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    disabled={validatingManifest}
                    onClick={handleValidateManifest}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#182860] px-3.5 font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{validatingManifest ? '...' : isAr ? 'فحص Manifest' : 'Validate'}</span>
                  </button>
                </div>
                {manifestHint && <p className="mt-1.5 text-[11px] font-semibold text-[#2563EB] dark:text-[#38BDF8]">{manifestHint}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'اسم التطبيق بالعربية *' : 'App Name (AR) *'}</label>
                  <input required value={appForm.nameAr} onChange={(e) => setAppForm((p) => ({ ...p, nameAr: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'اسم التطبيق بالإنجليزية *' : 'App Name (EN) *'}</label>
                  <input required value={appForm.nameEn} onChange={(e) => setAppForm((p) => ({ ...p, nameEn: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'رابط التطبيق (HTTPS) *' : 'App URL (HTTPS) *'}</label>
                  <input required type="url" value={appForm.appUrl} onChange={(e) => setAppForm((p) => ({ ...p, appUrl: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'اسم الناشر *' : 'Publisher Name *'}</label>
                  <input required value={appForm.publisherName} onChange={(e) => setAppForm((p) => ({ ...p, publisherName: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'رقم الإصدار *' : 'Version *'}</label>
                  <input required pattern="^\d{1,4}\.\d{1,4}\.\d{1,4}$" value={appForm.version} onChange={(e) => setAppForm((p) => ({ ...p, version: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'سياسة الخصوصية (اختياري)' : 'Privacy Policy URL'}</label>
                  <input type="url" value={appForm.privacyPolicyUrl} onChange={(e) => setAppForm((p) => ({ ...p, privacyPolicyUrl: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold">{isAr ? 'التصنيفات (اختر 1 على الأقل) *' : 'Categories *'}</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const checked = appForm.categoryIds.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setAppForm((p) => ({
                            ...p,
                            categoryIds: checked ? p.categoryIds.filter((id) => id !== cat.id) : [...p.categoryIds, cat.id],
                          }))
                        }
                        className={`rounded-full border px-3 py-1 font-bold transition ${
                          checked ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        {isAr ? cat.nameAr : cat.nameEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'وصف مختصر (عربي) *' : 'Short Description (AR) *'}</label>
                  <input required minLength={10} value={appForm.shortDescriptionAr} onChange={(e) => setAppForm((p) => ({ ...p, shortDescriptionAr: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">{isAr ? 'وصف مختصر (إنجليزي)' : 'Short Description (EN)'}</label>
                  <input value={appForm.shortDescriptionEn} onChange={(e) => setAppForm((p) => ({ ...p, shortDescriptionEn: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold">
                  {isAr ? 'الأيقونة (رابط صورة أو manifest.json أو رفع ملف)' : 'App Icon (image URL, manifest.json, or upload)'}
                </label>
                <div className="flex items-center gap-2">
                  <AppIcon
                    src={appForm.iconUrl}
                    alt={appForm.nameEn || 'Preview'}
                    className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white object-cover dark:border-slate-700"
                  />
                  <input
                    type="url"
                    value={appForm.iconUrl}
                    onChange={(e) => setAppForm((p) => ({ ...p, iconUrl: e.target.value }))}
                    placeholder="https://.../icon.png أو https://.../manifest.json"
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 font-bold hover:bg-slate-100 dark:border-slate-700">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingAsset ? '...' : isAr ? 'رفع' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadImage(f, 'icons');
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-bold">{isAr ? 'لقطات الشاشة (سطر لكل رابط HTTPS)' : 'Screenshots (one URL per line)'}</label>
                  <label className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#2563EB]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isAr ? 'رفع لقطة' : 'Upload screenshot'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadImage(f, 'screenshots');
                      }}
                    />
                  </label>
                </div>
                <textarea rows={2} value={appForm.screenshotsText} onChange={(e) => setAppForm((p) => ({ ...p, screenshotsText: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900" />
              </div>

              <div>
                <label className="mb-1 block font-bold">{isAr ? 'المميزات الرئيسية (ميزة في كل سطر)' : 'Key Features (one per line)'}</label>
                <textarea rows={2} value={appForm.featuresText} onChange={(e) => setAppForm((p) => ({ ...p, featuresText: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900" />
              </div>

              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" checked={appForm.supportsOffline} onChange={(e) => setAppForm((p) => ({ ...p, supportsOffline: e.target.checked }))} />
                <span>{isAr ? 'يدعم العمل دون اتصال بالإنترنت (Offline)' : 'Supports offline mode'}</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAppModalOpen(false)} className="rounded-full border border-slate-300 px-5 py-2 font-bold">
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={savingApp || appForm.categoryIds.length === 0} className="rounded-full bg-[#2563EB] px-6 py-2 font-bold text-white disabled:opacity-50">
                  {savingApp ? t.status.loading : isAr ? 'حفظ وإرسال للمراجعة' : 'Save & Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit App Update Modal */}
      {updateTarget && (
        <div onClick={() => setUpdateTarget(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#11192E]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                {isAr ? `إرسال تحديث جديد: ${updateTarget.nameAr}` : `Submit Update: ${updateTarget.nameEn}`}
              </h3>
              <button type="button" onClick={() => setUpdateTarget(null)} className="rounded-full p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitUpdate} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold">{isAr ? 'رقم الإصدار الجديد *' : 'New Version Number *'}</label>
                <input required placeholder="1.4.0" pattern="^\d{1,4}\.\d{1,4}\.\d{1,4}$" value={updateForm.versionNumber} onChange={(e) => setUpdateForm((p) => ({ ...p, versionNumber: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div>
                <label className="mb-1 block font-bold">{isAr ? 'رابط التطبيق المحدث *' : 'Updated App URL *'}</label>
                <input required type="url" value={updateForm.appUrl} onChange={(e) => setUpdateForm((p) => ({ ...p, appUrl: e.target.value }))} className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div>
                <label className="mb-1 block font-bold">{isAr ? 'وصف التغييرات (عربي) *' : 'Changelog (AR) *'}</label>
                <textarea required minLength={5} rows={2} value={updateForm.changelogAr} onChange={(e) => setUpdateForm((p) => ({ ...p, changelogAr: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div>
                <label className="mb-1 block font-bold">{isAr ? 'الإصلاحات والتحسينات' : 'Fixes & Improvements'}</label>
                <textarea rows={2} value={updateForm.fixesImprovements} onChange={(e) => setUpdateForm((p) => ({ ...p, fixesImprovements: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUpdateTarget(null)} className="rounded-full border border-slate-300 px-5 py-2 font-bold">
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={savingUpdate} className="rounded-full bg-[#2563EB] px-6 py-2 font-bold text-white">
                  {savingUpdate ? t.status.loading : isAr ? 'إرسال التحديث للمراجعة' : 'Submit Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

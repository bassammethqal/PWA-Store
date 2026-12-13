import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  MessageSquareWarning,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useLocale } from '../../contexts/LocaleContext';
import { apiClient } from '../../services/api';
import type { ApiEnvelope } from '../../types/api';
import { AppIcon } from '../AppIcon';
import { extractApiError } from './adminTypes';

interface SubmissionItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  publisherName: string;
  shortDescriptionAr: string;
  descriptionAr?: string | null;
  appUrl: string;
  manifestUrl: string;
  iconUrl?: string | null;
  currentVersion: string;
  status: 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  updatedAt: string;
  developer: {
    id: string;
    displayName: string;
    studioName?: string | null;
    contactEmail?: string | null;
    isVerified: boolean;
  };
  categories: Array<{ category: { id: string; nameAr: string; nameEn: string } }>;
  images: Array<{ id: string; imageUrl: string; caption?: string | null }>;
  submissions: Array<{
    id: string;
    status: string;
    decisionNote?: string | null;
    reviewedAt?: string | null;
    createdAt: string;
  }>;
}

interface UpdateQueueItem {
  id: string;
  versionNumber: string;
  appUrl: string;
  manifestUrl?: string | null;
  releaseDate: string;
  changelogAr: string;
  changelogEn?: string | null;
  fixesImprovements?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionNote?: string | null;
  createdAt: string;
  application: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    currentVersion: string;
    publisherName: string;
    iconUrl?: string | null;
  };
}

interface VersionHistoryItem {
  id: string;
  versionNumber: string;
  appUrl: string;
  manifestUrl: string;
  releaseNotesAr?: string | null;
  fixesImprovements?: string | null;
  releaseDate: string;
  isCurrent: boolean;
  application: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    publisherName: string;
    isPublished: boolean;
  };
}

export const SubmissionsReviewSection: React.FC = () => {
  const { locale } = useLocale();
  const [statusFilter, setStatusFilter] = useState<'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED'>(
    'PENDING_REVIEW',
  );
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SubmissionItem | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<SubmissionItem[]>>('/moderation/submissions', {
        params: { status: statusFilter },
      });
      if (res.data?.success && res.data.data) {
        setItems(res.data.data);
      }
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر تحميل الطلبات' : 'Failed to load submissions'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [statusFilter]);

  const handleApprove = async (appId: string) => {
    setBusyId(appId);
    setFeedback(null);
    try {
      await apiClient.post(`/moderation/submissions/${appId}/approve`);
      setFeedback(locale === 'ar' ? 'تمت الموافقة ونشر التطبيق بنجاح.' : 'Application approved and published.');
      setSelected(null);
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر اعتماد التطبيق' : 'Approval failed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDecisionWithReason = async (appId: string, mode: 'reject' | 'request-changes') => {
    if (decisionNote.trim().length < 5) {
      setFeedback(
        locale === 'ar'
          ? 'يرجى كتابة سبب واضح لا يقل عن 5 أحرف قبل الرفض أو طلب التعديل.'
          : 'Please enter a reason of at least 5 characters.',
      );
      return;
    }
    setBusyId(appId);
    setFeedback(null);
    try {
      await apiClient.post(`/moderation/submissions/${appId}/${mode}`, { reason: decisionNote.trim() });
      setDecisionNote('');
      setSelected(null);
      setFeedback(
        mode === 'reject'
          ? locale === 'ar'
            ? 'تم رفض الطلب وإشعار المطور.'
            : 'Submission rejected and developer notified.'
          : locale === 'ar'
            ? 'تم إرسال طلب التعديلات للمطور.'
            : 'Changes requested and developer notified.',
      );
      await load();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر تنفيذ القرار' : 'Action failed'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'مراجعة طلبات التطبيقات' : 'App Submission Reviews'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'فحص الروابط والصور والبيانات والموافقة أو طلب التعديلات قبل النشر'
              : 'Inspect manifests, URLs, screenshots, and approve/reject submissions'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['PENDING_REVIEW', locale === 'ar' ? 'قيد المراجعة' : 'Pending'],
              ['CHANGES_REQUESTED', locale === 'ar' ? 'بانتظار تعديل المطور' : 'Changes Requested'],
              ['APPROVED', locale === 'ar' ? 'مقبولة' : 'Approved'],
              ['REJECTED', locale === 'ar' ? 'مرفوضة' : 'Rejected'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                statusFilter === val
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-semibold text-slate-500 dark:border-slate-700 dark:bg-[#111936]">
          {locale === 'ar' ? 'لا توجد طلبات في هذه الحالة حالياً.' : 'No submissions found in this queue.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AppIcon
                      src={item.iconUrl}
                      alt={item.nameAr}
                      className="h-14 w-14 rounded-2xl border border-slate-200 object-cover dark:border-slate-700"
                    />
                    <div>
                      <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                        {locale === 'ar' ? item.nameAr : item.nameEn}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {item.publisherName} · v{item.currentVersion} · {item.developer.displayName}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {item.status}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.shortDescriptionAr}</p>

                <div className="flex flex-wrap gap-2 text-xs">
                  <a
                    href={item.appUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-[#2563EB] hover:bg-slate-200 dark:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {locale === 'ar' ? 'معاينة التطبيق' : 'Preview App'}
                  </a>
                  <a
                    href={item.manifestUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Manifest JSON
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    setDecisionNote('');
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#182860] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  {locale === 'ar' ? 'تفاصيل والصور وسجل المراجعة' : 'Inspect Screenshots & History'}
                </button>

                {(item.status === 'PENDING_REVIEW' || item.status === 'CHANGES_REQUESTED') && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleApprove(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {locale === 'ar' ? 'موافقة ونشر' : 'Approve & Publish'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111936]">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#182860] dark:text-white">
                  {selected.nameAr} / {selected.nameEn}
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.developer.displayName} ({selected.developer.contactEmail || '—'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>

            {selected.descriptionAr && (
              <p className="mb-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-[#0B1224] dark:text-slate-300">
                {selected.descriptionAr}
              </p>
            )}

            {selected.images.length > 0 && (
              <div className="mb-4">
                <h4 className="mb-2 text-xs font-bold text-slate-500">
                  {locale === 'ar' ? 'لقطات الشاشة' : 'Screenshots'}
                </h4>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {selected.images.map((img) => (
                    <img
                      key={img.id}
                      src={img.imageUrl}
                      alt={img.caption || selected.nameEn}
                      className="h-44 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                    />
                  ))}
                </div>
              </div>
            )}

            {selected.submissions.length > 0 && (
              <div className="mb-4 space-y-2">
                <h4 className="text-xs font-bold text-slate-500">
                  {locale === 'ar' ? 'سجل قرارات المراجعة' : 'Review History'}
                </h4>
                <div className="space-y-1.5">
                  {selected.submissions.map((sub) => (
                    <div key={sub.id} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                      <span className="font-bold">{sub.status}</span> ·{' '}
                      <span className="text-slate-500">{new Date(sub.createdAt).toLocaleString()}</span>
                      {sub.decisionNote && <p className="mt-1 text-rose-600 dark:text-rose-400">{sub.decisionNote}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(selected.status === 'PENDING_REVIEW' || selected.status === 'CHANGES_REQUESTED') && (
              <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <textarea
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  rows={3}
                  placeholder={
                    locale === 'ar'
                      ? 'اكتب ملاحظات المراجعة أو سبب الرفض / التعديلات المطلوبة...'
                      : 'Enter review notes or rejection reason...'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => void handleApprove(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {locale === 'ar' ? 'موافقة ونشر' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => void handleDecisionWithReason(selected.id, 'request-changes')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
                  >
                    <MessageSquareWarning className="h-4 w-4" />
                    {locale === 'ar' ? 'طلب تعديلات' : 'Request Changes'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => void handleDecisionWithReason(selected.id, 'reject')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <XCircle className="h-4 w-4" />
                    {locale === 'ar' ? 'رفض مع السبب' : 'Reject'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const VersionsUpdatesSection: React.FC = () => {
  const { locale } = useLocale();
  const [subTab, setSubTab] = useState<'queue' | 'history'>('queue');
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [updates, setUpdates] = useState<UpdateQueueItem[]>([]);
  const [versions, setVersions] = useState<VersionHistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<UpdateQueueItem[]>>('/moderation/updates', {
        params: { status: statusFilter },
      });
      if (res.data?.success && res.data.data) setUpdates(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<VersionHistoryItem[]>>('/admin/versions', {
        params: { search: search.trim() || undefined },
      });
      if (res.data?.success && res.data.data) setVersions(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'queue') void loadQueue();
    else void loadHistory();
  }, [subTab, statusFilter]);

  const handleApproveUpdate = async (id: string) => {
    setFeedback(null);
    try {
      await apiClient.post(`/moderation/updates/${id}/approve`);
      setFeedback(
        locale === 'ar'
          ? 'تم اعتماد التحديث وإشعار المستخدمين المضاف لديهم التطبيق في المفضلة.'
          : 'Update approved and favorited users notified.',
      );
      await loadQueue();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر قبول التحديث' : 'Failed to approve update'));
    }
  };

  const handleRejectUpdate = async (id: string) => {
    const reason = (reasons[id] || '').trim();
    if (reason.length < 5) {
      setFeedback(locale === 'ar' ? 'أدخل سبب الرفض (5 أحرف على الأقل).' : 'Provide a rejection reason (min 5 chars).');
      return;
    }
    try {
      await apiClient.post(`/moderation/updates/${id}/reject`, { reason });
      setFeedback(locale === 'ar' ? 'تم رفض التحديث وإشعار المطور.' : 'Update rejected.');
      await loadQueue();
    } catch (err) {
      setFeedback(extractApiError(err, locale === 'ar' ? 'تعذر رفض التحديث' : 'Reject failed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة الإصدارات والتحديثات' : 'Versions & App Updates'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'مراجعة طلبات تحديث التطبيقات ومتابعة سجل الإصدارات المعتمدة'
              : 'Review submitted updates and browse full version history'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              subTab === 'queue'
                ? 'bg-[#2563EB] text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {locale === 'ar' ? 'مراجعة التحديثات' : 'Update Queue'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              subTab === 'history'
                ? 'bg-[#2563EB] text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            {locale === 'ar' ? 'سجل الإصدارات' : 'Version History'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {subTab === 'queue' ? (
        <>
          <div className="flex gap-2">
            {(['PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  statusFilter === st
                    ? 'bg-[#182860] text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ) : updates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#111936]">
              {locale === 'ar' ? 'لا توجد تحديثات في هذه القائمة.' : 'No updates in this queue.'}
            </div>
          ) : (
            <div className="space-y-4">
              {updates.map((upd) => (
                <div
                  key={upd.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                        {locale === 'ar' ? upd.application.nameAr : upd.application.nameEn} · v{upd.versionNumber}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {locale === 'ar' ? 'الإصدار الحالي:' : 'Current:'} v{upd.application.currentVersion} ·{' '}
                        {new Date(upd.releaseDate).toLocaleDateString()}
                      </p>
                    </div>
                    <a
                      href={upd.appUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#2563EB] dark:bg-slate-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {locale === 'ar' ? 'معاينة الرابط' : 'Preview URL'}
                    </a>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {upd.changelogAr}
                  </p>
                  {upd.fixesImprovements && (
                    <p className="mt-1 text-xs text-slate-500">{upd.fixesImprovements}</p>
                  )}

                  {upd.status === 'PENDING' && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => void handleApproveUpdate(upd.id)}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        {locale === 'ar' ? 'موافقة واعتماد الإصدار' : 'Approve Version'}
                      </button>
                      <input
                        type="text"
                        value={reasons[upd.id] || ''}
                        onChange={(e) => setReasons((prev) => ({ ...prev, [upd.id]: e.target.value }))}
                        placeholder={locale === 'ar' ? 'سبب الرفض...' : 'Rejection reason...'}
                        className="min-w-48 flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRejectUpdate(upd.id)}
                        className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                      >
                        {locale === 'ar' ? 'رفض' : 'Reject'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={locale === 'ar' ? 'ابحث باسم التطبيق أو رقم الإصدار...' : 'Search app name or version...'}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-xs dark:border-slate-700 dark:bg-[#111936] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'بحث' : 'Search'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 text-start">{locale === 'ar' ? 'التطبيق' : 'Application'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'الإصدار' : 'Version'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'تاريخ الإصدار' : 'Release Date'}</th>
                  <th className="py-2 text-start">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5 font-bold text-[#182860] dark:text-white">
                      {locale === 'ar' ? v.application.nameAr : v.application.nameEn}
                    </td>
                    <td className="py-2.5 font-mono">v{v.versionNumber}</td>
                    <td className="py-2.5 text-slate-500">{new Date(v.releaseDate).toLocaleDateString()}</td>
                    <td className="py-2.5">
                      {v.isCurrent ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {locale === 'ar' ? 'الحالي' : 'Current'}
                        </span>
                      ) : (
                        <span className="text-slate-400">{locale === 'ar' ? 'سابق' : 'Archived'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

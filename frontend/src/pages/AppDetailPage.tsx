import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Download,
  Edit3,
  ExternalLink,
  Flag,
  Heart,
  Share2,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { AppCard } from '../components/AppCard';
import { AppIcon } from '../components/AppIcon';
import { Icon3D } from '../components/icons3d/Icon3D';
import { useAuth } from '../contexts/AuthContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { useLocale } from '../contexts/LocaleContext';
import { fetchAppDetail, fetchAppReviews } from '../lib/prefetch';
import { invalidateQuery, useCachedQuery } from '../lib/queryCache';
import { apiClient } from '../services/api';
import type { AppDetailItem } from '../types/api';

function detectPlatform(): 'IOS' | 'ANDROID' | 'DESKTOP' {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'IOS';
  if (/android/.test(ua)) return 'ANDROID';
  return 'DESKTOP';
}

export const AppDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { locale, t } = useLocale();
  const { isAuthenticated, user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();

  const detailKey = slug ? `app:detail:${slug}` : 'app:detail:none';
  const reviewsKey = slug ? `app:reviews:${slug}` : 'app:reviews:none';

  const {
    data: cachedApp,
    loading,
    refetch: refetchDetail,
    mutate: mutateApp,
  } = useCachedQuery(detailKey, () => fetchAppDetail(slug!), {
    enabled: Boolean(slug),
    staleTime: 30_000,
    keepPreviousData: false,
  });

  const { data: reviews = [], refetch: refetchReviews } = useCachedQuery(
    reviewsKey,
    () => fetchAppReviews(slug!),
    {
      enabled: Boolean(slug),
      staleTime: 20_000,
      keepPreviousData: false,
    },
  );

  const app = cachedApp ?? null;
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  useEffect(() => {
    if (!app?.id || !slug) return;
    void apiClient
      .post('/analytics/page-view', {
        applicationId: app.id,
        path: `/apps/${slug}`,
        locale,
      })
      .catch(() => {});
  }, [app?.id, slug, locale]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />;
  }

  if (!app) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#11192E]">
        <Icon3D name="empty-search" size={72} />
        <h1 className="mt-4 text-xl font-extrabold">{t.search.emptyTitle}</h1>
        <Link to="/" className="mt-4 rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold text-white">
          {t.nav.home}
        </Link>
      </div>
    );
  }

  const name = locale === 'ar' ? app.nameAr : app.nameEn || app.nameAr;
  const shortDesc = locale === 'ar' ? app.shortDescriptionAr : app.shortDescriptionEn || app.shortDescriptionAr;
  const description = locale === 'ar' ? app.descriptionAr : app.descriptionEn || app.descriptionAr;
  const fav = isFavorite(app.id);
  const platform = detectPlatform();
  const canInteract = isAuthenticated && Boolean(user?.emailVerified);
  const ownReview = reviews.find((r) => r.userId === user?.id);

  const handleInstallClick = () => {
    void apiClient.post('/analytics/install-event', {
      applicationId: app.id,
      eventType: 'INSTALL_CLICKED',
      platform,
    });
    mutateApp((prev: AppDetailItem | null | undefined) =>
      prev ? { ...prev, installClicksCount: prev.installClicksCount + 1 } : null,
    );
    setShowInstallModal(true);
  };

  const handleOpenApp = () => {
    void apiClient.post('/analytics/install-event', {
      applicationId: app.id,
      eventType: 'APP_OPENED',
      platform,
    });
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: name, text: shortDesc, url: window.location.href }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const handleFavorite = async () => {
    const res = await toggleFavorite(app);
    if (!res.ok) {
      setFeedback(res.reason === 'auth' ? t.app.loginToInteract : t.app.verifyEmailPrompt);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canInteract) return;
    setSubmittingReview(true);
    setFeedback(null);
    try {
      if (editingReviewId) {
        await apiClient.patch(`/reviews/${editingReviewId}`, { rating, comment });
      } else {
        await apiClient.post(`/apps/${app.slug}/reviews`, { rating, comment });
      }
      setEditingReviewId(null);
      setComment('');
      invalidateQuery(detailKey, true);
      invalidateQuery(reviewsKey, true);
      invalidateQuery('storefront:homepage', true);
      await Promise.all([refetchDetail(), refetchReviews()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setFeedback(msg || 'Error submitting review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    await apiClient.delete(`/reviews/${id}`).catch(() => {});
    invalidateQuery(detailKey, true);
    invalidateQuery(reviewsKey, true);
    invalidateQuery('storefront:homepage', true);
    await Promise.all([refetchDetail(), refetchReviews()]);
  };

  const handleReportReview = async (id: string) => {
    if (!canInteract) {
      setFeedback(t.app.loginToInteract);
      return;
    }
    await apiClient.post(`/reviews/${id}/report`, { reason: 'Inappropriate content' }).catch(() => {});
    setFeedback(locale === 'ar' ? 'تم استلام البلاغ للمراجعة.' : 'Report submitted for moderation.');
  };

  return (
    <div className="space-y-8">
      {/* Header Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/85 bg-white p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="pointer-events-none absolute -top-16 -end-16 h-48 w-48 rounded-full bg-[#38BDF8]/12 blur-3xl dark:bg-[#2563EB]/20" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start">
          <AppIcon
            src={app.iconUrl}
            alt={name}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="h-24 w-24 shrink-0 rounded-3xl object-cover shadow-md ring-1 ring-slate-200 dark:ring-slate-700"
          />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {app.primaryCategory && (
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB] dark:bg-blue-950/60 dark:text-[#38BDF8]">
                  {locale === 'ar' ? app.primaryCategory.nameAr : app.primaryCategory.nameEn}
                </span>
              )}
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                v{app.currentVersion}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold text-[#182860] sm:text-3xl dark:text-white">{name}</h1>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
              <span>{app.publisherName}</span>
              {app.developer?.isVerified && <ShieldCheck className="h-4 w-4 text-[#2563EB]" />}
            </p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{shortDesc}</p>

            {/* Metrics Bar */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-bold">
              <div>
                <span className="flex items-center gap-1 text-base text-slate-900 dark:text-white">
                  {app.ratingAverage > 0 ? app.ratingAverage.toFixed(1) : '—'}
                  <Star className="h-4 w-4 fill-[#FACC15] text-[#F59E0B]" />
                </span>
                <span className="text-slate-500">
                  {app.reviewsCount} {t.app.reviewsLabel}
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="block text-base text-slate-900 dark:text-white">
                  {app.confirmedInstallsCount || app.installClicksCount}
                </span>
                <span className="text-slate-500">
                  {app.confirmedInstallsCount > 0 ? t.app.installsLabel : t.app.clicksLabel}
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="block text-base text-slate-900 dark:text-white">
                  {app.lastUpdatedAt ? new Date(app.lastUpdatedAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US') : '—'}
                </span>
                <span className="text-slate-500">{t.app.lastUpdated}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          {app.isPwaInstallable && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#1D4ED8]"
            >
              <Download className="h-4 w-4" />
              <span>{t.app.install}</span>
            </button>
          )}

          <a
            href={app.appUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenApp}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <ExternalLink className="h-4 w-4" />
            <span>{t.app.open}</span>
          </a>

          <button
            type="button"
            onClick={handleFavorite}
            className={`inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-bold transition ${
              fav
                ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/50'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{fav ? t.app.favorited : t.app.favorite}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Share2 className="h-4 w-4" />}
            <span>{copied ? t.app.copied : t.app.share}</span>
          </button>
        </div>
      </section>

      {/* Screenshots */}
      {app.images && app.images.length > 0 && (
        <section className="rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="mb-4 text-lg font-extrabold text-[#182860] dark:text-white">{t.app.screenshots}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {app.images.map((img) => (
              <img
                key={img.id}
                src={img.imageUrl}
                alt={img.caption || name}
                loading="lazy"
                decoding="async"
                className="h-64 w-auto rounded-2xl border border-slate-200 object-cover dark:border-slate-700"
              />
            ))}
          </div>
        </section>
      )}

      {/* About, Features & Version History */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-4 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="text-lg font-extrabold text-[#182860] dark:text-white">{t.app.about}</h2>
          <p className="text-sm leading-[1.85] text-slate-700 dark:text-slate-300">{description || shortDesc}</p>

          {Array.isArray(app.features) && app.features.length > 0 && (
            <div className="pt-2">
              <h3 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">{t.app.features}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {app.features.map((feat, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {app.privacyPolicyUrl && (
            <a
              href={app.privacyPolicyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline dark:text-[#38BDF8]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t.app.privacyPolicy}</span>
            </a>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="mb-4 text-lg font-extrabold text-[#182860] dark:text-white">{t.app.versionHistory}</h2>
          <div className="space-y-3">
            {app.versions.map((v) => (
              <div key={v.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#2563EB] dark:text-[#38BDF8]">v{v.versionNumber}</span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(v.releaseDate).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {locale === 'ar' ? v.releaseNotesAr : v.releaseNotesEn || v.releaseNotesAr}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Ratings & Reviews */}
      <section className="space-y-5 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]">
        <h2 className="text-lg font-extrabold text-[#182860] dark:text-white">{t.app.reviewsTitle}</h2>

        {feedback && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            {feedback}
          </div>
        )}

        {canInteract ? (
          (!ownReview || editingReviewId) && (
            <form onSubmit={handleReviewSubmit} className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/70">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{t.app.writeReview}</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" onClick={() => setRating(s)} aria-label={`${s} stars`}>
                      <Star className={`h-5 w-5 ${s <= rating ? 'fill-[#FACC15] text-[#F59E0B]' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.app.commentPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8]"
                >
                  {editingReviewId ? t.app.updateReview : t.app.submitReview}
                </button>
                {editingReviewId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReviewId(null);
                      setComment('');
                    }}
                    className="rounded-full border border-slate-300 px-4 py-2 text-xs font-bold"
                  >
                    {locale === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
              </div>
            </form>
          )
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            {isAuthenticated ? t.app.verifyEmailPrompt : t.app.loginToInteract}{' '}
            {!isAuthenticated && (
              <Link to="/login" className="text-[#2563EB] underline dark:text-[#38BDF8]">
                {t.nav.login}
              </Link>
            )}
          </div>
        )}

        <div className="space-y-3">
          {reviews.map((rev) => {
            const isMine = rev.userId === user?.id;
            const authorName = rev.user.profile
              ? `${rev.user.profile.firstName} ${rev.user.profile.lastName}`.trim()
              : rev.user.username;
            return (
              <div key={rev.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{authorName}</p>
                    <div className="mt-0.5 flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${s <= rev.rating ? 'fill-[#FACC15] text-[#F59E0B]' : 'text-slate-300'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {isMine ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReviewId(rev.id);
                            setRating(rev.rating);
                            setComment(rev.comment || '');
                          }}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-[#2563EB]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>{t.app.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          className="inline-flex items-center gap-1 text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t.app.delete}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReportReview(rev.id)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-500"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>{t.app.report}</span>
                      </button>
                    )}
                  </div>
                </div>
                {rev.comment && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Similar Apps */}
      {app.similarApps.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-[#182860] dark:text-white">{t.app.similarApps}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {app.similarApps.map((sim) => (
              <AppCard key={sim.id} app={sim} />
            ))}
          </div>
        </section>
      )}

      {/* Platform-Aware Install Instructions Modal */}
      {showInstallModal && (
        <div
          onClick={() => setShowInstallModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#11192E]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-[#2563EB]" />
                <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                  {t.app.installGuideTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {platform === 'IOS' ? (
                <div className="rounded-2xl bg-blue-50 p-4 dark:bg-blue-950/40">
                  <p className="mb-2 font-bold text-[#182860] dark:text-white">{t.app.iosGuideTitle}</p>
                  <ol className="list-decimal space-y-1 ps-4">
                    {t.app.iosSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              ) : (
                <div className="rounded-2xl bg-blue-50 p-4 dark:bg-blue-950/40">
                  <p className="mb-2 font-bold text-[#182860] dark:text-white">{t.app.androidGuideTitle}</p>
                  <ol className="list-decimal space-y-1 ps-4">
                    {t.app.androidSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <a
                href={app.appUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenApp}
                className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t.app.launchApp}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

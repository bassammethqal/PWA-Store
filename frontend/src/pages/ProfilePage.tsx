import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, Code2, Globe, LogOut, Mail, Moon, Save, ShieldCheck, Smartphone, Sun, User as UserIcon } from 'lucide-react';
import { registerWebPushDevice } from '../services/fcm';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { useTheme } from '../contexts/ThemeContext';
import { apiClient } from '../services/api';
import type { ApiEnvelope, AuthUser } from '../types/api';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const ProfilePage: React.FC = () => {
  const { locale, toggleLocale, t } = useLocale();
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, hasPermission, refreshUser, logout } = useAuth();

  const [firstName, setFirstName] = useState(user?.profile?.firstName || '');
  const [lastName, setLastName] = useState(user?.profile?.lastName || '');
  const [phone, setPhone] = useState(user?.profile?.phone || '');
  const [city, setCity] = useState(user?.profile?.city || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [storePrompt, setStorePrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (user?.profile) {
      setFirstName(user.profile.firstName || '');
      setLastName(user.profile.lastName || '');
      setPhone(user.profile.phone || '');
      setCity(user.profile.city || '');
      setBio(user.profile.bio || '');
    }
  }, [user]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setStorePrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallStore = async () => {
    if (!storePrompt) return;
    await storePrompt.prompt();
    await storePrompt.userChoice;
    setStorePrompt(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiClient.patch<ApiEnvelope<AuthUser>>('/auth/profile', {
        firstName,
        lastName,
        phone: phone || null,
        city: city || null,
        bio: bio || null,
        preferredLocale: locale,
        preferredTheme: isDark ? 'dark' : 'light',
      });
      if (res.data?.success) {
        await refreshUser();
        setMsg(locale === 'ar' ? 'تم حفظ التغييرات بنجاح' : 'Profile saved successfully');
      }
    } catch {
      setMsg(locale === 'ar' ? 'تعذر حفظ البيانات' : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    await apiClient.post('/auth/resend-verification').catch(() => {});
    setMsg(locale === 'ar' ? 'تم إرسال رابط تأكيد البريد' : 'Verification link sent');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-extrabold text-[#182860] dark:text-white">{t.profile.title}</h1>

      {msg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{msg}</span>
        </div>
      )}

      {/* Account Card */}
      {isAuthenticated && user ? (
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/85 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2563EB] text-xl font-extrabold text-white">
              {(user.profile?.firstName || user.username).charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-base font-extrabold text-slate-900 dark:text-white">
                {user.profile ? `${user.profile.firstName} ${user.profile.lastName}` : user.username}
              </p>
              <p className="text-xs text-slate-500">{user.email}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB] dark:bg-blue-950 dark:text-[#38BDF8]">
                  {user.roles.join(', ')}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    user.emailVerified
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {user.emailVerified ? t.profile.verified : t.profile.unverified}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!user.emailVerified && (
              <button
                type="button"
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{t.auth.resendVerify}</span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-600 dark:border-rose-900 dark:bg-rose-950/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t.brand.name}</h2>
              <p className="text-xs text-slate-500">{t.auth.loginSubtitle}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to="/login" className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold text-white">
              {t.nav.login}
            </Link>
            <Link
              to="/register"
              className="rounded-full border border-slate-300 px-5 py-2 text-xs font-bold dark:border-slate-700"
            >
              {t.nav.register}
            </Link>
          </div>
        </div>
      )}

      {/* Preferences */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-[#11192E]">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span className="flex items-center gap-3 text-sm font-bold">
            {isDark ? <Sun className="h-4 w-4 text-[#FACC15]" /> : <Moon className="h-4 w-4 text-[#2563EB]" />}
            <span>{t.profile.appearance}</span>
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800">
            {isDark ? t.status.themeDark : t.status.themeLight}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span className="flex items-center gap-3 text-sm font-bold">
            <Globe className="h-4 w-4 text-[#2563EB] dark:text-[#38BDF8]" />
            <span>{t.profile.language}</span>
          </span>
          <span className="rounded-full border border-amber-300/70 bg-[#FACC15]/20 px-3 py-1 text-xs font-extrabold text-[#182860] dark:border-[#FACC15]/40 dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
            {locale === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}
          </span>
        </button>

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => {
              void registerWebPushDevice().then((r) =>
                setMsg(r.registered ? (locale === 'ar' ? 'تم تفعيل إشعارات المتصفح' : 'Push enabled') : r.reason || ''),
              );
            }}
            className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <span className="flex items-center gap-3 text-sm font-bold">
              <Bell className="h-4 w-4 text-[#2563EB]" />
              <span>{locale === 'ar' ? 'إشعارات الدفع (FCM)' : 'Push Notifications (FCM)'}</span>
            </span>
          </button>
        )}

        {isAuthenticated && (
          <Link
            to="/developer"
            className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <span className="flex items-center gap-3 text-sm font-bold text-[#182860] dark:text-white">
              <Code2 className="h-4 w-4 text-[#2563EB]" />
              <span>{t.nav.developer}</span>
            </span>
          </Link>
        )}

        {isAuthenticated && hasPermission('admin.dashboard.view') && (
          <Link
            to="/admin"
            className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <span className="flex items-center gap-3 text-sm font-bold text-[#182860] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              <span>{t.nav.admin}</span>
            </span>
          </Link>
        )}

        {storePrompt && (
          <button
            type="button"
            onClick={handleInstallStore}
            className="flex w-full items-center justify-between px-5 py-4 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <span className="flex items-center gap-3 text-sm font-bold text-[#2563EB] dark:text-[#38BDF8]">
              <Smartphone className="h-4 w-4" />
              <span>{t.profile.installStoreBtn}</span>
            </span>
          </button>
        )}
      </div>

      {/* Edit Profile Form */}
      {isAuthenticated && user && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11192E]"
        >
          <h2 className="text-base font-extrabold text-[#182860] dark:text-white">{t.profile.editProfile}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                {t.auth.firstName}
              </label>
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                {t.auth.lastName}
              </label>
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'رقم الهاتف' : 'Phone'}
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                {locale === 'ar' ? 'المدينة' : 'City'}
              </label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              {locale === 'ar' ? 'نبذة تعريفية' : 'Bio'}
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8]"
          >
            <Save className="h-4 w-4" />
            <span>{t.profile.saveChanges}</span>
          </button>
        </form>
      )}
    </div>
  );
};

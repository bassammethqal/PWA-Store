import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { apiClient } from '../services/api';

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { t } = useLocale();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error');

  useEffect(() => {
    if (!token) return;
    apiClient
      .post('/auth/verify-email', { token })
      .then(() => {
        setStatus('ok');
        void refreshUser();
      })
      .catch(() => setStatus('error'));
  }, [token, refreshUser]);

  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-[#11192E]">
        <CheckCircle2 className={`mx-auto mb-3 h-12 w-12 ${status === 'ok' ? 'text-emerald-500' : 'text-slate-400'}`} />
        <h1 className="text-lg font-extrabold">{t.auth.verifyTitle}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {status === 'loading'
            ? t.status.loading
            : status === 'ok'
              ? t.auth.verifiedSuccess
              : 'Invalid or expired verification link.'}
        </p>
        <Link to="/" className="mt-5 inline-block rounded-full bg-[#2563EB] px-6 py-2 text-xs font-bold text-white">
          {t.nav.home}
        </Link>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useLocale();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/auth/forgot-password', { email: email.trim() }).catch(() => {});
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="mb-4 text-xl font-extrabold text-[#182860] dark:text-white">{t.auth.forgotTitle}</h1>
        {sent ? (
          <p className="text-sm text-emerald-600">If an account exists for that email, a reset link has been sent.</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              placeholder={t.auth.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <button type="submit" className="h-10 w-full rounded-full bg-[#2563EB] text-xs font-bold text-white">
              {t.auth.sendReset}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { t } = useLocale();
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await apiClient.post('/auth/reset-password', { token, newPassword });
      setDone(true);
    } catch {
      setErr('Invalid or expired token');
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="mb-4 text-xl font-extrabold text-[#182860] dark:text-white">{t.auth.resetTitle}</h1>
        {done ? (
          <Link to="/login" className="inline-block rounded-full bg-[#2563EB] px-6 py-2 text-xs font-bold text-white">
            {t.nav.login}
          </Link>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {err && <p className="text-xs font-bold text-rose-600">{err}</p>}
            <input
              type="password"
              required
              minLength={8}
              placeholder={t.auth.newPassword}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <button type="submit" className="h-10 w-full rounded-full bg-[#2563EB] text-xs font-bold text-white">
              {t.auth.resetTitle}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { apiClient } from '../services/api';
import type { ApiEnvelope, AuthUser } from '../types/api';

export const LoginPage: React.FC = () => {
  const { t } = useLocale();
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string; refreshToken: string }>>(
        '/auth/login',
        { login: login.trim(), password },
      );
      if (res.data?.success && res.data.data) {
        setSession(res.data.data.accessToken, res.data.data.refreshToken, res.data.data.user);
        navigate('/');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-3xl border border-slate-200/85 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#11192E]">
        <div className="mb-6 text-center">
          <img src="/logo-icon.png" alt="PWA Store" className="mx-auto mb-3 h-14 w-14 object-contain" />
          <h1 className="text-xl font-extrabold text-[#182860] dark:text-white">{t.auth.loginTitle}</h1>
          <p className="mt-1 text-xs text-slate-500">{t.auth.loginSubtitle}</p>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t.auth.identifier}
            </label>
            <input
              type="text"
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">{t.auth.password}</label>
              <Link to="/forgot-password" className="text-[11px] font-bold text-[#2563EB] hover:underline">
                {t.auth.forgotPassword}
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#2563EB] text-sm font-bold text-white shadow-sm hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {loading ? t.status.loading : t.auth.submitLogin}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          {t.auth.noAccount}{' '}
          <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
            {t.auth.createAccount}
          </Link>
        </p>
      </div>
    </div>
  );
};

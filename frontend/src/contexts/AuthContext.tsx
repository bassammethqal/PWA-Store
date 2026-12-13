import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearAuthScopedQueries } from '../lib/queryCache';
import { apiClient, clearTokens, getAccessToken, getRefreshToken, setTokens } from '../services/api';
import type { ApiEnvelope, AuthUser } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
  hasAnyRole: (...roles: string[]) => boolean;
  setSession: (accessToken: string, refreshToken: string, user: AuthUser) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken() && !getRefreshToken()) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiClient.get<ApiEnvelope<AuthUser>>('/auth/me');
      if (res.data?.success && res.data.data) {
        setUser(res.data.data);
      } else {
        setUser(null);
      }
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setSession = (accessToken: string, refreshToken: string, nextUser: AuthUser) => {
    clearAuthScopedQueries();
    setTokens(accessToken, refreshToken);
    setUser(nextUser);
  };

  const logout = async () => {
    try {
      const refreshToken = getRefreshToken();
      await apiClient.post('/auth/logout', { refreshToken });
    } catch {
      // ignore network failure on logout
    } finally {
      clearTokens();
      clearAuthScopedQueries();
      setUser(null);
    }
  };

  const hasPermission = (permission: string) => {
    if (!user) return false;
    if (user.roles.includes('super_admin')) return true;
    return user.permissions.includes(permission);
  };

  const hasAnyRole = (...roles: string[]) => {
    if (!user) return false;
    return roles.some((role) => user.roles.includes(role));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        hasPermission,
        hasAnyRole,
        setSession,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

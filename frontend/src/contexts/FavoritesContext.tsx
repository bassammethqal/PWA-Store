import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchWithCache, getCachedRecord, invalidateQuery, setQueryCache } from '../lib/queryCache';
import { apiClient } from '../services/api';
import { useAuth } from './AuthContext';
import type { ApiEnvelope, AppCardItem } from '../types/api';

interface FavoritesContextValue {
  favoriteIds: string[];
  favorites: AppCardItem[];
  loading: boolean;
  isFavorite: (appId: string) => boolean;
  toggleFavorite: (app: AppCardItem) => Promise<{ ok: boolean; reason?: 'auth' | 'verify' | 'error' }>;
  refreshFavorites: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<AppCardItem[]>([]);
  const [loading, setLoading] = useState(false);

  const favCacheKey = user?.id ? `favorites:user:${user.id}` : '';

  const refreshFavorites = useCallback(async (force = false) => {
    if (!isAuthenticated || !favCacheKey) {
      setFavoriteIds([]);
      setFavorites([]);
      return;
    }

    const cached = getCachedRecord<AppCardItem[]>(favCacheKey);
    if (cached && !force) {
      setFavorites(cached.data);
      setFavoriteIds(cached.data.map((a) => a.id));
      if (Date.now() - cached.updatedAt <= 60_000) {
        setLoading(false);
        return;
      }
    } else if (!cached) {
      setLoading(true);
    }

    try {
      const items = await fetchWithCache<AppCardItem[]>(
        favCacheKey,
        async () => {
          const res = await apiClient.get<ApiEnvelope<AppCardItem[]>>('/favorites');
          return res.data?.success && Array.isArray(res.data.data) ? res.data.data : [];
        },
        { staleTime: 60_000, force },
      );
      setFavorites(items);
      setFavoriteIds(items.map((a) => a.id));
    } catch {
      // ignore if offline
    } finally {
      setLoading(false);
    }
  }, [favCacheKey, isAuthenticated]);

  useEffect(() => {
    void refreshFavorites();
  }, [refreshFavorites]);

  const isFavorite = (appId: string) => favoriteIds.includes(appId);

  const toggleFavorite = async (
    app: AppCardItem,
  ): Promise<{ ok: boolean; reason?: 'auth' | 'verify' | 'error' }> => {
    if (!isAuthenticated) {
      return { ok: false, reason: 'auth' };
    }
    if (!user?.emailVerified) {
      return { ok: false, reason: 'verify' };
    }

    const currentlyFav = isFavorite(app.id);
    setFavoriteIds((prev) => (currentlyFav ? prev.filter((id) => id !== app.id) : [...prev, app.id]));
    setFavorites((prev) => {
      const next = currentlyFav ? prev.filter((item) => item.id !== app.id) : [app, ...prev];
      if (favCacheKey) setQueryCache(favCacheKey, next, { staleTime: 60_000 });
      return next;
    });

    try {
      await apiClient.post(`/favorites/${app.id}`);
      if (favCacheKey) invalidateQuery(favCacheKey, true);
      return { ok: true };
    } catch {
      await refreshFavorites(true);
      return { ok: false, reason: 'error' };
    }
  };

  return (
    <FavoritesContext.Provider
      value={{ favoriteIds, favorites, loading, isFavorite, toggleFavorite, refreshFavorites: () => refreshFavorites(true) }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}

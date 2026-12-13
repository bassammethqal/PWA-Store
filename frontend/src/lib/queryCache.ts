import { useCallback, useEffect, useRef, useState } from 'react';

interface CacheRecord<T> {
  data: T;
  updatedAt: number;
  staleTime: number;
  persist?: boolean;
}

export interface FetchCacheOptions {
  staleTime?: number;
  persist?: boolean;
}

export interface UseCachedQueryOptions<T> {
  enabled?: boolean;
  staleTime?: number;
  persist?: boolean;
  keepPreviousData?: boolean;
  initialData?: T;
}

const SESSION_PREFIX = 'pwa_store_cache_v1:';
const cacheMap = new Map<string, CacheRecord<unknown>>();
const inflightMap = new Map<string, Promise<unknown>>();
const listeners = new Map<string, Set<() => void>>();

function notifyKey(key: string) {
  const subs = listeners.get(key);
  if (subs) {
    for (const cb of subs) cb();
  }
}

function readFromSession<T>(key: string): CacheRecord<T> | null {
  try {
    const raw = sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheRecord<T>;
    if (!parsed || typeof parsed.updatedAt !== 'number') return null;
    // Do not serve session entries older than 10 minutes as fresh
    if (Date.now() - parsed.updatedAt > 600_000) {
      sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToSession<T>(key: string, record: CacheRecord<T>) {
  try {
    sessionStorage.setItem(`${SESSION_PREFIX}${key}`, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedRecord<T>(key: string, persist = false): CacheRecord<T> | null {
  const mem = cacheMap.get(key) as CacheRecord<T> | undefined;
  if (mem) return mem;

  if (persist) {
    const stored = readFromSession<T>(key);
    if (stored) {
      cacheMap.set(key, stored);
      return stored;
    }
  }
  return null;
}

export function setQueryCache<T>(key: string, data: T, options?: FetchCacheOptions): void {
  const record: CacheRecord<T> = {
    data,
    updatedAt: Date.now(),
    staleTime: options?.staleTime ?? 45_000,
    persist: options?.persist,
  };
  cacheMap.set(key, record);
  if (options?.persist) {
    writeToSession(key, record);
  }
  notifyKey(key);
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: FetchCacheOptions & { force?: boolean },
): Promise<T> {
  const staleTime = options?.staleTime ?? 45_000;
  const cached = getCachedRecord<T>(key, options?.persist);

  if (!options?.force && cached && Date.now() - cached.updatedAt <= staleTime) {
    return cached.data;
  }

  const active = inflightMap.get(key) as Promise<T> | undefined;
  if (active) {
    return active;
  }

  const promise = fetcher()
    .then((data) => {
      setQueryCache(key, data, { staleTime, persist: options?.persist });
      return data;
    })
    .finally(() => {
      inflightMap.delete(key);
    });

  inflightMap.set(key, promise);
  return promise;
}

export function prefetchQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: FetchCacheOptions,
): void {
  const staleTime = options?.staleTime ?? 45_000;
  const cached = getCachedRecord<T>(key, options?.persist);
  if (cached && Date.now() - cached.updatedAt <= staleTime) {
    return;
  }
  void fetchWithCache(key, fetcher, options).catch(() => {});
}

export function invalidateQuery(keyOrPrefix: string, exact = false): void {
  for (const k of Array.from(cacheMap.keys())) {
    if (exact ? k === keyOrPrefix : k.startsWith(keyOrPrefix)) {
      cacheMap.delete(k);
      try {
        sessionStorage.removeItem(`${SESSION_PREFIX}${k}`);
      } catch {
        // ignore
      }
      notifyKey(k);
    }
  }
}

export function clearAuthScopedQueries(): void {
  invalidateQuery('favorites:');
  invalidateQuery('notifications:');
  invalidateQuery('developer:');
  invalidateQuery('admin:');
}

export function useCachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: UseCachedQueryOptions<T>,
) {
  const enabled = options?.enabled ?? true;
  const staleTime = options?.staleTime ?? 45_000;
  const persist = options?.persist ?? false;
  const keepPreviousData = options?.keepPreviousData ?? true;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const initialRecord = enabled ? getCachedRecord<T>(key, persist) : null;
  const [state, setState] = useState<{
    key: string;
    data: T | undefined;
    loading: boolean;
    isFetching: boolean;
    error: unknown;
  }>(() => ({
    key,
    data: initialRecord ? initialRecord.data : options?.initialData,
    loading: enabled && !initialRecord && options?.initialData === undefined,
    isFetching: false,
    error: null,
  }));

  const runFetch = useCallback(
    async (force = false) => {
      if (!enabled) return;
      const existing = getCachedRecord<T>(key, persist);
      const isFresh = !force && existing && Date.now() - existing.updatedAt <= staleTime;

      if (existing) {
        setState({
          key,
          data: existing.data,
          loading: false,
          isFetching: !isFresh,
          error: null,
        });
      } else {
        setState((prev) => ({
          key,
          data: keepPreviousData ? prev.data : undefined,
          loading: !(keepPreviousData && prev.data !== undefined),
          isFetching: true,
          error: null,
        }));
      }

      if (isFresh) {
        setState({
          key,
          data: existing!.data,
          loading: false,
          isFetching: false,
          error: null,
        });
        return;
      }

      try {
        const fresh = await fetchWithCache<T>(key, () => fetcherRef.current(), {
          staleTime,
          persist,
          force,
        });
        setState({
          key,
          data: fresh,
          loading: false,
          isFetching: false,
          error: null,
        });
      } catch (err) {
        setState((prev) => ({
          key,
          data: prev.data,
          loading: false,
          isFetching: false,
          error: err,
        }));
      }
    },
    [enabled, keepPreviousData, key, persist, staleTime],
  );

  useEffect(() => {
    void runFetch(false);
  }, [runFetch]);

  useEffect(() => {
    if (!enabled) return;
    let set = listeners.get(key);
    if (!set) {
      set = new Set();
      listeners.set(key, set);
    }
    const listener = () => {
      const rec = getCachedRecord<T>(key, persist);
      if (rec) {
        setState({ key, data: rec.data, loading: false, isFetching: false, error: null });
      } else {
        void runFetch(true);
      }
    };
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) {
        listeners.delete(key);
      }
    };
  }, [enabled, key, persist, runFetch]);

  const mutate = useCallback(
    (updater: T | ((prev: T | undefined) => T)) => {
      setState((prev) => {
        const nextData =
          typeof updater === 'function' ? (updater as (p: T | undefined) => T)(prev.data) : updater;
        setQueryCache(key, nextData, { staleTime, persist });
        return { key, data: nextData, loading: false, isFetching: false, error: null };
      });
    },
    [key, persist, staleTime],
  );

  const refetch = useCallback(() => runFetch(true), [runFetch]);

  return {
    data: state.data,
    loading: state.loading,
    isFetching: state.isFetching,
    error: state.error,
    refetch,
    mutate,
  };
}

import { Injectable, Logger } from '@nestjs/common';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

export interface CacheLoadOptions {
  ttlMs?: number;
  staleTtlMs?: number;
}

@Injectable()
export class MemoryCacheService {
  private readonly logger = new Logger(MemoryCacheService.name);
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries = 500;

  get<T>(key: string): { value: T; isFresh: boolean } | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    const now = Date.now();
    if (now > entry.staleUntil) {
      this.store.delete(key);
      return null;
    }

    return {
      value: entry.value as T,
      isFresh: now <= entry.expiresAt,
    };
  }

  set<T>(key: string, value: T, options?: CacheLoadOptions): void {
    const ttlMs = options?.ttlMs ?? 45_000;
    const staleTtlMs = options?.staleTtlMs ?? 300_000;
    const now = Date.now();

    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }

    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
      staleUntil: now + Math.max(ttlMs, staleTtlMs),
    });
  }

  async getOrLoad<T>(key: string, loader: () => Promise<T>, options?: CacheLoadOptions): Promise<T> {
    const cached = this.get<T>(key);
    if (cached?.isFresh) {
      return cached.value;
    }

    const loadOnce = (): Promise<T> => {
      const active = this.inflight.get(key) as Promise<T> | undefined;
      if (active) return active;

      const promise = loader()
        .then((result) => {
          this.set(key, result, options);
          return result;
        })
        .finally(() => {
          this.inflight.delete(key);
        });

      this.inflight.set(key, promise);
      return promise;
    };

    if (cached) {
      void loadOnce().catch((err) => {
        this.logger.warn(
          `Background cache refresh failed for "${key}": ${err instanceof Error ? err.message : String(err)}`,
        );
      });
      return cached.value;
    }

    return loadOnce();
  }

  invalidate(key: string): void {
    this.store.delete(key);
    this.inflight.delete(key);
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    for (const key of this.inflight.keys()) {
      if (key.startsWith(prefix)) {
        this.inflight.delete(key);
      }
    }
  }

  invalidateStorefront(): void {
    this.invalidatePrefix('storefront:');
    this.invalidatePrefix('categories:');
    this.invalidatePrefix('apps:');
    this.invalidatePrefix('admin:dashboard');
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}

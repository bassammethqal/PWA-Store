import { MemoryCacheService } from './memory-cache.service';

describe('MemoryCacheService', () => {
  it('returns cached value on hit and deduplicates concurrent loads', async () => {
    const cache = new MemoryCacheService();
    const loader = jest.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true };
    });

    const [a, b] = await Promise.all([
      cache.getOrLoad('storefront:homepage', loader, { ttlMs: 1000 }),
      cache.getOrLoad('storefront:homepage', loader, { ttlMs: 1000 }),
    ]);

    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(1);

    const c = await cache.getOrLoad('storefront:homepage', loader, { ttlMs: 1000 });
    expect(c).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('serves stale value while revalidating in background and supports prefix invalidation', async () => {
    const cache = new MemoryCacheService();
    let count = 0;
    const loader = jest.fn(async () => {
      count += 1;
      return { version: count };
    });

    const first = await cache.getOrLoad('apps:list:1', loader, { ttlMs: 1, staleTtlMs: 5000 });
    expect(first).toEqual({ version: 1 });

    await new Promise((r) => setTimeout(r, 10));
    const staleHit = await cache.getOrLoad('apps:list:1', loader, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(staleHit).toEqual({ version: 1 });

    await new Promise((r) => setTimeout(r, 20));
    const refreshed = await cache.getOrLoad('apps:list:1', loader, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(refreshed).toEqual({ version: 2 });

    cache.invalidateStorefront();
    expect(cache.get('apps:list:1')).toBeNull();
  });
});

import { tooManyRequests } from './errors.ts';

/**
 * In-memory limiter: at most `max` calls per key in each window.
 * Enough for a single server process; counters reset on restart.
 */
export function rateLimiter(max: number, windowMs: number): (key: string) => void {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (key) => {
    const now = Date.now();
    // Drop expired keys now and then so the map does not grow forever
    if (hits.size > 10_000) {
      for (const [k, h] of hits) if (h.resetAt <= now) hits.delete(k);
    }
    const hit = hits.get(key);
    if (!hit || hit.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    hit.count++;
    if (hit.count > max) throw tooManyRequests();
  };
}

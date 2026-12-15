import type { RequestHandler } from 'express';
import { HttpError } from '../lib/errors.ts';

/**
 * Allow at most `max` requests per minute from one IP to one path, to slow down
 * password guessing and invite code guessing. Counts are kept in memory (one server).
 */
export function rateLimit(max: number): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip} ${req.baseUrl}`; // baseUrl: the path passed to app.use
    let hit = hits.get(key);
    if (!hit || hit.resetAt <= now) {
      if (hits.size > 10_000) hits.clear(); // keep memory bounded
      hit = { count: 0, resetAt: now + 60_000 };
      hits.set(key, hit);
    }
    hit.count++;
    if (hit.count > max) {
      res.setHeader('Retry-After', Math.ceil((hit.resetAt - now) / 1000));
      throw new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again in a minute');
    }
    next();
  };
}

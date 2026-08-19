import type { NextFunction, Request, Response } from 'express';
import { AppError } from '@estore/utils';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Small in-memory limiter. Enough to blunt abuse of the write endpoints on a
 * single-instance deployment; swap for a shared store if the API is scaled out.
 */
export function rateLimit(options: { windowMs: number; max: number; key?: (req: Request) => string }) {
  const buckets = new Map<string, Bucket>();
  const { windowMs, max } = options;

  const sweep = () => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  };
  const timer = setInterval(sweep, windowMs);
  timer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = options.key?.(req) ?? req.user?.id ?? req.ip ?? 'anonymous';
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > max) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      next(
        new AppError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.', 429),
      );
      return;
    }
    next();
  };
}

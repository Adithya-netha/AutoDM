// apps/web/src/lib/rate-limit.ts
// Fixed-window per-user rate limiting for expensive server actions
// (Instagram Graph API fan-out, post resolution). Mirrors the fail-open
// policy of the auth limiter: when Redis is unavailable, requests pass.

import { getWebRedis, ensureConnected } from './redis';

export interface RateLimitResult {
  allowed: boolean;
  error?: string;
}

/**
 * Counts one action for `userId` in the given bucket and enforces a cap.
 * Returns an error message when the user is over the limit.
 */
export async function checkUserActionRateLimit(
  userId: string,
  bucket: string,
  maxPerWindow: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const redis = getWebRedis();
  if (!redis) {
    return { allowed: true }; // Fail open without Redis (same as auth limiter)
  }

  try {
    await ensureConnected(redis);

    // Pipeline INCR + EXPIRE(NX) atomically-ish: the NX flag guarantees a key
    // always gets its window TTL. Incrementing without a guaranteed expiry
    // would permanently lock users out if the TTL write ever failed.
    const key = `rl:action:${bucket}:${userId}`;
    const results = await redis
      .multi()
      .incr(key)
      .expire(key, windowSeconds, 'NX')
      .exec();
    const count = (results?.[0]?.[1] as number) || 1;

    if (count > maxPerWindow) {
      const windowMinutes = Math.max(1, Math.ceil(windowSeconds / 60));
      return {
        allowed: false,
        error: `Too many requests. Please try again in ${windowMinutes} minute${windowMinutes === 1 ? '' : 's'}.`,
      };
    }

    return { allowed: true };
  } catch (err) {
    console.error(`[Rate Limiter] Transient Redis error for bucket "${bucket}":`, err);
    return { allowed: true }; // Fail open on Redis error
  }
}

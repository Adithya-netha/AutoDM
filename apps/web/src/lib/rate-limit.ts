// apps/web/src/lib/rate-limit.ts
// Fixed-window per-user rate limiting for expensive server actions
// (Instagram Graph API fan-out, post resolution). Mirrors the fail-open
// policy of the auth limiter: when Redis is unavailable, requests pass.

import { getWebRedis, ensureConnected } from './redis';

export interface RateLimitResult {
  allowed: boolean;
  error?: string;
}

// Opt-2: atomic INCR + guaranteed TTL in one Lua step (see actions/auth.ts).
// Also heals pre-existing TTL-less keys instead of locking users out forever.
const ACTION_LIMIT_LUA = `
local c = redis.call('INCR', KEYS[1])
if c == 1 or redis.call('TTL', KEYS[1]) == -1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return c
`;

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

    // Atomic Lua INCR + EXPIRE: the key always gets its window TTL, and
    // orphaned TTL-less keys from the old pipeline are healed on touch.
    const key = `rl:action:${bucket}:${userId}`;
    const count = (await redis.eval(ACTION_LIMIT_LUA, 1, key, String(windowSeconds))) as number;
    const attempts = count || 1;

    if (attempts > maxPerWindow) {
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

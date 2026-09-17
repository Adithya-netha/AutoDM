// apps/web/src/lib/redis.ts
// Single module-level Redis connection shared by all server-side helpers
// (auth rate limiting, IG media cache, campaign cache invalidation).
// Returns null when REDIS_URL is not configured so callers can fail open.

import IORedis from 'ioredis';

let webRedisClient: IORedis | null = null;

export function getWebRedis(): IORedis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!webRedisClient) {
    webRedisClient = new IORedis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
  }
  return webRedisClient;
}

export async function ensureConnected(redis: IORedis): Promise<void> {
  // Opt-4: also recover from 'end' (dropped connection) — previously only
  // 'wait' (never connected) was handled, stranding the client till restart.
  if (redis.status === 'wait' || redis.status === 'end') {
    await redis.connect().catch(() => {});
  }
}

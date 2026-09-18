// apps/web/src/lib/redis.ts
// Single module-level Redis connection shared by all server-side helpers
// (auth rate limiting, IG media cache, campaign cache invalidation).
// Returns null when REDIS_URL is not configured so callers can fail open.

import IORedis from 'ioredis';

let webRedisClient: IORedis | null = null;
// Serializes concurrent first-connects (e.g. the dashboard's 5-way
// Promise.all fan-out) so only one CONNECT handshake runs at a time.
let connectPromise: Promise<void> | null = null;

export function getWebRedis(): IORedis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!webRedisClient) {
    webRedisClient = new IORedis(url, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      // Fail fast instead of queueing unboundedly while disconnected —
      // every caller already fails open without Redis.
      enableOfflineQueue: false,
      connectTimeout: 5000,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });
    // Swallow async 'error' emissions (no unhandled exceptions); callers
    // observe failures via command rejections and fail open.
    webRedisClient.on('error', () => {});
  }
  return webRedisClient;
}

export async function ensureConnected(redis: IORedis): Promise<void> {
  // Opt-4: also recover from 'end' (dropped connection) — previously only
  // 'wait' (never connected) was handled, stranding the client till restart.
  if (redis.status === 'wait' || redis.status === 'end') {
    if (!connectPromise) {
      connectPromise = redis
        .connect()
        .catch(() => {})
        .finally(() => {
          connectPromise = null;
        });
    }
    await connectPromise;
  }
}

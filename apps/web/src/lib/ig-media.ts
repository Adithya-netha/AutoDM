// apps/web/src/lib/ig-media.ts
// Centralized Instagram media access for the web app.
//
// Security invariants:
//   - Access tokens are loaded ONLY via the service-role client from the
//     isolated instagram_tokens table (fallback to legacy column during
//     migration). Tokens never leave server scope.
//   - Only non-secret account metadata + public media objects may be cached
//     in Redis. NEVER cache access tokens.
//
// Performance:
//   - Cache-aside (120s TTL) on the first page per IG account to avoid
//     hammering the Meta Graph API when many creators open the dashboard.

import { createServiceClient } from '@AutoDM/db';
import { createInstagramClient, type MediaItem } from '@AutoDM/shared';
import IORedis from 'ioredis';

const MEDIA_CACHE_TTL_SECONDS = 120;

interface CachedMediaPage {
  media: MediaItem[];
  nextCursor?: string;
}

// Module-level singleton Redis connection for web-server-side helpers.
let webRedisClient: IORedis | null = null;

export function getWebRedis(): IORedis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!webRedisClient) {
    webRedisClient = new IORedis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
  }
  return webRedisClient;
}

async function ensureConnected(redis: IORedis): Promise<void> {
  if (redis.status === 'wait') {
    await redis.connect().catch(() => {});
  }
}

export interface IgAccountContext {
  accountId: string;
  igBusinessAccountId: string;
  accessToken: string;
}

/**
 * Loads the user's most recently connected Instagram account plus its access
 * token (server-side only). Returns null when no connected account exists.
 */
export async function getIgAccountContext(userId: string): Promise<IgAccountContext | null> {
  const serviceClient = createServiceClient();

  const { data: account } = await (serviceClient as any)
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!account || account.connection_status !== 'connected') {
    return null;
  }

  // Prefer the isolated tokens table; fall back to the legacy column during cutover
  let accessToken: string | null | undefined;
  const { data: tokenRow } = await (serviceClient as any)
    .from('instagram_tokens')
    .select('access_token')
    .eq('account_id', account.id)
    .maybeSingle();

  accessToken = tokenRow?.access_token;

  if (!accessToken) {
    const { data: directRow } = await (serviceClient as any)
      .from('instagram_accounts')
      .select('access_token')
      .eq('id', account.id)
      .maybeSingle();
    accessToken = directRow?.access_token ?? null;
  }

  if (!accessToken) {
    return null;
  }

  return {
    accountId: account.id,
    igBusinessAccountId: account.ig_business_account_id,
    accessToken,
  };
}

function getInstagramClient() {
  return createInstagramClient({
    META_APP_ID: process.env.META_APP_ID!,
    META_APP_SECRET: process.env.META_APP_SECRET!,
    INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0',
  });
}

/**
 * Fetches a page of the user's recent Instagram media with cache-aside on the
 * first page. Cursor-based pagination is never cached (always live) so new
 * content appears immediately while paging deeper.
 */
export async function fetchRecentMedia(
  userId: string,
  limit: number = 24,
  after?: string
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  const context = await getIgAccountContext(userId);
  if (!context) {
    return { error: 'No connected Instagram account found. Please connect your account first.' };
  }

  const redis = getWebRedis();
  const cacheKey = `cache:ig_media:${context.igBusinessAccountId}`;

  // First-page reads are cache-eligible
  if (redis && !after) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as CachedMediaPage;
        return { media: parsed.media, nextCursor: parsed.nextCursor };
      }
    } catch {
      // Ignore cache errors — fall through to live fetch
    }
  }

  try {
    const igClient = getInstagramClient();
    const page = await igClient.listRecentMediaPage(context.accessToken, context.igBusinessAccountId, {
      limit,
      after,
    });

    if (redis && !after && page.data.length > 0) {
      const payload: CachedMediaPage = { media: page.data, nextCursor: page.paging?.cursors?.after };
      await redis.set(cacheKey, JSON.stringify(payload), 'EX', MEDIA_CACHE_TTL_SECONDS).catch(() => {});
    }

    return { media: page.data, nextCursor: page.paging?.cursors?.after };
  } catch (err) {
    console.error('Failed to fetch Instagram media:', err);
    return { error: err instanceof Error ? err.message : 'Failed to fetch recent Instagram posts.' };
  }
}

/** Invalidates cached media pages for an IG business account (e.g. after reconnect). */
export async function invalidateMediaCache(igBusinessAccountId: string): Promise<void> {
  const redis = getWebRedis();
  if (!redis) return;
  try {
    await ensureConnected(redis);
    await redis.del(`cache:ig_media:${igBusinessAccountId}`);
  } catch {
    // Non-blocking cleanup
  }
}

/**
 * Collects up to `maxItems` recent media by following Graph API pagination
 * cursors. The first page may come from cache; deeper pages are always live.
 * Used for post-resolution flows that must scan beyond the initial page.
 */
export async function fetchRecentMediaDeep(
  userId: string,
  maxItems: number
): Promise<{ media?: MediaItem[]; error?: string }> {
  const collected: MediaItem[] = [];

  const first = await fetchRecentMedia(userId, Math.min(maxItems, 24));
  if (first.error || !first.media) {
    return { error: first.error };
  }
  collected.push(...first.media);

  let cursor = first.nextCursor;
  while (cursor && collected.length < maxItems) {
    const pageSize = Math.min(maxItems - collected.length, 50);
    const page = await fetchRecentMedia(userId, pageSize, cursor);
    if (page.error || !page.media || page.media.length === 0) break;
    collected.push(...page.media);
    cursor = page.nextCursor;
  }

  return { media: collected };
}

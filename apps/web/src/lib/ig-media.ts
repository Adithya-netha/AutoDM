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

import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServiceClient } from '@AutoDM/db';
import { createLogger, createInstagramClient, type MediaItem } from '@AutoDM/shared';
import { getWebRedis, ensureConnected } from './redis';

const log = createLogger('Web.IGMedia');

export interface InstagramProfileData {
  username?: string;
  name?: string;
  profilePictureUrl?: string;
}

/**
 * Loads the user's connected Instagram profile details (username, name, avatar).
 * Deduplicated with React cache() per request and backed by Redis cache (10 min TTL).
 */
export const getInstagramProfile = cache(async (userId: string, targetAccountId?: string): Promise<InstagramProfileData | null> => {
  const context = await getIgAccountContext(userId, targetAccountId);
  if (!context || !context.accessToken) {
    return null;
  }

  const redis = getWebRedis();
  const cacheKey = `cache:ig_profile:${context.igBusinessAccountId}`;

  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as InstagramProfileData;
      }
    } catch {
      // Redis offline or error, proceed to live fetch
    }
  }

  try {
    const apiVersion = process.env.INSTAGRAM_API_VERSION || 'v26.0';
    const res = await fetch(`https://graph.instagram.com/${apiVersion}/me?fields=id,username,name,profile_picture_url`, {
      headers: {
        Authorization: `Bearer ${context.accessToken}`,
      },
    });

    if (!res.ok) {
      log.warn('Failed to fetch Instagram profile from Meta', { status: res.status });
      return null;
    }

    const data = await res.json();
    const profile: InstagramProfileData = {
      username: data.username,
      name: data.name,
      profilePictureUrl: data.profile_picture_url,
    };

    if (redis && profile.username) {
      try {
        await redis.set(cacheKey, JSON.stringify(profile), 'EX', 600);
      } catch {
        // ignore
      }
    }

    if (profile.username && context.accountId) {
      // Auto-backfill username in instagram_accounts if missing or changed
      try {
        const serviceClient = createServiceClient();
        await serviceClient
          .from('instagram_accounts')
          .update({ username: profile.username })
          .eq('id', context.accountId);
      } catch (backfillErr) {
        log.warn('Failed to auto-backfill username in instagram_accounts', { err: backfillErr });
      }
    }

    return profile;
  } catch (err) {
    log.error('Exception fetching Instagram profile', { err, userId });
    return null;
  }
});

/** Cache-Aside TTL for the first page of Instagram media (seconds). */
const MEDIA_CACHE_TTL_SECONDS = (() => {
  const parsed = parseInt(process.env.MEDIA_CACHE_TTL_SECONDS || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 120;
})();

interface CachedMediaPage {
  media: MediaItem[];
  nextCursor?: string;
}

export interface IgAccountContext {
  accountId: string;
  igBusinessAccountId: string;
  accessToken: string;
}

/**
 * Loads the user's connected Instagram account plus its access token (server-side only).
 * Resolves targetAccountId if provided, else reads the active_ig_account_id cookie,
 * and falls back to the most recently connected account.
 */
export async function getIgAccountContext(userId: string, targetAccountId?: string): Promise<IgAccountContext | null> {
  const serviceClient = createServiceClient();

  let resolvedAccountId = targetAccountId;
  if (!resolvedAccountId) {
    try {
      const cookieStore = await cookies();
      resolvedAccountId = cookieStore.get('active_ig_account_id')?.value;
    } catch {
      // Out of request cookie context (e.g. background job), continue to fallback
    }
  }

  let query = serviceClient
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status, instagram_tokens(access_token)')
    .eq('user_id', userId)
    .eq('connection_status', 'connected');

  if (resolvedAccountId) {
    query = query.eq('id', resolvedAccountId);
  } else {
    query = query.order('connected_at', { ascending: false }).limit(1);
  }

  let { data: account } = await query.maybeSingle();

  // If a specified active account wasn't found or disconnected, fall back to any active connected
  if (!account && resolvedAccountId) {
    const fallbackRes = await serviceClient
      .from('instagram_accounts')
      .select('id, ig_business_account_id, connection_status, instagram_tokens(access_token)')
      .eq('user_id', userId)
      .eq('connection_status', 'connected')
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    account = fallbackRes.data;
  }

  if (!account || account.connection_status !== 'connected') {
    return null;
  }

  // Extract access token from joined relation, falling back to direct query if needed
  const tokens = Array.isArray(account.instagram_tokens)
    ? account.instagram_tokens[0]
    : account.instagram_tokens;
  let accessToken = tokens?.access_token;

  if (!accessToken) {
    const { data: tokenRow } = await serviceClient
      .from('instagram_tokens')
      .select('access_token')
      .eq('account_id', account.id)
      .maybeSingle();
    accessToken = tokenRow?.access_token;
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
    GRAPH_API_TIMEOUT_MS: process.env.GRAPH_API_TIMEOUT_MS,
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
  after?: string,
  accountId?: string
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  const context = await getIgAccountContext(userId, accountId);
  if (!context) {
    return { error: 'No connected Instagram account found. Please connect your account first.' };
  }

  const redis = getWebRedis();
  const cacheKey = `cache:ig_media:${context.igBusinessAccountId}:${limit}`;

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
    log.error('Failed to fetch Instagram media from Graph API', { err });
    return { error: err instanceof Error ? err.message : 'Failed to fetch recent Instagram posts.' };
  }
}

/**
 * Collects up to `maxItems` recent media by following Graph API pagination
 * cursors. The first page may come from cache; deeper pages are always live.
 * Used for post-resolution flows that must scan beyond the initial page.
 */
export async function fetchRecentMediaDeep(
  userId: string,
  maxItems: number,
  accountId?: string
): Promise<{ media?: MediaItem[]; error?: string }> {
  const collected: MediaItem[] = [];

  const first = await fetchRecentMedia(userId, Math.min(maxItems, 24), undefined, accountId);
  if (first.error || !first.media) {
    return { error: first.error };
  }
  collected.push(...first.media);

  let cursor = first.nextCursor;
  while (cursor && collected.length < maxItems) {
    const pageSize = Math.min(maxItems - collected.length, 50);
    const page = await fetchRecentMedia(userId, pageSize, cursor, accountId);
    if (page.error || !page.media || page.media.length === 0) break;
    collected.push(...page.media);
    cursor = page.nextCursor;
  }

  return { media: collected };
}

/**
 * Loads currently active 24-hour Stories from Instagram for the connected account.
 * Stories are cached in Redis with a short 60s TTL to prevent staleness.
 */
export async function fetchActiveStories(
  userId: string,
  accountId?: string
): Promise<{ stories?: MediaItem[]; error?: string }> {
  const context = await getIgAccountContext(userId, accountId);
  if (!context || !context.accessToken) {
    return { error: 'Instagram account not connected or access token expired.' };
  }

  const redis = getWebRedis();
  const cacheKey = `cache:ig_stories:${context.igBusinessAccountId}`;

  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get(cacheKey);
      if (cached) {
        return { stories: JSON.parse(cached) as MediaItem[] };
      }
    } catch {
      // ignore
    }
  }

  try {
    const igClient = getInstagramClient();
    const stories = await igClient.getActiveStories(context.accessToken, context.igBusinessAccountId);

    if (redis && stories.length > 0) {
      await redis.set(cacheKey, JSON.stringify(stories), 'EX', 60).catch(() => {});
    }

    return { stories };
  } catch (err) {
    log.error('Failed to fetch active Instagram stories from Graph API', { err });
    return { error: err instanceof Error ? err.message : 'Failed to fetch active Instagram stories.' };
  }
}


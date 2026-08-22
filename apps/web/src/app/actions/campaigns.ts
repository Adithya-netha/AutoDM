'use server';

import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, type CreateCampaignInput, type MediaItem } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getWebRedis, fetchRecentMedia, fetchRecentMediaDeep } from '../../lib/ig-media';
import IORedis from 'ioredis';

async function ensureConnected(redis: IORedis): Promise<void> {
  if (redis.status === 'wait') {
    await redis.connect().catch(() => {});
  }
}

async function invalidateCampaignCache(campaignId: string, mediaId?: string) {
  try {
    const redis = getWebRedis();
    if (!redis) return;
    await ensureConnected(redis);
    const keys = [`cache:campaign_by_id:${campaignId}`];
    if (mediaId) {
      keys.push(`cache:campaigns:${mediaId}`);
    }
    await redis.del(...keys);
  } catch (err) {
    console.error('Failed to invalidate campaign Redis cache:', err);
  }
}


/**
 * Loads recent media from Instagram for the authenticated user's connected account.
 * Tokens are resolved server-side only (isolated tokens table); first page is Redis-cached.
 */
export async function getRecentMedia(
  limit: number = 24
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  const res = await fetchRecentMedia(user.id, limit);
  if (res.error) {
    return { error: res.error };
  }
  return { media: res.media, nextCursor: res.nextCursor };
}

/**
 * Cursor-paginated variant used by the campaign builder "Load More" control.
 * Each call fetches only the next slice of media instead of re-querying
 * growing limits against the Meta Graph API.
 */
export async function getRecentMediaPage(
  limit: number = 24,
  cursor?: string
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  return fetchRecentMedia(user.id, limit, cursor || undefined);
}

/**
 * Resolves an Instagram Post or Reel by URL, permalink, or shortcode.
 * Matches it against the user's recent media to retrieve the true Meta Media ID & thumbnail.
 * Checks the Redis-cached media page first, then falls back to a live Graph API fetch.
 */
export async function resolveInstagramPost(urlOrInput: string): Promise<{ media?: MediaItem; error?: string }> {
  const input = urlOrInput.trim();
  if (!input) {
    return { error: 'Please enter an Instagram post URL or shortcode.' };
  }

  // Extract shortcode if URL was provided (e.g. instagram.com/p/ABC123xyz or instagram.com/reel/ABC123xyz)
  const shortcodeMatch = input.match(/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  const targetShortcode = shortcodeMatch ? shortcodeMatch[1] : input;

  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Cache lookup for previously resolved posts (positive 300s / negative 30s)
  const redis = getWebRedis();
  const cacheKey = `cache:ig_post:${targetShortcode}`;
  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Negative cache entry — recently searched and not found
        if (parsed === null) {
          return {
            error:
              'Could not find this post in your recent posts/reels. Make sure it was published on your connected Instagram account.',
          };
        }
        return { media: parsed };
      }
    } catch {
      // Continue to resolve from API
    }
  }

  // Pull a deep window of recent media (cache-first, then live)
  const mediaResult = await fetchRecentMediaDeep(user.id, 100);

  if (mediaResult.error || !mediaResult.media) {
    return { error: mediaResult.error || 'Failed to load Instagram media.' };
  }

  const match = findMediaMatch(mediaResult.media, input, targetShortcode);

  if (match) {
    if (redis) {
      await redis.set(cacheKey, JSON.stringify(match), 'EX', 300).catch(() => {});
    }
    return { media: match };
  }

  // Negative-cache briefly so rapid retries don't hammer the Graph API
  if (redis) {
    await redis.set(cacheKey, JSON.stringify(null), 'EX', 30).catch(() => {});
  }

  return {
    error: 'Could not find this post in your recent posts/reels. Make sure it was published on your connected Instagram account.',
  };
}

function findMediaMatch(mediaList: MediaItem[], rawInput: string, targetShortcode: string): MediaItem | undefined {
  return mediaList.find((item) => {
    if (item.id === rawInput) return true;
    if (!item.permalink) return false;
    if (targetShortcode && item.permalink.includes(targetShortcode)) return true;
    if (rawInput.includes(item.permalink) || item.permalink.includes(rawInput)) return true;
    return false;
  });
}


/**
 * Creates a new AutoDM campaign.
 * Validates plan limits (e.g. Free tier 1 active campaign max) and inputs.
 */
export async function createCampaign(input: CreateCampaignInput): Promise<{ success?: boolean; error?: string; campaignId?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  // 1. Input validation
  const triggerKeyword = input.trigger_keyword?.trim();
  const replyMessage = input.reply_message?.trim();
  const replyLink = input.reply_link?.trim() || null;
  const triggerPostId = input.trigger_post_id?.trim();

  if (!triggerPostId) {
    return { error: 'Please select a post or reel for this campaign.' };
  }

  if (!triggerKeyword || triggerKeyword.length < 2 || triggerKeyword.length > 64) {
    return { error: 'Trigger keyword must be between 2 and 64 characters.' };
  }

  if (!replyMessage || replyMessage.length === 0 || replyMessage.length > 1000) {
    return { error: 'Reply message is required (max 1,000 characters).' };
  }

  if (replyLink) {
    try {
      const parsed = new URL(replyLink);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { error: 'Reply link must use http or https protocol.' };
      }
    } catch {
      return { error: 'Reply link must be a valid URL (e.g., https://example.com).' };
    }
  }


  // 2. Fetch user's subscription & active campaigns count for plan cap enforcement
  const [subRes, campaignsCountRes, igAccountRes] = await Promise.all([
    (supabase as any).from('subscriptions').select('plan, status').eq('user_id', user.id).maybeSingle(),
    (supabase as any).from('campaigns').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    (supabase as any).from('instagram_accounts').select('id, connection_status').eq('user_id', user.id).order('connected_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  if (!igAccountRes.data || igAccountRes.data.connection_status !== 'connected') {
    return { error: 'Please connect an Instagram Professional account before creating campaigns.' };
  }

  const effectivePlan = getEffectivePlan(subRes.data);
  const currentCount = campaignsCountRes.count || 0;

  if (currentCount >= effectivePlan.maxCampaigns) {
    return {
      error: `You have reached the ${effectivePlan.name} plan limit of ${effectivePlan.maxCampaigns} campaign${effectivePlan.maxCampaigns === 1 ? '' : 's'}. Upgrade to Pro for unlimited campaigns!`,
    };
  }

  // 3. Atomically insert the campaign via RPC (prevents race condition / TOCTOU bypass)
  const { data: campaignId, error: rpcError } = await (supabase as any).rpc('create_campaign_atomic', {
    p_user_id: user.id,
    p_ig_account_id: igAccountRes.data.id,
    p_trigger_post_id: triggerPostId,
    p_trigger_post_permalink: input.trigger_post_permalink || null,
    p_trigger_post_thumbnail_url: input.trigger_post_thumbnail_url || null,
    p_trigger_keyword: triggerKeyword,
    p_reply_message: replyMessage,
    p_reply_link: replyLink,
  });

  if (rpcError) {
    if (rpcError.message?.includes('PLAN_LIMIT_REACHED')) {
      return {
        error: `You have reached the Free plan limit of 1 campaign. Upgrade to Pro for unlimited campaigns!`,
      };
    }
    console.error('Failed to create campaign:', rpcError);
    return { error: 'Failed to create campaign in database. Please try again.' };
  }

  await invalidateCampaignCache(campaignId, triggerPostId);
  revalidatePath('/dashboard');
  return { success: true, campaignId };

}

/**
 * Toggles a campaign status between 'active' and 'paused'.
 */
export async function toggleCampaignStatus(campaignId: string, currentStatus: string): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const nextStatus = currentStatus === 'active' ? 'paused' : 'active';

  const { data: updated, error } = await (supabase as any)
    .from('campaigns')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', campaignId)
    .eq('user_id', user.id)
    .select('trigger_post_id')
    .maybeSingle();

  if (error) {
    console.error('Failed to toggle campaign status:', error);
    return { error: 'Failed to update campaign status.' };
  }

  await invalidateCampaignCache(campaignId, updated?.trigger_post_id);
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Deletes a campaign.
 */
export async function deleteCampaign(campaignId: string): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const { data: deleted, error } = await (supabase as any)
    .from('campaigns')
    .delete()
    .eq('id', campaignId)
    .eq('user_id', user.id)
    .select('trigger_post_id')
    .maybeSingle();

  if (error) {
    console.error('Failed to delete campaign:', error);
    return { error: 'Failed to delete campaign.' };
  }

  await invalidateCampaignCache(campaignId, deleted?.trigger_post_id);
  revalidatePath('/dashboard');
  return { success: true };
}


'use server';

import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, PROMPT_LIMITS, type CreateCampaignInput, type MediaItem } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { fetchRecentMedia, fetchRecentMediaDeep, fetchActiveStories } from '@/lib/ig-media';
import { getWebRedis, ensureConnected } from '@/lib/redis';
import { checkUserActionRateLimit } from '@/lib/rate-limit';
import { sanitizeUserFacingError } from '@/lib/error-utils';

// Instagram media ids are alphanumeric with dashes/underscores; validating
// keeps them safe for use inside Redis cache keys and Graph API paths.
const IG_MEDIA_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

async function invalidateCampaignCache(campaignId: string, mediaId?: string, igBusinessAccountId?: string) {
  try {
    const redis = getWebRedis();
    if (!redis) return;
    await ensureConnected(redis);
    const keys = [`cache:campaign_by_id:${campaignId}`];
    if (mediaId) {
      keys.push(`cache:campaigns:${mediaId}`);
    }
    if (igBusinessAccountId) {
      keys.push(`cache:campaigns:story:${igBusinessAccountId}`);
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
  limit: number = 24,
  accountId?: string
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const rateLimit = await checkUserActionRateLimit(user.id, 'ig_media', 30, 60);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    const res = await fetchRecentMedia(user.id, limit, undefined, accountId);
    if (res.error) {
      return { error: sanitizeUserFacingError(res.error, 'Failed to load posts from Instagram.') };
    }
    return { media: res.media, nextCursor: res.nextCursor };
  } catch (err: unknown) {
    console.error('getRecentMedia exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to load posts from Instagram.') };
  }
}

/**
 * Cursor-paginated variant used by the campaign builder "Load More" control.
 * Each call fetches only the next slice of media instead of re-querying
 * growing limits against the Meta Graph API.
 */
export async function getRecentMediaPage(
  limit: number = 24,
  cursor?: string,
  accountId?: string
): Promise<{ media?: MediaItem[]; nextCursor?: string; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const rateLimit = await checkUserActionRateLimit(user.id, 'ig_media', 30, 60);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    const res = await fetchRecentMedia(user.id, limit, cursor || undefined, accountId);
    if (res.error) {
      return { error: sanitizeUserFacingError(res.error, 'Failed to load posts from Instagram.') };
    }
    return res;
  } catch (err: unknown) {
    console.error('getRecentMediaPage exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to load posts from Instagram.') };
  }
}

/**
 * Loads currently active 24-hour Stories from Instagram for the authenticated user's connected account.
 */
export async function getActiveStories(accountId?: string): Promise<{ stories?: MediaItem[]; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const rateLimit = await checkUserActionRateLimit(user.id, 'ig_media', 30, 60);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    const res = await fetchActiveStories(user.id, accountId);
    if (res.error) {
      return { error: sanitizeUserFacingError(res.error, 'Failed to load active stories from Instagram.') };
    }
    return { stories: res.stories || [] };
  } catch (err: unknown) {
    console.error('getActiveStories exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to load active stories from Instagram.') };
  }
}

/**
 * Resolves an Instagram Post or Reel by URL, permalink, or shortcode.
 * Matches it against the user's recent media to retrieve the true Meta Media ID & thumbnail.
 * Checks the Redis-cached media page first, then falls back to a live Graph API fetch.
 */
export async function resolveInstagramPost(urlOrInput: string): Promise<{ media?: MediaItem; error?: string }> {
  try {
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

    // Deep resolution fans out to several Graph API pages — throttle hardest
    const rateLimit = await checkUserActionRateLimit(user.id, 'ig_resolve', 10, 60);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    // Cache lookup for previously resolved posts (positive 300s / negative 30s).
    // M1: key is scoped per user — media belongs to one creator's account.
    const redis = getWebRedis();
    const cacheKey = `cache:ig_post:${user.id}:${targetShortcode}`;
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
      return { error: sanitizeUserFacingError(mediaResult.error, 'Failed to load Instagram media.') };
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
  } catch (err: unknown) {
    console.error('resolveInstagramPost exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to resolve Instagram post.') };
  }
}

/** Extracts the post/reel shortcode from an Instagram permalink
 *  (e.g. "https://instagram.com/p/ABC123/" -> "ABC123"). */
const PERMALINK_SHORTCODE_PATTERN = /(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/;

function findMediaMatch(mediaList: MediaItem[], rawInput: string, targetShortcode: string): MediaItem | undefined {
  // Exact media-id match is authoritative (user pasted a raw media id)
  const byId = mediaList.find((item) => item.id === rawInput);
  if (byId) return byId;

  if (!targetShortcode) return undefined;

  // Compare extracted shortcodes exactly — never blind-substring against
  // arbitrary user input, which would match unrelated permalinks.
  return mediaList.find((item) => {
    if (!item.permalink) return false;
    const itemShortcode = item.permalink.match(PERMALINK_SHORTCODE_PATTERN)?.[1];
    return itemShortcode === targetShortcode;
  });
}


/**
 * Creates a new Drop Autopilot campaign.
 * Validates plan limits (e.g. Free tier 1 active campaign max) and inputs.
 */
export async function createCampaign(input: CreateCampaignInput): Promise<{ success?: boolean; error?: string; campaignId?: string }> {
  try {
    const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  // 1. Input validation
  const name = input.name?.trim();
  if (!name || name.length < 2 || name.length > 80) {
    return { error: 'Campaign name is required (between 2 and 80 characters).' };
  }

  const matchAllComments = Boolean(input.match_all_comments);
  const triggerKeyword = input.trigger_keyword?.trim();
  const replyMessage = input.reply_message?.trim();
  const replyLink = input.reply_link?.trim() || null;
  const rawTriggerType = input.trigger_type || (input.trigger_post_id === 'ALL_STORIES' ? 'all_stories' : 'post');
  const triggerType: 'post' | 'story' | 'all_stories' | 'story_mention' =
    rawTriggerType === 'story' || rawTriggerType === 'all_stories' || rawTriggerType === 'story_mention'
      ? rawTriggerType
      : 'post';

  let triggerPostId = input.trigger_post_id?.trim();
  if (triggerType === 'all_stories') {
    triggerPostId = 'ALL_STORIES';
  } else if (triggerType === 'story_mention') {
    triggerPostId = 'STORY_MENTION';
  }

  if (!triggerPostId) {
    return { error: 'Please select a post, reel, or story for this campaign.' };
  }

  if (!IG_MEDIA_ID_PATTERN.test(triggerPostId)) {
    return { error: 'Invalid post or story selection. Please select again from your feed.' };
  }

  if (!matchAllComments) {
    if (!triggerKeyword || triggerKeyword.length < 1 || triggerKeyword.length > 64) {
      return { error: 'Trigger keyword must be between 1 and 64 characters.' };
    }
  }

  if (!replyMessage || replyMessage.length === 0 || replyMessage.length > 1000) {
    return { error: 'Reply message is required (max 1,000 characters).' };
  }

  if (replyLink) {
    try {
      const parsed = new URL(replyLink);
      // M5: https-only — DMs go out under the creator's identity, so plain
      // http links (MITM/phishing risk, Meta ban risk) are rejected server-side.
      if (parsed.protocol !== 'https:') {
        return { error: 'Reply link must use https (e.g., https://example.com).' };
      }
    } catch {
      return { error: 'Reply link must be a valid URL (e.g., https://example.com).' };
    }
  }

  const resolvedKeyword = matchAllComments ? (triggerKeyword || 'ALL') : triggerKeyword!;

  // 2. Resolve Instagram account context (target account or active cookie)
  const activeAccountId = input.ig_account_id || cookieStore.get('active_ig_account_id')?.value;
  let igAccountQuery = supabase
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status')
    .eq('user_id', user.id)
    .eq('connection_status', 'connected');

  if (activeAccountId) {
    igAccountQuery = igAccountQuery.eq('id', activeAccountId);
  } else {
    igAccountQuery = igAccountQuery.order('connected_at', { ascending: false }).limit(1);
  }

  let { data: igAccount } = await igAccountQuery.maybeSingle();
  if (!igAccount && activeAccountId) {
    const fallbackRes = await supabase
      .from('instagram_accounts')
      .select('id, ig_business_account_id, connection_status')
      .eq('user_id', user.id)
      .eq('connection_status', 'connected')
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    igAccount = fallbackRes.data;
  }

  if (!igAccount || igAccount.connection_status !== 'connected') {
    return { error: 'Please connect an Instagram Professional account before creating campaigns.' };
  }

  // 1b. Check for duplicate automations on this specific Instagram account
  if (triggerType === 'all_stories') {
    if (matchAllComments) {
      const { data: existingCatchall } = await supabase
        .from('campaigns')
        .select('name')
        .eq('user_id', user.id)
        .eq('ig_account_id', igAccount.id)
        .eq('trigger_post_id', 'ALL_STORIES')
        .eq('match_all_comments', true)
        .maybeSingle();

      if (existingCatchall) {
        return {
          error: `You already have an active catch-all Story automation ("${existingCatchall.name}") on this account. Please pause or edit it first.`,
        };
      }
    } else {
      const { data: existingKeyword } = await supabase
        .from('campaigns')
        .select('name')
        .eq('user_id', user.id)
        .eq('ig_account_id', igAccount.id)
        .eq('trigger_post_id', 'ALL_STORIES')
        .ilike('trigger_keyword', resolvedKeyword)
        .maybeSingle();

      if (existingKeyword) {
        return {
          error: `You already have a Story automation ("${existingKeyword.name}") triggered by "${resolvedKeyword}" on this account. Each Story keyword must be unique.`,
        };
      }
    }
  } else if (triggerType === 'story_mention') {
    const { data: existingMention } = await supabase
      .from('campaigns')
      .select('name')
      .eq('user_id', user.id)
      .eq('ig_account_id', igAccount.id)
      .eq('trigger_type', 'story_mention')
      .maybeSingle();

    if (existingMention) {
      return {
        error: `You already have a Story Mention automation ("${existingMention.name}") on this account.`,
      };
    }
  } else {
    // Specific post or single story
    const { data: existingPostCampaign } = await supabase
      .from('campaigns')
      .select('name')
      .eq('user_id', user.id)
      .eq('ig_account_id', igAccount.id)
      .eq('trigger_post_id', triggerPostId)
      .maybeSingle();

    if (existingPostCampaign) {
      return {
        error: `This ${triggerType === 'story' ? 'story' : 'post'} already has an automation ("${existingPostCampaign.name}"). Each ${triggerType === 'story' ? 'story' : 'post'} can only have one automation. Please delete the existing automation first before creating a new one.`,
      };
    }
  }

  // 3. Fetch user's subscription & active campaigns count for plan cap enforcement
  const subPromise = supabase.from('subscriptions').select('plan, status, max_campaigns, max_sends_per_month, custom_plan_name').eq('user_id', user.id).maybeSingle();
  const campaignsCountPromise = supabase.from('campaigns').select('id', { count: 'exact', head: true }).eq('user_id', user.id);

  const [subRes, campaignsCountRes] = await Promise.all([
    subPromise,
    campaignsCountPromise,
  ]);

  const effectivePlan = getEffectivePlan(subRes.data);
  const currentCount = campaignsCountRes.count || 0;

  if (effectivePlan.maxCampaigns !== null && currentCount >= effectivePlan.maxCampaigns) {
    return {
      error: `You have reached the ${effectivePlan.name} plan limit of ${effectivePlan.maxCampaigns} campaign${effectivePlan.maxCampaigns === 1 ? '' : 's'}. Upgrade for higher or unlimited automations!`,
    };
  }

  const followGateEnabled = Boolean(input.follow_gate_enabled);
  const followGateMessage = input.follow_gate_message?.trim() || null;
  // Public acknowledgement reply — ON unless the creator explicitly opts out.
  const publicReplyEnabled = input.public_reply_enabled !== false;
  const leadCaptureEnabled = Boolean(input.lead_capture_enabled);
  const leadCaptureField = input.lead_capture_field === 'phone' || input.lead_capture_field === 'both' ? input.lead_capture_field : 'email';
  const leadAskName = Boolean(input.lead_ask_name);
  const leadPromptMessage = input.lead_prompt_message?.trim() || null;
  const leadSuccessMessage = input.lead_success_message?.trim() || null;

  // Server-side boundary validations to prevent Meta Graph API 1,000-char rejections and DB bloat
  if (followGateEnabled && followGateMessage && followGateMessage.length > 300) {
    return { error: 'Follow gate message must be 300 characters or fewer.' };
  }

  if (leadCaptureEnabled) {
    if (leadPromptMessage) {
      if (leadPromptMessage.length > PROMPT_LIMITS.maxSerializedPromptChars) {
        return { error: `Lead prompt message exceeds maximum length of ${PROMPT_LIMITS.maxSerializedPromptChars} characters.` };
      }
      if (leadPromptMessage.startsWith('{') && leadPromptMessage.endsWith('}')) {
        try {
          const parsed = JSON.parse(leadPromptMessage);
          for (const [key, val] of Object.entries(parsed)) {
            if (typeof val === 'string' && val.length > PROMPT_LIMITS.maxIndividualPromptChars) {
              return { error: `The ${key} prompt cannot exceed ${PROMPT_LIMITS.maxIndividualPromptChars} characters.` };
            }
          }
        } catch {
          return { error: 'Invalid lead prompt format.' };
        }
      } else if (leadPromptMessage.length > PROMPT_LIMITS.maxIndividualPromptChars) {
        return { error: `Lead prompt message cannot exceed ${PROMPT_LIMITS.maxIndividualPromptChars} characters.` };
      }
    }

    if (leadSuccessMessage && leadSuccessMessage.length > 500) {
      return { error: 'Lead success message cannot exceed 500 characters.' };
    }
  }

  // 3. Atomically insert the campaign via RPC (prevents race condition / TOCTOU bypass)
  const { data: campaignId, error: rpcError } = await supabase.rpc('create_campaign_atomic', {
    p_user_id: user.id,
    p_ig_account_id: igAccount.id,
    p_name: name,
    p_trigger_post_id: triggerPostId,
    p_trigger_post_permalink: input.trigger_post_permalink || null,
    p_trigger_post_thumbnail_url: input.trigger_post_thumbnail_url || null,
    p_trigger_keyword: resolvedKeyword,
    p_reply_message: replyMessage,
    p_reply_link: replyLink || null,
    p_follow_gate_enabled: followGateEnabled,
    p_follow_gate_message: followGateMessage || null,
    p_lead_capture_enabled: leadCaptureEnabled,
    p_lead_capture_field: leadCaptureField,
    p_lead_ask_name: leadAskName,
    p_lead_prompt_message: leadPromptMessage || null,
    p_lead_success_message: leadSuccessMessage || null,
    p_match_all_comments: matchAllComments,
    p_trigger_type: triggerType,
    p_public_reply_enabled: publicReplyEnabled,
  });

  if (rpcError) {
    if (rpcError.message?.includes('POST_ALREADY_AUTOMATED')) {
      return {
        error: 'This content already has an automation. Each specific post or story can only have one automation.',
      };
    }
    if (rpcError.message?.includes('DUPLICATE_STORY_CATCHALL')) {
      return {
        error: 'You already have an active catch-all Story automation. Please edit or pause it first.',
      };
    }
    if (rpcError.message?.includes('DUPLICATE_STORY_KEYWORD')) {
      return {
        error: `You already have an automation for keyword "${resolvedKeyword}" on All Stories.`,
      };
    }
    if (rpcError.message?.includes('DUPLICATE_STORY_MENTION')) {
      return {
        error: 'You already have a Story Mention automation. Each account can have one Story Mention automation.',
      };
    }
    if (rpcError.message?.includes('DUPLICATE_CAMPAIGN_NAME')) {
      return {
        error: `You already have an automation named "${name}". Please choose a different name.`,
      };
    }
    if (rpcError.message?.includes('PLAN_LIMIT_REACHED')) {
      return {
        error: `You have reached the Free plan limit of 1 campaign. Upgrade to Pro for unlimited campaigns!`,
      };
    }
    console.error('Failed to create campaign:', rpcError);
    return { error: 'Failed to create campaign in database. Please try again.' };
  }

  await invalidateCampaignCache(campaignId, triggerPostId, igAccount.ig_business_account_id);
  revalidatePath('/dashboard');
  return { success: true, campaignId };
  } catch (err: unknown) {
    console.error('createCampaign exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to create automation. Please try again.') };
  }
}

/**
 * Toggles a campaign status between 'active' and 'paused'.
 * Current status is read from the database — never trusted from the client.
 */
export async function toggleCampaignStatus(campaignId: string): Promise<{ success?: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized' };
    }

    const { data: campaign } = await supabase
      .from('campaigns')
      .select('status, trigger_post_id, trigger_type, match_all_comments, instagram_accounts(ig_business_account_id)')
      .eq('id', campaignId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!campaign) {
      return { error: 'Automation not found.' };
    }

    const nextStatus = campaign.status === 'active' ? 'paused' : 'active';

    // Enforce plan campaign limits and prevent duplicate catch-all automations when activating
    if (nextStatus === 'active') {
      if (campaign.match_all_comments) {
        const { data: existingMatchAll } = await supabase
          .from('campaigns')
          .select('id, name')
          .eq('trigger_post_id', campaign.trigger_post_id)
          .eq('match_all_comments', true)
          .eq('status', 'active')
          .neq('id', campaignId)
          .maybeSingle();

        if (existingMatchAll) {
          return {
            error: `Another active automation on this post ("${existingMatchAll.name || 'Any Comment'}") is already sending DMs for all comments. Please pause it first.`,
          };
        }
      }

      const [subRes, activeCountRes] = await Promise.all([
        supabase
          .from('subscriptions')
          .select('plan, status, max_campaigns, custom_plan_name')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('campaigns')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('status', 'active'),
      ]);

      const effectivePlan = getEffectivePlan(subRes.data);
      const activeCount = activeCountRes.count || 0;

      if (effectivePlan.maxCampaigns !== null && activeCount >= effectivePlan.maxCampaigns) {
        return {
          error: `You have reached the ${effectivePlan.name} plan limit of ${effectivePlan.maxCampaigns} active automation${effectivePlan.maxCampaigns === 1 ? '' : 's'}. Pause an existing active automation or upgrade your plan!`,
        };
      }
    }

    const { data: updated, error } = await supabase
      .from('campaigns')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', campaignId)
      .eq('user_id', user.id)
      .select('trigger_post_id')
      .maybeSingle();

    if (error) {
      if (error.message?.includes('PLAN_LIMIT_REACHED')) {
        return {
          error: `You have reached your plan's active automation limit. Pause another automation or upgrade your plan!`,
        };
      }
      console.error('Failed to toggle campaign status:', error);
      return { error: 'Failed to update automation status.' };
    }

    const igBizId = (campaign as unknown as { instagram_accounts?: { ig_business_account_id?: string } })?.instagram_accounts?.ig_business_account_id;
    await invalidateCampaignCache(campaignId, updated?.trigger_post_id, igBizId);
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    console.error('toggleCampaignStatus exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to update automation status.') };
  }
}

/**
 * Deletes a campaign.
 */
export async function deleteCampaign(campaignId: string): Promise<{ success?: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized' };
    }

    const { data: deleted, error } = await supabase
      .from('campaigns')
      .delete()
      .eq('id', campaignId)
      .eq('user_id', user.id)
      .select('trigger_post_id, instagram_accounts(ig_business_account_id)')
      .maybeSingle();

    if (error) {
      console.error('Failed to delete campaign:', error);
      return { error: 'Failed to delete automation.' };
    }

    const igBizId = (deleted as unknown as { instagram_accounts?: { ig_business_account_id?: string } })?.instagram_accounts?.ig_business_account_id;
    await invalidateCampaignCache(campaignId, deleted?.trigger_post_id, igBizId);
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    console.error('deleteCampaign exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to delete automation.') };
  }
}


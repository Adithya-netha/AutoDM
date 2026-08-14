'use server';

import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createInstagramClient, getEffectivePlan, type CreateCampaignInput, type MediaItem } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';

/**
 * Loads recent media from Instagram for the authenticated user's connected account.
 * Uses service role to securely fetch the access token without exposing it to the client.
 */
export async function getRecentMedia(limit: number = 24): Promise<{ media?: MediaItem[]; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  // Fetch IG account details with access token via service role
  const serviceClient = createServiceClient();
  const { data: account, error: accountError } = await (serviceClient as any)
    .from('instagram_accounts')
    .select('ig_business_account_id, access_token, connection_status, token_expires_at')
    .eq('user_id', user.id)
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (accountError || !account) {
    return { error: 'No connected Instagram account found. Please connect your account first.' };
  }

  if (account.connection_status !== 'connected' || !account.access_token) {
    return { error: 'Instagram connection needs reconnecting.' };
  }

  try {
    const env = {
      META_APP_ID: process.env.META_APP_ID!,
      META_APP_SECRET: process.env.META_APP_SECRET!,
      INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0',
    };

    const igClient = createInstagramClient(env);
    const media = await igClient.listRecentMedia(account.access_token, account.ig_business_account_id, limit);

    return { media };
  } catch (err: any) {
    console.error('Failed to fetch Instagram media:', err);
    return { error: err.message || 'Failed to fetch recent Instagram posts.' };
  }
}

/**
 * Resolves an Instagram Post or Reel by URL, permalink, or shortcode.
 * Matches it against the user's recent media to retrieve the true Meta Media ID & thumbnail.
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

  const serviceClient = createServiceClient();
  const { data: account, error: accountError } = await (serviceClient as any)
    .from('instagram_accounts')
    .select('ig_business_account_id, access_token, connection_status')
    .eq('user_id', user.id)
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (accountError || !account || account.connection_status !== 'connected') {
    return { error: 'Please connect your Instagram account first.' };
  }

  try {
    const env = {
      META_APP_ID: process.env.META_APP_ID!,
      META_APP_SECRET: process.env.META_APP_SECRET!,
      INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0',
    };

    const igClient = createInstagramClient(env);
    // Fetch up to 100 recent posts to locate the matching post
    const mediaList = await igClient.listRecentMedia(account.access_token, account.ig_business_account_id, 100);

    const match = mediaList.find((item) => {
      if (item.id === input) return true;
      if (item.permalink) {
        if (item.permalink.includes(targetShortcode)) return true;
        if (input.includes(item.permalink) || item.permalink.includes(input)) return true;
      }
      return false;
    });

    if (match) {
      return { media: match };
    }

    return {
      error: `Could not find this post in your recent 100 posts/reels. Make sure it was published on the connected @${account.ig_business_account_id} Instagram account.`,
    };
  } catch (err: any) {
    console.error('Error resolving post:', err);
    return { error: err.message || 'Failed to locate post from Instagram.' };
  }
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

  if (!triggerKeyword || triggerKeyword.length === 0 || triggerKeyword.length > 64) {
    return { error: 'Trigger keyword is required (between 1 and 64 characters).' };
  }

  if (!replyMessage || replyMessage.length === 0 || replyMessage.length > 1000) {
    return { error: 'Reply message is required (max 1,000 characters).' };
  }

  if (replyLink) {
    try {
      new URL(replyLink);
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

  // 3. Insert the campaign
  const { data: newCampaign, error: insertError } = await (supabase as any)
    .from('campaigns')
    .insert({
      user_id: user.id,
      ig_account_id: igAccountRes.data.id,
      trigger_post_id: triggerPostId,
      trigger_post_permalink: input.trigger_post_permalink || null,
      trigger_post_thumbnail_url: input.trigger_post_thumbnail_url || null,
      trigger_keyword: triggerKeyword,
      reply_message: replyMessage,
      reply_link: replyLink,
      status: 'active',
    })
    .select('id')
    .single();

  if (insertError) {
    console.error('Failed to create campaign:', insertError);
    return { error: 'Failed to create campaign in database. Please try again.' };
  }

  revalidatePath('/dashboard');
  return { success: true, campaignId: newCampaign.id };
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

  const { error } = await (supabase as any)
    .from('campaigns')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', campaignId)
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to toggle campaign status:', error);
    return { error: 'Failed to update campaign status.' };
  }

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

  const { error } = await (supabase as any)
    .from('campaigns')
    .delete()
    .eq('id', campaignId)
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to delete campaign:', error);
    return { error: 'Failed to delete campaign.' };
  }

  revalidatePath('/dashboard');
  return { success: true };
}

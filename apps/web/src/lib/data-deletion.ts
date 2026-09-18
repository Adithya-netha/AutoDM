// apps/web/src/lib/data-deletion.ts
// Automated data purge engine for Meta App Verification & GDPR/CCPA compliance.

import { createServiceClient } from '@AutoDM/db';
import { createLogger } from '@AutoDM/shared';
import { getWebRedis, ensureConnected } from './redis';
import crypto from 'crypto';

const log = createLogger('Web.DataPurge');

export interface SignedRequestPayload {
  algorithm?: string;
  user_id?: string;
  issued_at?: number;
  issue_time?: number;
}

export interface PurgeResult {
  success: boolean;
  metaUserId?: string;
  userId?: string;
  accountsPurged: number;
  campaignsPurged: number;
  error?: string;
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

/**
 * Parses and verifies a Meta signed_request using constant-time HMAC-SHA256 comparison.
 * Resiliently handles both standard Meta format (<encoded_sig>.<payload>) and reverse (<payload>.<encoded_sig>).
 */
export function parseMetaSignedRequest(
  signedRequest: string,
  appSecret: string
): SignedRequestPayload | null {
  if (!signedRequest || !appSecret) return null;

  const parts = signedRequest.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  // Attempt standard Meta format: parts[0] = signature, parts[1] = payload
  let result = verifyAndExtractPayload(parts[0], parts[1], appSecret);
  if (result) return result;

  // Attempt reverse format: parts[0] = payload, parts[1] = signature
  result = verifyAndExtractPayload(parts[1], parts[0], appSecret);
  if (result) return result;

  return null;
}

function verifyAndExtractPayload(
  encodedSig: string,
  encodedPayload: string,
  appSecret: string
): SignedRequestPayload | null {
  try {
    const sig = base64UrlDecode(encodedSig);
    const expected = crypto.createHmac('sha256', appSecret).update(encodedPayload).digest();

    if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) {
      return null;
    }

    const payloadBuf = base64UrlDecode(encodedPayload);
    const payload = JSON.parse(payloadBuf.toString('utf8')) as SignedRequestPayload;

    if (payload.algorithm && payload.algorithm !== 'HMAC-SHA256') {
      return null;
    }

    if (!payload.user_id) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Unsubscribes an Instagram Business Account from app webhooks via Graph API.
 */
async function unsubscribeWebhooks(igBusinessAccountId: string, accessToken: string): Promise<void> {
  const apiVersion = process.env.INSTAGRAM_API_VERSION || 'v26.0';
  try {
    const url = `https://graph.instagram.com/${apiVersion}/${igBusinessAccountId}/subscribed_apps`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) {
      log.warn('Graph API webhook unsubscribe responded with non-200', {
        status: res.status,
        igBusinessAccountId,
      });
    }
  } catch (err) {
    log.warn('Failed to call Graph API webhook unsubscribe (ignoring to proceed with local purge)', {
      err,
      igBusinessAccountId,
    });
  }
}

/**
 * Purges all cached Redis keys associated with the given accounts and campaigns.
 */
async function purgeRedisCaches(
  accountIds: string[],
  campaignIds: string[],
  mediaIds: string[],
  userIds: string[]
): Promise<void> {
  const redis = getWebRedis();
  if (!redis) return;

  try {
    await ensureConnected(redis);
    const keysToDelete: string[] = [];

    for (const accId of accountIds) {
      keysToDelete.push(`cache:ig_account:${accId}`);
      keysToDelete.push(`rl:account:${accId}:hour`);
    }

    for (const cId of campaignIds) {
      keysToDelete.push(`cache:campaign_by_id:${cId}`);
      keysToDelete.push(`stats:campaign_dms:${cId}`);
    }

    for (const mId of mediaIds) {
      keysToDelete.push(`cache:campaigns:${mId}`);
    }

    for (const uId of userIds) {
      keysToDelete.push(`cache:subscription:${uId}`);
    }

    if (keysToDelete.length > 0) {
      await redis.del(...keysToDelete).catch(() => {});
    }
  } catch (err) {
    log.warn('Failed to evict Redis keys during data purge', { err });
  }
}

/**
 * Purges all data associated with a Meta User ID (ig_business_account_id).
 * Called automatically by the Meta Data Deletion callback webhook.
 */
export async function purgeUserDataByMetaUserId(metaUserId: string): Promise<PurgeResult> {
  const supabase = createServiceClient();
  log.info('Starting data purge for Meta user ID', { metaUserId });

  try {
    // 1. Find all matching instagram_accounts
    const { data: accounts, error: findError } = await supabase
      .from('instagram_accounts')
      .select('id, user_id, ig_business_account_id')
      .eq('ig_business_account_id', metaUserId);

    if (findError) {
      log.error('Database error searching for instagram_accounts', { err: findError });
    }

    const matchedAccounts = accounts || [];
    let campaignsPurgedCount = 0;

    const accountIds: string[] = [];
    const campaignIds: string[] = [];
    const mediaIds: string[] = [];
    const userIds: string[] = [];

    // Batched reads: one token fetch + one campaign fetch for all matched
    // accounts (previously 2 RTTs per account). Deletes stay per-row below
    // so per-account error logging semantics are unchanged.
    const matchedIds = matchedAccounts.map((a) => a.id);
    const { data: tokenRows } = matchedIds.length > 0
      ? await supabase
          .from('instagram_tokens')
          .select('account_id, access_token')
          .in('account_id', matchedIds)
      : { data: [] as { account_id: string; access_token: string | null }[] | null };
    const tokenByAccount = new Map(
      (tokenRows || []).map((t) => [t.account_id, t.access_token])
    );

    const { data: allCampaigns } = matchedIds.length > 0
      ? await supabase
          .from('campaigns')
          .select('id, trigger_post_id, ig_account_id')
          .in('ig_account_id', matchedIds)
      : { data: [] as { id: string; trigger_post_id: string | null; ig_account_id: string }[] | null };
    const campaignsByAccount = new Map<string, { id: string; trigger_post_id: string | null }[]>();
    for (const c of allCampaigns || []) {
      const list = campaignsByAccount.get(c.ig_account_id) || [];
      list.push(c);
      campaignsByAccount.set(c.ig_account_id, list);
    }

    for (const acc of matchedAccounts) {
      accountIds.push(acc.id);
      userIds.push(acc.user_id);

      // Webhook unsubscription needs this account's own token (side effect
      // per account — kept sequential as before).
      const accessToken = tokenByAccount.get(acc.id);
      if (accessToken) {
        await unsubscribeWebhooks(acc.ig_business_account_id, accessToken);
      }

      // Campaigns for cache invalidation & stats (from the batched fetch).
      const campaigns = campaignsByAccount.get(acc.id) || [];
      campaignsPurgedCount += campaigns.length;
      for (const c of campaigns) {
        campaignIds.push(c.id);
        if (c.trigger_post_id) {
          mediaIds.push(c.trigger_post_id);
        }
      }

      // Delete the instagram_accounts row
      // ON DELETE CASCADE automatically deletes:
      // - instagram_tokens (account_id)
      // - campaigns (ig_account_id)
      // - message_log (campaign_id)
      const { error: delError } = await supabase
        .from('instagram_accounts')
        .delete()
        .eq('id', acc.id);

      if (delError) {
        log.error('Failed to delete instagram_account row', { accountId: acc.id, err: delError });
      }
    }

    // Evict Redis caches
    await purgeRedisCaches(accountIds, campaignIds, mediaIds, userIds);

    // 2. Mark data_deletion_requests ledger row as completed
    const { error: updateLedgerErr } = await supabase
      .from('data_deletion_requests')
      .update({
        status: 'completed',
        processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('meta_user_id', metaUserId);

    if (updateLedgerErr) {
      log.error('Failed to update data_deletion_requests status', { err: updateLedgerErr });
    }

    log.info('Data purge completed for Meta user ID', {
      metaUserId,
      accountsPurged: matchedAccounts.length,
      campaignsPurged: campaignsPurgedCount,
    });

    return {
      success: true,
      metaUserId,
      accountsPurged: matchedAccounts.length,
      campaignsPurged: campaignsPurgedCount,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    log.error('Unexpected error during data purge by meta_user_id', { err });
    return {
      success: false,
      metaUserId,
      accountsPurged: 0,
      campaignsPurged: 0,
      error: errorMsg,
    };
  }
}

/**
 * Purges all Instagram connections, tokens, and campaigns for a specific AutoDM user.
 * Used for in-app self-serve "Disconnect Instagram & Wipe Data".
 */
export async function purgeUserDataByUserId(userId: string): Promise<PurgeResult> {
  const supabase = createServiceClient();
  log.info('Starting Instagram data purge for user ID', { userId });

  try {
    const { data: accounts, error: findError } = await supabase
      .from('instagram_accounts')
      .select('id, user_id, ig_business_account_id')
      .eq('user_id', userId);

    if (findError) {
      log.error('Database error searching for user instagram_accounts', { err: findError });
    }

    const matchedAccounts = accounts || [];
    let campaignsPurgedCount = 0;

    const accountIds: string[] = [];
    const campaignIds: string[] = [];
    const mediaIds: string[] = [];
    const userIds: string[] = [userId];

    // Batched reads: one token fetch + one campaign fetch for all matched
    // accounts (previously 2 RTTs per account). Deletes stay per-row below
    // so per-account error logging semantics are unchanged.
    const matchedIds = matchedAccounts.map((a) => a.id);
    const { data: tokenRows } = matchedIds.length > 0
      ? await supabase
          .from('instagram_tokens')
          .select('account_id, access_token')
          .in('account_id', matchedIds)
      : { data: [] as { account_id: string; access_token: string | null }[] | null };
    const tokenByAccount = new Map(
      (tokenRows || []).map((t) => [t.account_id, t.access_token])
    );

    const { data: allCampaigns } = matchedIds.length > 0
      ? await supabase
          .from('campaigns')
          .select('id, trigger_post_id, ig_account_id')
          .in('ig_account_id', matchedIds)
      : { data: [] as { id: string; trigger_post_id: string | null; ig_account_id: string }[] | null };
    const campaignsByAccount = new Map<string, { id: string; trigger_post_id: string | null }[]>();
    for (const c of allCampaigns || []) {
      const list = campaignsByAccount.get(c.ig_account_id) || [];
      list.push(c);
      campaignsByAccount.set(c.ig_account_id, list);
    }

    for (const acc of matchedAccounts) {
      accountIds.push(acc.id);

      const accessToken = tokenByAccount.get(acc.id);
      if (accessToken) {
        await unsubscribeWebhooks(acc.ig_business_account_id, accessToken);
      }

      const campaigns = campaignsByAccount.get(acc.id) || [];
      campaignsPurgedCount += campaigns.length;
      for (const c of campaigns) {
        campaignIds.push(c.id);
        if (c.trigger_post_id) {
          mediaIds.push(c.trigger_post_id);
        }
      }

      const { error: delError } = await supabase
        .from('instagram_accounts')
        .delete()
        .eq('id', acc.id);

      if (delError) {
        log.error('Failed to delete instagram_account row for user', { accountId: acc.id, err: delError });
      }
    }

    await purgeRedisCaches(accountIds, campaignIds, mediaIds, userIds);

    log.info('Instagram data purge completed for user ID', {
      userId,
      accountsPurged: matchedAccounts.length,
      campaignsPurged: campaignsPurgedCount,
    });

    return {
      success: true,
      userId,
      accountsPurged: matchedAccounts.length,
      campaignsPurged: campaignsPurgedCount,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    log.error('Unexpected error during user data purge', { err });
    return {
      success: false,
      userId,
      accountsPurged: 0,
      campaignsPurged: 0,
      error: errorMsg,
    };
  }
}

/**
 * Permanently deletes a user's entire account, connected platforms, database rows,
 * and Supabase auth identity (GDPR Right to Erasure).
 */
export async function deleteUserAccountPermanently(userId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient();
  log.info('Permanently deleting user account and all associated data', { userId });

  try {
    // 1. Purge all Instagram accounts and campaigns
    await purgeUserDataByUserId(userId);

    // 2. Delete public.users row (cascades to subscriptions, message_log, payment_transactions)
    const { error: userDelErr } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);

    if (userDelErr) {
      log.error('Failed to delete public.users row', { err: userDelErr });
    }

    // 3. Delete auth.users record via Supabase Admin API
    const { error: authDelErr } = await supabase.auth.admin.deleteUser(userId);
    if (authDelErr) {
      log.error('Failed to delete auth.users record', { err: authDelErr });
      return { success: false, error: authDelErr.message };
    }

    // 4. Invalidate subscription & auth rate limits in Redis
    const redis = getWebRedis();
    if (redis) {
      await ensureConnected(redis);
      await redis.del(`cache:subscription:${userId}`).catch(() => {});
    }

    log.info('User account permanently deleted', { userId });
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    log.error('Failed to permanently delete user account', { err });
    return { success: false, error: errorMsg };
  }
}

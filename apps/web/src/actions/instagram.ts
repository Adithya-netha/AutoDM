'use server';

import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { getStaticAppOrigin } from '@/lib/safe-url';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import { getEffectivePlan } from '@AutoDM/shared';
import { getPlanConfigs } from '@/lib/admin';
import { getWebRedis, ensureConnected } from '@/lib/redis';

/**
 * Initiates the Instagram Business OAuth connection flow.
 * Validates plan limits and signs a secure HMAC state nonce.
 */
export async function startInstagramConnect() {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Unauthorized');
  }

  const clientId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const appUrl = getStaticAppOrigin();

  if (!clientId || !appSecret) {
    console.error('META_APP_ID or META_APP_SECRET is not configured on the server');
    throw new Error('Instagram service is temporarily unavailable. Please try again later.');
  }

  // Check user's current connected accounts count vs plan quota
  const serviceClient = createServiceClient();
  const [{ count: connectedCount }, { data: sub }, configs] = await Promise.all([
    serviceClient
      .from('instagram_accounts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('connection_status', 'connected'),
    serviceClient
      .from('subscriptions')
      .select('plan, status, max_campaigns, max_sends_per_month')
      .eq('user_id', user.id)
      .maybeSingle(),
    getPlanConfigs(),
  ]);

  const effectivePlan = getEffectivePlan(sub, configs.find((c) => c.id === (sub?.plan || 'free')));
  const isUnlimited = effectivePlan.maxIgAccounts === null;
  const maxAllowed = isUnlimited ? Infinity : (effectivePlan.maxIgAccounts ?? 1);
  const currentConnected = connectedCount || 0;

  // If user has reached their account ceiling
  if (!isUnlimited && currentConnected >= maxAllowed) {
    if (effectivePlan.id === 'free') {
      redirect('/dashboard?upgrade=pro&reason=account_limit_reached');
    } else if (effectivePlan.id === 'pro') {
      redirect('/dashboard?upgrade=max&reason=account_limit_reached');
    } else {
      redirect(`/dashboard?error=account_limit_reached&max=${maxAllowed}`);
    }
  }

  // 1. Generate an HMAC-signed state payload bound to user.id and timestamp
  const statePayload = {
    userId: user.id,
    nonce: crypto.randomBytes(16).toString('hex'),
    iat: Date.now(),
  };

  const payloadBase64 = Buffer.from(JSON.stringify(statePayload)).toString('base64url');
  const hmacSig = crypto.createHmac('sha256', appSecret).update(payloadBase64).digest('base64url');
  const signedState = `${payloadBase64}.${hmacSig}`;

  // 2. Store the signed state in an HttpOnly cookie to verify in callback
  const isHttps = process.env.NODE_ENV === 'production' || appUrl.startsWith('https://');

  cookieStore.set('ig_oauth_state', signedState, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 10, // 10 minutes expiry
  });

  const redirectUri = `${appUrl}/api/auth/instagram/callback`;

  // 3. Least-privilege OAuth scopes strictly needed for Comment-to-DM SaaS
  const scopes = [
    'instagram_business_basic',
    'instagram_business_manage_messages',
    'instagram_business_manage_comments',
  ].join(',');

  const authUrl = `https://www.instagram.com/oauth/authorize?force_reauth=true&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${signedState}&scope=${encodeURIComponent(scopes)}&response_type=code`;

  redirect(authUrl);
}

/**
 * Sets the active Instagram workspace account cookie for the user.
 */
export async function setActiveAccountAction(accountId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Unauthorized. Please sign in.' };
    }

    const { data: account, error } = await supabase
      .from('instagram_accounts')
      .select('id, connection_status')
      .eq('id', accountId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !account || account.connection_status !== 'connected') {
      return { success: false, error: 'Connected Instagram account not found.' };
    }

    cookieStore.set('active_ig_account_id', accountId, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    revalidatePath('/dashboard');
    revalidatePath('/dashboard/leads');
    revalidatePath('/dashboard/new');

    return { success: true };
  } catch (err: unknown) {
    console.error('Failed to set active account:', err);
    return { success: false, error: 'Failed to switch account.' };
  }
}

/**
 * Disconnects a specific Instagram account with complete account isolation.
 * Automatically deactivates automations for this account only, preserving all other
 * accounts, their campaigns, and all captured leads.
 */
export async function disconnectInstagramAccountById(accountId: string): Promise<{ success?: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const serviceClient = createServiceClient();

    // 1. Verify account ownership
    const { data: account } = await serviceClient
      .from('instagram_accounts')
      .select('id, ig_business_account_id')
      .eq('id', accountId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!account) {
      return { error: 'Instagram account not found.' };
    }

    // 2. Mark this specific account disconnected
    await serviceClient
      .from('instagram_accounts')
      .update({ connection_status: 'disconnected', updated_at: new Date().toISOString() })
      .eq('id', accountId)
      .eq('user_id', user.id);

    // 3. Pause active automations on this account only
    await serviceClient
      .from('campaigns')
      .update({ status: 'paused', updated_at: new Date().toISOString() })
      .eq('ig_account_id', accountId)
      .eq('user_id', user.id);

    // 4. Invalidate Redis caches for this account
    try {
      const redis = getWebRedis();
      if (redis) {
        await ensureConnected(redis);
        await redis.del(
          `cache:ig_account:${accountId}`,
          `rl:account:${accountId}:hour`,
          `cache:ig_profile:${account.ig_business_account_id}`
        );
      }
    } catch {
      // Non-fatal cache eviction
    }

    // 5. Update active account cookie if disconnecting the current active account
    const activeCookieId = cookieStore.get('active_ig_account_id')?.value;
    if (activeCookieId === accountId) {
      const { data: remainingAccounts } = await serviceClient
        .from('instagram_accounts')
        .select('id')
        .eq('user_id', user.id)
        .eq('connection_status', 'connected')
        .order('connected_at', { ascending: false })
        .limit(1);

      if (remainingAccounts && remainingAccounts.length > 0) {
        cookieStore.set('active_ig_account_id', remainingAccounts[0].id, {
          path: '/',
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 30 * 24 * 60 * 60,
        });
      } else {
        cookieStore.delete('active_ig_account_id');
      }
    }

    revalidatePath('/dashboard');
    revalidatePath('/dashboard/leads');
    revalidatePath('/dashboard/new');

    return { success: true };
  } catch (err: unknown) {
    console.error('Failed to disconnect Instagram account by ID:', err);
    return { error: 'Failed to disconnect account. Please try again.' };
  }
}

/**
 * Backward-compatible disconnect helper: disconnects the active or most recent account.
 */
export async function disconnectInstagramAccount(): Promise<{ success?: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const activeCookieId = cookieStore.get('active_ig_account_id')?.value;
    let targetAccountId = activeCookieId;

    if (!targetAccountId) {
      const { data: account } = await supabase
        .from('instagram_accounts')
        .select('id')
        .eq('user_id', user.id)
        .eq('connection_status', 'connected')
        .order('connected_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      targetAccountId = account?.id;
    }

    if (!targetAccountId) {
      return { success: true };
    }

    return await disconnectInstagramAccountById(targetAccountId);
  } catch (err: unknown) {
    console.error('Failed to disconnect Instagram account:', err);
    return { error: 'Failed to disconnect account. Please try again.' };
  }
}

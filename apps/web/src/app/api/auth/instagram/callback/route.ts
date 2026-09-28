import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createInstagramClient, createLogger, getEffectivePlan } from '@AutoDM/shared';
import { getPlanConfigs } from '@/lib/admin';
import { getSafeCanonicalUrl, getStaticAppOrigin } from '@/lib/safe-url';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';

const log = createLogger('Web.OAuth');

function redirectWithStateDeleted(url: string) {
  const res = NextResponse.redirect(url);
  res.cookies.delete('ig_oauth_state');
  return res;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorReason = searchParams.get('error_reason');

  // Helper to build safe, validated, canonical redirect URLs
  const safeRedirect = (pathWithQuery: string) =>
    redirectWithStateDeleted(getSafeCanonicalUrl(pathWithQuery, request));

  const cookieStore = await cookies();

  // Verify active user session first so unauthenticated requests fail-fast to login
  const supabaseSessionClient = createNextServerClient(cookieStore);
  const { data: { user } } = await supabaseSessionClient.auth.getUser();

  if (!user) {
    return safeRedirect('/login?error=unauthorized');
  }

  // Handle user denying consent or blocked by Meta
  if (error === 'access_denied' || errorReason === 'user_denied') {
    return safeRedirect('/dashboard?error=denied');
  }

  if (!code || !state) {
    return safeRedirect('/dashboard?error=missing_params');
  }

  const savedState = cookieStore.get('ig_oauth_state')?.value;

  // 1. Validate Cookie State presence + strict binding to this browser session
  if (!savedState || savedState !== state) {
    log.warn('OAuth state cookie missing or mismatched with query state');
    return safeRedirect('/dashboard?error=invalid_state');
  }

  // 2. Validate HMAC-signed state payload
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return safeRedirect('/dashboard?error=oauth_failed');
  }

  const stateParts = state.split('.');
  if (stateParts.length !== 2) {
    return safeRedirect('/dashboard?error=invalid_state');
  }

  const [payloadBase64, hmacSig] = stateParts;
  const computedSig = crypto.createHmac('sha256', appSecret).update(payloadBase64).digest('base64url');

  const sigBufA = Buffer.from(hmacSig);
  const sigBufB = Buffer.from(computedSig);

  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return safeRedirect('/dashboard?error=invalid_state');
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    // Verify bound user.id and 10-minute expiry
    if (payload.userId !== user.id || Date.now() - payload.iat > 10 * 60 * 1000) {
      return safeRedirect('/dashboard?error=invalid_state');
    }
  } catch {
    return safeRedirect('/dashboard?error=invalid_state');
  }

  try {
    const env = {
      META_APP_ID: process.env.META_APP_ID!,
      META_APP_SECRET: appSecret,
      INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0'
    };

    const igClient = createInstagramClient(env);
    const redirectUri = `${getStaticAppOrigin()}/api/auth/instagram/callback`;

    // 3. Exchange code for short-lived token
    const shortLivedRes = await igClient.exchangeCodeForShortLivedToken(code, redirectUri);

    // 4. Exchange short-lived token for long-lived token
    const longLivedRes = await igClient.exchangeForLongLivedToken(shortLivedRes.access_token);
    const longLivedToken = longLivedRes.access_token;

    let expiresAt: Date | undefined;
    if (longLivedRes.expires_in) {
      expiresAt = new Date(Date.now() + longLivedRes.expires_in * 1000);
    }

    // 5. Fetch IG business profile
    const profile = await igClient.getInstagramBusinessProfile(longLivedToken);

    // 6. Explicitly subscribe this Instagram account to Webhooks
    try {
      await igClient.subscribeAppToWebhooks(longLivedToken, profile.igBusinessAccountId);
    } catch (subErr) {
      log.warn('Webhook subscription call failed after OAuth connect', { err: subErr });
    }

    const supabaseService = createServiceClient();

    // 7. Upsert into instagram_accounts (metadata with cached username — the access token
    //    lives exclusively in the service-role-only instagram_tokens table)
    const { data: accountRow, error: dbError } = await supabaseService
      .from('instagram_accounts')
      .upsert({
        user_id: user.id,
        ig_business_account_id: profile.igBusinessAccountId,
        username: profile.username || null,
        token_expires_at: expiresAt?.toISOString() || null,
        connection_status: 'connected',
        connected_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,ig_business_account_id'
      })
      .select('id')
      .single();

    if (dbError || !accountRow) {
      log.error('Failed to upsert instagram_accounts row', { err: dbError });
      return safeRedirect('/dashboard?error=db_save_failed');
    }

    // 8. Securely store token in instagram_tokens (service-role only table)
    const { error: tokenWriteError } = await supabaseService
      .from('instagram_tokens')
      .upsert({
        account_id: accountRow.id,
        access_token: longLivedToken,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'account_id'
      });

    if (tokenWriteError) {
      log.error('Failed to write isolated instagram_tokens row', { err: tokenWriteError });
      return safeRedirect('/dashboard?error=db_save_failed');
    }

    // 9. Enforce dynamic plan account limits
    const [{ data: subData }, planConfigs] = await Promise.all([
      supabaseService
        .from('subscriptions')
        .select('plan, status, max_campaigns, max_sends_per_month')
        .eq('user_id', user.id)
        .maybeSingle(),
      getPlanConfigs(),
    ]);

    const effectivePlan = getEffectivePlan(subData, planConfigs.find((c) => c.id === (subData?.plan || 'free')));
    const isUnlimited = effectivePlan.maxIgAccounts === null;
    const maxAllowed = isUnlimited ? Infinity : (effectivePlan.maxIgAccounts ?? 1);

    // Fetch all currently connected accounts for this user
    const { data: connectedAccounts } = await supabaseService
      .from('instagram_accounts')
      .select('id, ig_business_account_id, connection_status, connected_at')
      .eq('user_id', user.id)
      .eq('connection_status', 'connected')
      .order('connected_at', { ascending: false });

    const allConnected = connectedAccounts || [];
    if (!isUnlimited && allConnected.length > maxAllowed) {
      // Keep this newly connected account, and disconnect the oldest accounts exceeding maxAllowed
      const olderAccounts = allConnected.filter((a) => a.id !== accountRow.id);
      const excessCount = allConnected.length - maxAllowed;
      const toDisconnectIds = olderAccounts.slice(-excessCount).map((a) => a.id);

      if (toDisconnectIds.length > 0) {
        await supabaseService
          .from('instagram_accounts')
          .update({ connection_status: 'disconnected', updated_at: new Date().toISOString() })
          .in('id', toDisconnectIds);

        // Also pause campaigns for those disconnected accounts
        await supabaseService
          .from('campaigns')
          .update({ status: 'paused', updated_at: new Date().toISOString() })
          .in('ig_account_id', toDisconnectIds);
      }
    }

    log.info('Instagram account connected', { userId: user.id, username: profile.username });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/leads');
    revalidatePath('/dashboard/new');

    const redirectRes = safeRedirect('/dashboard?success=instagram_connected');
    redirectRes.cookies.set('active_ig_account_id', accountRow.id, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
    });
    return redirectRes;

  } catch (err: unknown) {
    log.error('Instagram OAuth flow failed', { err });

    const errorMessage = err instanceof Error ? err.message : String(err);
    if (errorMessage.includes('No Facebook Pages linked')) {
      return safeRedirect('/dashboard?error=no_page_linked');
    } else if (errorMessage.includes('No Instagram Professional account')) {
      return safeRedirect('/dashboard?error=not_professional');
    }

    return safeRedirect('/dashboard?error=oauth_failed');
  }
}


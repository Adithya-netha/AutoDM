import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createInstagramClient, createLogger } from '@AutoDM/shared';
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
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorReason = searchParams.get('error_reason');

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  // Handle user denying consent
  if (error === 'access_denied' || errorReason === 'user_denied') {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=denied`);
  }

  if (!code || !state) {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=missing_params`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get('ig_oauth_state')?.value;

  // 1. Validate Cookie State presence + strict binding to this browser session
  if (!savedState || savedState !== state) {
    log.warn('OAuth state cookie missing or mismatched with query state');
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=invalid_state`);
  }

  // Get current user session
  const supabaseSessionClient = createNextServerClient(cookieStore);
  const { data: { user } } = await supabaseSessionClient.auth.getUser();

  if (!user) {
    return redirectWithStateDeleted(`${appUrl}/login?error=unauthorized`);
  }

  // 2. Validate HMAC-signed state payload
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=oauth_failed`);
  }

  const stateParts = state.split('.');
  if (stateParts.length !== 2) {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=invalid_state`);
  }

  const [payloadBase64, hmacSig] = stateParts;
  const computedSig = crypto.createHmac('sha256', appSecret).update(payloadBase64).digest('base64url');

  const sigBufA = Buffer.from(hmacSig);
  const sigBufB = Buffer.from(computedSig);

  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=invalid_state`);
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    // Verify bound user.id and 10-minute expiry
    if (payload.userId !== user.id || Date.now() - payload.iat > 10 * 60 * 1000) {
      return redirectWithStateDeleted(`${appUrl}/dashboard?error=invalid_state`);
    }
  } catch {
    return redirectWithStateDeleted(`${appUrl}/dashboard?error=invalid_state`);
  }

  try {
    const env = {
      META_APP_ID: process.env.META_APP_ID!,
      META_APP_SECRET: appSecret,
      INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0'
    };

    const igClient = createInstagramClient(env);
    const redirectUri = `${appUrl}/api/auth/instagram/callback`;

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

    // 7. Upsert into instagram_accounts (metadata only — the access token
    //    lives exclusively in the service-role-only instagram_tokens table)
    const { data: accountRow, error: dbError } = await supabaseService
      .from('instagram_accounts')
      .upsert({
        user_id: user.id,
        ig_business_account_id: profile.igBusinessAccountId,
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
      return redirectWithStateDeleted(`${appUrl}/dashboard?error=db_save_failed`);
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
      return redirectWithStateDeleted(`${appUrl}/dashboard?error=db_save_failed`);
    }

    // 9. Mark any previously connected accounts for this user as disconnected
    //    ('disconnected' must be allowed by the connection_status CHECK constraint)
    const { error: disconnectError } = await supabaseService
      .from('instagram_accounts')
      .update({ connection_status: 'disconnected', updated_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .neq('ig_business_account_id', profile.igBusinessAccountId);

    if (disconnectError) {
      // Non-fatal: the new connection is already live; log for triage.
      log.warn('Failed to mark previous accounts as disconnected', { err: disconnectError });
    }

    log.info('Instagram account connected', { userId: user.id });
    revalidatePath('/dashboard');
    return redirectWithStateDeleted(`${appUrl}/dashboard?success=instagram_connected`);

  } catch (err: unknown) {
    log.error('Instagram OAuth flow failed', { err });

    const errorMessage = err instanceof Error ? err.message : String(err);
    if (errorMessage.includes('No Facebook Pages linked')) {
      return redirectWithStateDeleted(`${appUrl}/dashboard?error=no_page_linked`);
    } else if (errorMessage.includes('No Instagram Professional account')) {
      return redirectWithStateDeleted(`${appUrl}/dashboard?error=not_professional`);
    }

    return redirectWithStateDeleted(`${appUrl}/dashboard?error=oauth_failed`);
  }
}


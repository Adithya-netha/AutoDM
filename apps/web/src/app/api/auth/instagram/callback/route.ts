import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createInstagramClient } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import crypto from 'crypto';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorReason = searchParams.get('error_reason');

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  // Handle user denying consent
  if (error === 'access_denied' || errorReason === 'user_denied') {
    return NextResponse.redirect(`${appUrl}/dashboard?error=denied`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=missing_params`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get('ig_oauth_state')?.value;

  // 1. Validate Cookie State presence
  if (!savedState) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=invalid_state`);
  }

  // Clear the state cookie
  cookieStore.delete('ig_oauth_state');

  // Get current user session
  const supabaseSessionClient = createNextServerClient(cookieStore);
  const { data: { user } } = await supabaseSessionClient.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${appUrl}/login?error=unauthorized`);
  }

  // 2. Validate HMAC-signed state payload
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=oauth_failed`);
  }

  const stateParts = state.split('.');
  if (stateParts.length !== 2) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=invalid_state`);
  }

  const [payloadBase64, hmacSig] = stateParts;
  const computedSig = crypto.createHmac('sha256', appSecret).update(payloadBase64).digest('base64url');

  const sigBufA = Buffer.from(hmacSig);
  const sigBufB = Buffer.from(computedSig);

  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=invalid_state`);
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    // Verify bound user.id and 10-minute expiry
    if (payload.userId !== user.id || Date.now() - payload.iat > 10 * 60 * 1000) {
      return NextResponse.redirect(`${appUrl}/dashboard?error=invalid_state`);
    }
  } catch {
    return NextResponse.redirect(`${appUrl}/dashboard?error=invalid_state`);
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
      console.warn('Note on subscribing app to webhooks:', subErr);
    }

    const supabaseService = createServiceClient();
    
    // 7. Upsert into instagram_accounts
    const { data: accountRow, error: dbError } = await (supabaseService as any)
      .from('instagram_accounts')
      .upsert({
        user_id: user.id,
        ig_business_account_id: profile.igBusinessAccountId,
        access_token: longLivedToken, // keep for backward compatibility during migration
        token_expires_at: expiresAt?.toISOString() || null,
        connection_status: 'connected',
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,ig_business_account_id'
      })
      .select('id')
      .single();

    if (dbError || !accountRow) {
      console.error('DB Upsert Error:', dbError);
      return NextResponse.redirect(`${appUrl}/dashboard?error=db_save_failed`);
    }

    // 8. Securely store token in instagram_tokens (service-role only table)
    await (supabaseService as any)
      .from('instagram_tokens')
      .upsert({
        account_id: accountRow.id,
        access_token: longLivedToken,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'account_id'
      });

    // 9. Mark any previously connected accounts for this user as disconnected
    await (supabaseService as any)
      .from('instagram_accounts')
      .update({ connection_status: 'disconnected', updated_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .neq('ig_business_account_id', profile.igBusinessAccountId);

    return NextResponse.redirect(`${appUrl}/dashboard?success=instagram_connected`);

  } catch (err: unknown) {
    console.error('Instagram OAuth Error:', err);
    
    const errorMessage = err instanceof Error ? err.message : String(err);
    if (errorMessage.includes('No Facebook Pages linked')) {
      return NextResponse.redirect(`${appUrl}/dashboard?error=no_page_linked`);
    } else if (errorMessage.includes('No Instagram Professional account')) {
      return NextResponse.redirect(`${appUrl}/dashboard?error=not_professional`);
    }

    return NextResponse.redirect(`${appUrl}/dashboard?error=oauth_failed`);
  }
}


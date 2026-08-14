import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createInstagramClient } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorReason = searchParams.get('error_reason');

  // Handle user denying consent
  if (error === 'access_denied' || errorReason === 'user_denied') {
    return NextResponse.redirect(`${origin}/dashboard?error=denied`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${origin}/dashboard?error=missing_params`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get('ig_oauth_state')?.value;

  // Validate CSRF state
  if (!savedState || state !== savedState) {
    return NextResponse.redirect(`${origin}/dashboard?error=invalid_state`);
  }

  // Clear the state cookie
  cookieStore.delete('ig_oauth_state');

  // Get current user session
  const supabaseSessionClient = createNextServerClient(cookieStore);
  const { data: { user } } = await supabaseSessionClient.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=unauthorized`);
  }

  try {
    const env = {
      META_APP_ID: process.env.META_APP_ID!,
      META_APP_SECRET: process.env.META_APP_SECRET!,
      INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0'
    };

    const igClient = createInstagramClient(env);
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/instagram/callback`;

    // 1. Exchange code for short-lived token
    const shortLivedRes = await igClient.exchangeCodeForShortLivedToken(code, redirectUri);
    
    // 2. Exchange short-lived token for long-lived token
    const longLivedRes = await igClient.exchangeForLongLivedToken(shortLivedRes.access_token);
    const longLivedToken = longLivedRes.access_token;
    
    // Calculate expiry date if provided (usually ~60 days)
    let expiresAt: Date | undefined;
    if (longLivedRes.expires_in) {
      expiresAt = new Date(Date.now() + longLivedRes.expires_in * 1000);
    }

    // 3. Fetch IG business profile
    const profile = await igClient.getInstagramBusinessProfile(longLivedToken);

    // 3.5. Explicitly subscribe this Instagram account to Webhooks
    try {
      await igClient.subscribeAppToWebhooks(longLivedToken, profile.igBusinessAccountId);
    } catch (subErr) {
      console.warn('Note on subscribing app to webhooks:', subErr);
    }

    // 4. Upsert into database using service client
    const supabaseService = createServiceClient();
    
    const { error: dbError } = await supabaseService
      .from('instagram_accounts')
      .upsert({
        user_id: user.id,
        ig_business_account_id: profile.igBusinessAccountId,
        access_token: longLivedToken,
        token_expires_at: expiresAt?.toISOString() || null,
        connection_status: 'connected',
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,ig_business_account_id'
      });

    if (dbError) {
      console.error('DB Upsert Error:', dbError);
      return NextResponse.redirect(`${origin}/dashboard?error=db_save_failed`);
    }

    return NextResponse.redirect(`${origin}/dashboard?success=instagram_connected`);

  } catch (err: unknown) {
    console.error('Instagram OAuth Error:', err);
    
    // Map known errors to specific query params
    const errorMessage = err instanceof Error ? err.message : String(err);
    if (errorMessage.includes('No Facebook Pages linked')) {
      return NextResponse.redirect(`${origin}/dashboard?error=no_page_linked`);
    } else if (errorMessage.includes('No Instagram Professional account')) {
      return NextResponse.redirect(`${origin}/dashboard?error=not_professional`);
    }

    return NextResponse.redirect(`${origin}/dashboard?error=oauth_failed`);
  }
}

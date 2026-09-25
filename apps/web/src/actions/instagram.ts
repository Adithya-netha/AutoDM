'use server';

import { createNextServerClient } from '@AutoDM/db';
import { getStaticAppOrigin } from '@/lib/safe-url';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import crypto from 'crypto';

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

export async function disconnectInstagramAccount(): Promise<{ success?: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const { purgeUserDataByUserId } = await import('@/lib/data-deletion');
    const { revalidatePath } = await import('next/cache');
    await purgeUserDataByUserId(user.id);
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    console.error('Failed to disconnect Instagram account:', err);
    return { error: 'Failed to disconnect account. Please try again.' };
  }
}


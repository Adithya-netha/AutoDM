'use server';

import { createNextServerClient } from '@AutoDM/db';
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
  const apiVersion = process.env.INSTAGRAM_API_VERSION || 'v26.0';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!clientId || !appUrl) {
    throw new Error('META_APP_ID or NEXT_PUBLIC_APP_URL is not configured');
  }

  // Generate a random state string for CSRF protection
  const state = crypto.randomBytes(16).toString('hex');
  
  // Store the state in an HttpOnly cookie to verify it in the callback
  cookieStore.set('ig_oauth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 10, // 10 minutes expiry
  });

  const redirectUri = `${appUrl}/api/auth/instagram/callback`;
  const scopes = [
    'instagram_business_basic',
    'instagram_business_manage_messages',
    'instagram_business_manage_comments',
    'instagram_business_content_publish',
    'instagram_business_manage_insights'
  ].join(',');

  const authUrl = `https://www.instagram.com/oauth/authorize?force_reauth=true&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&scope=${encodeURIComponent(scopes)}&response_type=code`;

  redirect(authUrl);
}

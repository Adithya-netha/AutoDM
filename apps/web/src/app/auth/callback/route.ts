import { createNextServerClient } from '@AutoDM/db';
import { type EmailOtpType } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createLogger } from '@AutoDM/shared';

const log = createLogger('Web.AuthCallback');

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;

  // Sanitize next redirect parameter to prevent open redirect
  const rawNext = searchParams.get('next') ?? '/dashboard';
  const next =
    rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\')
      ? rawNext
      : '/dashboard';

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  // 1. Handle token_hash verification (direct Supabase OTP / verify link)
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      log.info('Successfully verified OTP token_hash', { type, next });
      return NextResponse.redirect(`${appUrl}${next}`);
    } else {
      log.warn('Failed to verify OTP token_hash', { type, error: error.message });
    }
  }

  // 2. Handle PKCE authorization code exchange
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      log.info('Successfully exchanged PKCE code for session', { next });
      return NextResponse.redirect(`${appUrl}${next}`);
    } else {
      log.warn('Failed to exchange PKCE code for session', { error: error.message });
    }
  }

  // Fallback: return the user to login with error
  log.warn('Auth callback rejected — missing or invalid code/token_hash', {
    hasCode: !!code,
    hasTokenHash: !!token_hash,
    type,
  });
  return NextResponse.redirect(`${appUrl}/login?error=auth-callback-failed`);
}

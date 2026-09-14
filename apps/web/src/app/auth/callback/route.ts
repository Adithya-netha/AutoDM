import { createNextServerClient } from '@AutoDM/db';
import { type EmailOtpType } from '@supabase/supabase-js';
import { getSafeCanonicalUrl, sanitizeRedirectPath } from '@/lib/safe-url';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createLogger } from '@AutoDM/shared';

const log = createLogger('Web.AuthCallback');

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;

  // Sanitize next redirect parameter to prevent open redirect
  const next = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');

  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  // Handle OAuth provider error returns (e.g. user cancelled Google OAuth consent)
  const errorParam = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');
  if (errorParam) {
    log.warn('OAuth provider error received during auth callback', { error: errorParam, errorDescription });
    return NextResponse.redirect(getSafeCanonicalUrl('/login?error=oauth-failed', request));
  }

  // Reject signup/magiclink verification attempts — signup email verification is strictly via in-app 6-digit OTP
  if (type === 'signup' || type === 'magiclink') {
    log.warn('Magic link verification attempt rejected — account verification requires 6-digit OTP in the app', { type });
    return NextResponse.redirect(getSafeCanonicalUrl('/login?error=otp-required', request));
  }

  // 1. Handle token_hash verification (strictly for password recovery)
  if (token_hash && type === 'recovery') {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'recovery' });
    if (!error) {
      log.info('Successfully verified recovery token_hash for password reset', { next });
      return NextResponse.redirect(getSafeCanonicalUrl(next, request));
    } else {
      log.warn('Failed to verify recovery token_hash', { error: error.message });
    }
  }

  // 2. Handle PKCE authorization code exchange
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      log.info('Successfully exchanged PKCE code for session', { next });
      return NextResponse.redirect(getSafeCanonicalUrl(next, request));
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
  return NextResponse.redirect(getSafeCanonicalUrl('/login?error=auth-callback-failed', request));
}

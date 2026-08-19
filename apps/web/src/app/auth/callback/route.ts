import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  
  // Sanitize next redirect parameter to prevent open redirect
  const rawNext = searchParams.get('next') ?? '/dashboard';
  const next =
    rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\')
      ? rawNext
      : '/dashboard';

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  if (code) {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);
    
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (!error) {
      return NextResponse.redirect(`${appUrl}${next}`);
    }
  }

  // return the user to login with error
  return NextResponse.redirect(`${appUrl}/login?error=auth-callback-failed`);
}


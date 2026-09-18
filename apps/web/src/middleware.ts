import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Parameters<typeof supabaseResponse.cookies.set>[2] }[]) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Refresh session if expired - required for Server Components
  // https://supabase.com/docs/guides/auth/server-side/nextjs
  // getUser() throws (or returns an error) when the refresh token in
  // cookies is expired/revoked/unknown -> treat as logged-out instead of
  // crashing middleware (which surfaces as
  // "AuthApiError: Invalid Refresh Token: Refresh Token Not Found").
  let user = null;
  let staleRefreshToken = false;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      const code = (error as { code?: string })?.code ?? '';
      const msg = (error as { message?: string })?.message ?? '';
      if (code === 'refresh_token_not_found' || msg.includes('Refresh Token')) {
        staleRefreshToken = true;
      }
      user = null;
    } else {
      user = data.user;
    }
  } catch {
    staleRefreshToken = true;
    user = null;
  }

  const forwardSessionCookies = (target: NextResponse) => {
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      target.cookies.set(cookie.name, cookie.value, cookie);
    });
    // Drop dead Supabase auth cookies so the browser stops resending an
    // unknown refresh token (and stops spamming this error on every hit).
    // Skip on /auth/* so the OAuth callback/code-exchange is never disturbed.
    if (staleRefreshToken && !request.nextUrl.pathname.startsWith('/auth/')) {
      request.cookies
        .getAll()
        .filter((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))
        .forEach((c) => {
          target.cookies.delete(c.name);
          request.cookies.delete(c.name);
        });
    }
    return target;
  };

  // Only perform page route redirects on standard GET page navigations.
  // Server Actions (POST requests) manage their own redirects and responses.
  if (request.method === 'GET') {
    // Protect dashboard and admin routes: redirect unauthenticated users to login
    if ((request.nextUrl.pathname.startsWith('/dashboard') || request.nextUrl.pathname.startsWith('/admin')) && !user) {
      const loginUrl = new URL('/login', request.nextUrl.origin);
      // Cleanly pack destination path and query into ?next= to prevent leaking error params
      loginUrl.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
      return forwardSessionCookies(NextResponse.redirect(loginUrl));
    }

    // Redirect logged-in users away from the login page to their destination or dashboard
    if (request.nextUrl.pathname === '/login' && user) {
      const rawNext = request.nextUrl.searchParams.get('next');
      const safeNext =
        rawNext &&
        rawNext.startsWith('/') &&
        !rawNext.startsWith('//') &&
        !rawNext.includes('\\') &&
        !/[\r\n\0]/.test(rawNext)
          ? rawNext
          : '/dashboard';

      // Safely construct destination URL so query strings (e.g. ?tab=...) are not %3F encoded in pathname
      const destinationUrl = new URL(safeNext, request.nextUrl.origin);
      return forwardSessionCookies(NextResponse.redirect(destinationUrl));
    }
  }

  return forwardSessionCookies(supabaseResponse);
}

export const config = {
  // Only run session refresh / route protection where it matters.
  // Running getUser() on every request (landing page, marketing, API
  // routes) costs a Supabase Auth network roundtrip per hit.
  // /admin is layout-guarded; matching it here keeps the session fresh.
  matcher: ['/dashboard/:path*', '/admin/:path*', '/login', '/auth/:path*'],
};

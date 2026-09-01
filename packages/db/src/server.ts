// packages/db/src/server.ts
// Server-side Supabase client factories for Next.js App Router.
//
// RULES:
//   - createNextServerClient: anon key + cookie session via @supabase/ssr.
//     Use in Server Components, Route Handlers, Server Actions.
//   - createServiceClient: service role key. ONLY for:
//       * apps/webhook-worker
//       * apps/queue-consumer
//       * OAuth callback token write (/api/auth/instagram/callback)
//       * Dodo webhook handler (/api/webhooks/dodo)
//     NEVER import into Client Components or pass to the browser.

import { createServerClient as createSupabaseServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types.js";

// We use a lazy import approach for Next.js cookies() to avoid
// importing 'next/headers' in non-Next contexts (workers, etc.).
// Call createNextServerClient only from Next.js Route Handlers or
// Server Components where the cookies() API is available.

type CookieStore = {
  get(name: string): { value: string } | undefined;
  set(
    name: string,
    value: string,
    options?: Record<string, unknown>,
  ): void;
};

/**
 * Creates a Supabase server client bound to a Next.js cookie store.
 * Use inside Server Components, Server Actions, and Route Handlers.
 *
 * @example
 * import { cookies } from "next/headers";
 * const cookieStore = await cookies();
 * const supabase = createNextServerClient(cookieStore);
 *
 * Environment variables required:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 */
export function createNextServerClient(
  cookieStore: CookieStore,
): ReturnType<typeof createServiceClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "[AutoDM/db] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  return createSupabaseServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        // @supabase/ssr calls getAll(); we adapt from the Next.js ReadonlyRequestCookies API
        // by wrapping the get(name) interface.
        // Note: this uses a compatibility shim — for production use, pass the cookie
        // store directly if @supabase/ssr's version matches Next.js ReadonlyRequestCookies.
        return (cookieStore as unknown as { getAll(): { name: string; value: string }[] }).getAll?.() ?? [];
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            (cookieStore as unknown as { set(name: string, value: string, options?: Record<string, unknown>): void }).set(name, value, options);
          });
        } catch {
          // setAll may throw in Server Components (read-only context).
          // This is expected and safe to ignore — session refresh is
          // handled by the Route Handler middleware.
        }
      },
    },
  }) as unknown as ReturnType<typeof createServiceClient>;
}

/**
 * Creates a Supabase service role client that bypasses RLS.
 *
 * ⚠️  DANGER — service role key has full DB access.
 * Import ONLY in:
 *   - apps/webhook-worker
 *   - apps/queue-consumer
 *   - /api/auth/instagram/callback route handler
 *   - /api/webhooks/dodo route handler
 *
 * NEVER use in Client Components or export to the browser.
 *
 * Environment variables required:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "[AutoDM/db] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
    );
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      // Service role clients should not persist sessions or auto-refresh tokens.
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// packages/db/src/client.ts
// Browser Supabase client factory.
// Spec reference: §6.4 (client 1 — browser client)
//
// Usage: Client Components, browser-side data fetching.
// Uses the public anon key + user session cookie managed by Supabase.
// NEVER import the service role key in this file.

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types.js";

/**
 * Creates a Supabase browser client using the public anon key.
 * Safe for use in Client Components.
 *
 * Environment variables required (NEXT_PUBLIC_* available in browser):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 */
export function createBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "[AutoDM/db] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  return createClient<Database>(url, anonKey);
}

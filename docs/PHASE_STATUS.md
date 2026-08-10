# Phase Status Tracking

This document serves as the single source of truth for the current state of the AutoDM project across AI sessions.

## Phase 1 (Completed)

### Summary of Completed Work
- **What changed:** Initialized the pnpm workspace monorepo. Scaffolded `apps/web` (Next.js 16), `apps/webhook-worker` (Cloudflare worker), `apps/queue-consumer` (Cloudflare worker), and the internal packages `@AutoDM/shared` and `@AutoDM/db`. Added global configurations (TypeScript, Prettier, ESLint)
- **Why:** To establish a robust foundation and enforce strict boundaries across applications before adding any business logic.
- **Verification:** All dependencies installed successfully, and the workspace passes type checking (`pnpm typecheck`).

---

## Phase 2 (Completed)

### Summary of Completed Work

- **What changed:**
  - Wrote the full Supabase SQL migration (`supabase/migrations/20260731000000_init.sql`) containing:
    - All 7 tables: `users`, `instagram_accounts`, `campaigns`, `message_log`, `subscriptions`, `webhook_events`, `dead_letters`
    - All indexes from the spec
    - `handle_new_user()` trigger function + `on_auth_user_created` trigger (auto-creates user + free subscription on signup)
    - RLS enabled on all 7 tables with all 12 policies from §6.2
    - `pgcrypto` extension
  - Implemented `packages/db` client factories:
    - `createBrowserClient()` — anon key + session, for Client Components
    - `createNextServerClient(cookieStore)` — cookie-based session via `@supabase/ssr`, for Server Components / Route Handlers
    - `createServiceClient()` — service role bypass, for workers and privileged routes only
  - Wrote `packages/db/src/types.ts` — hand-maintained TypeScript types for all 7 tables (Row, Insert, Update shapes) + the `Database` interface for typed Supabase clients. `access_token` is marked `@serviceRoleOnly`.
  - Implemented all `packages/shared` modules:
    - `types.ts` — status enums, `SendQueueMessage` contract (§5.4), `CreateCampaignInput` DTO
    - `plans.ts` — `PLANS` constant, `isProActive()`, `getEffectivePlan()` (§5.6)
    - `keyword.ts` — `commentMatchesKeyword()` (§5.5)
    - `crypto-compare.ts` — `verifyHmacSha256()` using `crypto.subtle`, constant-time compare
  - Added `@supabase/supabase-js` + `@supabase/ssr` to `packages/db` dependencies
  - `pnpm typecheck` passes clean across all 5 packages

- **Why:** To establish the complete data layer before any business logic (OAuth, webhooks, billing) is written. RLS correctness is validated before any user-facing query is possible.

- **Verification:** `pnpm typecheck` ✅ — all 5 packages (packages/db, packages/shared, apps/web, apps/webhook-worker, apps/queue-consumer) pass with zero errors.

### Manual Work Completed
- [x] **Link Supabase project** — `supabase link` completed.
- [x] **Apply the migration** — `supabase db push` applied `20260731000000_init.sql`.
- [x] **Verify tables exist** — all 7 tables confirmed in Supabase.
- [x] **Verify trigger** — test user created; `public.users` + `public.subscriptions` rows auto-created. ✅
- [x] **Verify RLS** — in the SQL Editor, run as an authenticated user JWT and confirm you cannot read another user's campaigns. Or use Supabase's built-in RLS policy tester.
- [x] **Regenerate types from live DB** — `supabase gen types typescript --linked > packages/db/src/types.ts` run; `index.ts` updated to match generated shape; `pnpm typecheck` ✅

---

## Phase 3 (Completed)

### Summary of Completed Work

- **What changed:**
  - Implemented the complete Instagram API client (`packages/shared/src/instagram-client.ts`) for token exchange and profile fetching.
  - Set up Supabase Auth Magic Link login early (brought forward from Phase 6) with `apps/web/src/middleware.ts`, `/login`, and `/auth/callback` to establish a `user_id` session required for linking IG accounts.
  - Implemented the Meta OAuth flow: 
    - Server action `startInstagramConnect` to generate the Auth URL with CSRF protection.
    - API route `/api/auth/instagram/callback` to exchange tokens, fetch profile, and upsert securely into `instagram_accounts` via Service Role.
  - Built a basic `/dashboard` with an `InstagramConnection` component to show current status (Connected, Needs Reconnect) and handle error toasts.
  - Updated `AGENTS.md` to document the architectural deviation regarding authentication.

- **Why:** To allow users to securely connect their Instagram Professional accounts to their profile, storing the required long-lived token server-side for future webhook execution. The Auth flow was built now to avoid writing complex dummy user workarounds that would need refactoring.

- **Verification:** `pnpm typecheck` ✅ passes.

### Manual Work Completed
- [x] **Configure Meta App** — Facebook Login for Business product added, redirect URIs set, and permissions requested.
- [x] **Set `.env.local`** — `META_APP_ID`, `META_APP_SECRET`, and `INSTAGRAM_API_VERSION` configured.
- [x] **Test Login & OAuth** — Successfully logged in via Magic Link and connected Instagram test account. Token is saved in Supabase.

---

## Phase 4 (Completed)

### Summary of Completed Work
- **What changed:**
  - Implemented the Meta webhook handler in `apps/webhook-worker/src/index.ts`.
  - Added robust HMAC signature verification in `verify-signature.ts` using `crypto.subtle` to prevent untrusted requests.
  - Implemented `parse-comment.ts` to safely parse Meta JSON payloads.
  - Implemented `match-campaigns.ts` which uses the Supabase service role client to insert `webhook_events` (for idempotency), query active campaigns by keyword, and enqueue `SendQueueMessage`s to `SEND_QUEUE`.
  - Wrote unit tests for signature verification and comment parsing (`verify-signature.test.ts`, `parse-comment.test.ts`), which pass successfully via Vitest.
  - Updated `apps/webhook-worker/package.json` to include the test script and copied the root `.env` to `apps/webhook-worker/.dev.vars` so local execution has access to secrets.
- **Why:** To process incoming Instagram comments securely (rejecting unauthorized requests), idempotently (ignoring duplicates), and asynchronously (enqueueing to Cloudflare Queue instead of blocking the webhook request).
- **Verification:** Unit tests for HMAC validation and JSON parsing pass successfully.

### Manual Work Completed
- [x] Paste the `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env` (the AI copied this to `.dev.vars` for the worker).
- [x] Determine how to route traffic: **We deployed the real worker directly to Cloudflare on a custom domain.**
- [x] Set the callback URL in Meta Webhooks to `https://webhooks.dropautopilot.com` and successfully subscribed to `comments`. Tested and verified that the worker responds with `Ok`.

---

## Next Up: Phase 5 — Queue consumer + throttles (Next Session)

**Status:** Ready to begin!

**Human prerequisites before Phase 5 can start:**
- [ ] Skim Meta messaging rate limits for current version.
- [ ] Ensure the Cloudflare Queue (`autodm-send-queue`) and DLQ (`autodm-send-dlq`) exist on your Cloudflare account, or can be created locally via `wrangler` if testing locally.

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
- [x] Webhook noise filter optimization: Unsubscribed `messages` from the Facebook Page webhook subscription and configured the worker to gracefully ignore rogue non-matching signatures with a 200 response to eliminate Meta retry storms.

---

## Phase 5 (Completed)

### Summary of Completed Work
- **What changed:**
  - Implemented the queue consumer worker in `apps/queue-consumer/src/index.ts` to process incoming comments asynchronously.
  - Implemented rate limiting in `throttle.ts` using `@upstash/ratelimit` to protect against spam (per commenter) and Meta account bans (per IG account).
  - Implemented `process-message.ts` which performs idempotency checks, fetches campaigns and subscription tiers, applies rate limits, and sends Private Replies using the Meta Graph API via the `instagram-client.ts`.
  - Created `dead-letter.ts` as a DLQ (Dead Letter Queue) consumer to write exhausted queue messages to the `dead_letters` Supabase table for observability.
  - Added integration test coverage for the queue processor logic in `process-message.test.ts` mocking Upstash and Supabase interactions.
- **Why:** To safely and asynchronously send Instagram Private Replies without hitting API rate limits or spamming users, handling all edge cases (missing campaigns, unpaid tier limits) gracefully.
- **Verification:** Unit tests pass (`pnpm test`), and the workspace typechecks cleanly across all packages.

### Manual Work Completed
- [x] Copied `.dev.vars` with Upstash configuration.
- [x] Confirmed Cloudflare Queues (`autodm-send-queue` and `autodm-send-dlq`) exist.
- [x] Skimmed Meta rate limits.
- [x] Deployed `queue-consumer` to Cloudflare (`wrangler deploy`).

---

## Phase 6 (Completed)

### Summary of Completed Work

- **What changed:**
  - Implemented the complete creator dashboard UI in `apps/web/src/app/dashboard/page.tsx` with:
    - Plan & Usage Quota Summary Cards (Free vs Pro badge, campaign capacity meter, monthly send quota meter).
    - Instagram Connection Card with status badge, token expiration warning (< 7 days), and reconnect button.
    - Active Campaigns management grid with live sent message counters from `message_log`, trigger keyword badges, and post preview thumbnails.
    - Interactive Campaign list component (`CampaignList.tsx`) with optimistic pause/resume status toggling and deletion confirmation modal.
  - Implemented the Campaign Builder at `apps/web/src/app/dashboard/new`:
    - Visual Instagram post/reel thumbnail picker (`CampaignBuilder.tsx`) with a manual post ID toggle fallback.
    - Keyword input with tag formatting and case-insensitive matching explanation.
    - Automated DM reply textarea with character counter (up to 1,000 chars) and optional link field.
    - Live Instagram Direct Message smartphone mockup preview updating in real time as the creator types.
    - Free tier campaign limit pre-checks and server-side media pre-fetching.
  - Created server actions in `apps/web/src/app/actions/campaigns.ts`:
    - `getRecentMedia()`: Securely queries user's Instagram access token via service role on the server and fetches recent posts/reels.
    - `createCampaign(input)`: Validates inputs, enforces plan limits (1 campaign max for Free tier), and inserts into `campaigns`.
    - `toggleCampaignStatus()` and `deleteCampaign()`: Updates/deletes campaigns scoped to `auth.uid()`.
  - Updated `packages/shared/src/instagram-client.ts` to include `media_url` and `timestamp` fields so image posts render previews correctly.
  - Created reusable UI components: `Navbar.tsx`, `ToastHandler.tsx`, and `icons.tsx` (pure SVG inline library).
  - Modernized the Landing Page (`apps/web/src/app/page.tsx`) and Login Page (`apps/web/src/app/login/page.tsx`) with a high-converting social media creator aesthetic using pure Tailwind CSS utilities.

- **Why:** To provide creators with a fast (< 60s), intuitive, mobile-first interface for managing comment-to-DM campaigns, tracking quotas, and visualizing DM automation before launching.

- **Verification:**
  - `pnpm typecheck` ✅ — all workspace packages pass cleanly.
  - `pnpm test` ✅ — all unit test suites pass cleanly.
  - Real end-to-end Instagram DM comments verified and tested live on Instagram.

### Manual Work Completed
- [x] Run local dev server (`pnpm dev`) and sign in via Magic Link.
- [x] Verify `/dashboard` loads with creator theme, showing Instagram connection status, plan badge, and quota cards.
- [x] Create campaign on `/dashboard/new`.
- [x] Test live DM phone mockup preview.
- [x] Test pausing/resuming and deleting campaign from dashboard.
- [x] Test live comment on Instagram reel and receive automated DM.

---

## Phase 7 (On Hold / Next Up when ready)

**Status:** Ready to start when you give the signal.

**Prerequisites when ready:**
- Dodo Payments test API keys (`DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`).
- Dodo Product ID for Pro Plan ($9/month) set in `DODO_PAYMENTS_PRO_PRODUCT_ID`.


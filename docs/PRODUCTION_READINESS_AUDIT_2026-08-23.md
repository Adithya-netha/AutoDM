# Production Readiness Audit — 2026-08-23

Full-stack review of AutoDM (web dashboard, webhook worker, queue consumer,
shared/db packages, Supabase migrations, Docker/CI). This document records what
was found, what was fixed, and the operational follow-ups required to ship.

Verification status after fixes: `pnpm -r typecheck` ✅ · `pnpm -r test` ✅
(35 tests) · `pnpm -r lint` ✅ (pre-existing warnings only) · `pnpm -r build` ✅.

---

## 1. Bugs fixed

### 1.1 Dead-letter queue could never fire (queue-consumer) — HIGH
The SEND_QUEUE worker never configured BullMQ retry options, so every job ran
with the default single attempt. The dead-letter handler checked
`job.attemptsMade >= 5`, which is unreachable on a 1-attempt job — any genuine
failure (DB/Redis/network error thrown out of `processMessage`) was dropped
without a `dead_letters` row.
**Fix:** retry policy now travels with each job (`attempts` + exponential
backoff set by the producer in `match-campaigns.ts`, env-tunable via
`QUEUE_MAX_ATTEMPTS`, default 6). The consumer writes to `dead_letters`
exactly when the final attempt fails (`attemptsMade === attempts - 1`,
verified against BullMQ v5 source semantics).
Note: jobs delayed with `DelayedError` (Meta rate limits / throttles) do not
consume attempts — unchanged behaviour.

### 1.2 Silent DB constraint violation on OAuth reconnect (web callback) — HIGH
`connection_status` had a CHECK constraint allowing only
(`connected`,`needs_reconnect`,`expired`), but the OAuth callback marks a
user's *other* accounts as `disconnected`. That UPDATE failed silently (the
error was never checked), so stale accounts stayed `connected`.
**Fix:** new migration `20260824000000_ig_status_and_data_deletion.sql`
extends the CHECK; `'disconnected'` added to `InstagramConnectionStatus` in
`@AutoDM/shared`; the update's error is now logged; the write in
`process-message.ts` hard-error path also stamps `updated_at`.

### 1.3 Permanent rate-limit lockout risk (web `rate-limit.ts`) — MEDIUM
`INCR` followed by `EXPIRE` **only when count === 1**: if the TTL write ever
failed, the key lived forever and the user was locked out permanently after N
requests. **Fix:** pipelined `INCR` + `EXPIRE … NX` (mirrors the auth limiter),
so the window TTL is always applied.

### 1.4 OAuth state cookie value never compared (web callback) — MEDIUM
CSRF state was validated for HMAC integrity and user binding, but the cookie
value itself was only checked for *presence* — never compared to the `state`
query param. **Fix:** strict equality check before any processing; cookie is
single-use (deleted immediately after).

### 1.5 Loose media matching in `resolveInstagramPost` (campaigns action) — MEDIUM
`findMediaMatch` fell back to raw substring checks
(`permalink.includes(rawInput)`); short/garbage input such as `"p"` matched the
first permalink containing that letter and created a campaign against the wrong
post. **Fix:** exact media-id match or exact shortcode-to-shortcode comparison
(shortcodes extracted from each permalink).

### 1.6 Unhandled BullMQ `error` events (queue-consumer) — MEDIUM
Workers/Queues are EventEmitters; an unhandled `error` event crashes the
process without context. Added handlers for the send worker, maintenance
worker, and maintenance queue.

### 1.7 Misc correctness
- Webhook GET handshake: challenge echoed as `String(challenge ?? "")` instead
  of literal `"undefined"` on malformed handshakes; rejected verifications are
  now logged.
- Token refresh hard-error classifier previously matched `/token/i` — ANY
  transient error containing the word "token" disconnected the account.
  Now matches code 190 / explicit invalid-expired-revoked token messages /
  permission errors only. Exported + unit tested.
- Next.js route files may only export handlers: `parseSignedRequest` kept
  module-private.

## 2. Meta compliance additions

### 2.1 Data Deletion Request Callback (App Review requirement)
Implemented per Meta's signed_request contract:
`POST /api/webhooks/data-deletion` verifies the HMAC-SHA256 signed_request
(constant-time compare), records the request in the new
`data_deletion_requests` table (RLS enabled, service-role only), and responds
with `{ url, confirmation_code }`. A `/data-deletion?code=…` status page lets
the user track the request. Privacy policy updated with deletion instructions
(section 5). Deployment guide updated: point the app's "Data Deletion Request
Callback URL" at this endpoint in the Meta App Console.

### 2.2 Existing compliance posture (verified, unchanged)
Constant-time webhook signature verification, least-privilege OAuth scopes,
600/hr soft cap under Meta's 750/hr limit, x-app-usage /
x-business-use-case-usage header monitoring with backoff, one-private-reply-per-
comment idempotency, tokens isolated in a service-role-only table, no tokens in
queue payloads or Redis caches.

## 3. Logging standardization

New `createLogger(scope)` in `@AutoDM/shared`: single-line JSON logs
(`{"t","level","scope","msg",…}`) compatible with the Docker json-file driver
and future shippers. Level filtering via `LOG_LEVEL`
(`debug|info|warn|error`, default `info`); `DEBUG_LOGS=true` remains supported
as an alias for debug. Adopted across both workers, the Graph API client,
and web server libs. Raw `console.*` calls are gone from worker code paths.

## 4. Configuration moved to .env

| Variable | Default | Purpose |
| --- | --- | --- |
| `LOG_LEVEL` | `info` | Structured logger threshold |
| `QUEUE_MAX_ATTEMPTS` | `6` | Send-job retries before dead-lettering |
| `HEALTH_PORT` | `3002` | queue-consumer health endpoint (0 disables) |
| `MATCHING_MAX_CONCURRENT` | `100` | Webhook-worker in-flight matching cap |
| `CACHE_TTL_SECONDS` | `300` | Campaign/account/subscription cache TTL |
| `MEDIA_CACHE_TTL_SECONDS` | `120` | Dashboard first-page media cache TTL |
| `GRAPH_API_TIMEOUT_MS` | `25000` | Per-call Graph API timeout |

All documented with defaults in `.env.example`.

## 5. Operational improvements

- **Health endpoints:** queue-consumer now serves `/health`
  (worker running state + uptime) on `HEALTH_PORT`; compose healthchecks added
  for webhook-worker and queue-consumer (busybox `wget`), so orchestrators can
  restart hung workers.
- **Redis healthcheck** no longer passes the password as a CLI argument;
  it uses `REDISCLI_AUTH` expanded inside the container at runtime.
- **CI/CD:** unchanged; pipeline runs typecheck/test/build before GHCR push.

## 6. Frontend ↔ Backend sync verification (pass 2)

Every server-action call site, redirect code, and prop contract was checked
against the backend. Result: **all functional paths are in sync**.

Verified in-sync:
- `signInWithPassword` / `signUpWithPassword` return shapes ↔ login form handling.
- `getRecentMedia` / `getRecentMediaPage` / `resolveInstagramPost` /
  `createCampaign` argument + result shapes ↔ CampaignBuilder.
- `toggleCampaignStatus` / `deleteCampaign` optimistic-update flow ↔ CampaignList.
- Toast codes produced by the backend (`success=instagram_connected`,
  `error=denied|not_professional|no_page_linked|missing_params|invalid_state|
  db_save_failed|oauth_failed`) ↔ ToastHandler map; login-page query errors
  (`auth-callback-failed`, `unauthorized`) ↔ its local map.
- Connection-status states (incl. new `disconnected`) ↔ UI badges.
- Middleware matcher covers exactly `/dashboard/*`, `/login`, `/auth/*`;
  webhook + data-deletion routes intentionally public.
- All 30 icon exports and all landing components are referenced.

Desyncs fixed in this pass:
1. **Duplicate error messaging** — InstagramConnection rendered its own copy of
   every OAuth error banner on top of the global ToastHandler. The local map +
   banner were removed; ToastHandler is the single feedback channel.
2. **Dead `?checkout=` branches** in ToastHandler — no code anywhere produces
   that param (Dodo checkout is not wired). Removed; restore when billing ships.
3. **Hardcoded pricing/limits** ("$9/mo", "1 campaign • 100 DMs") in dashboard
   copy now derive from `PLANS` so a price change can't desync the UI.
4. Signup success copy no longer promises an immediate login (Supabase email
   confirmation may be required).
5. `.env.example` claims corrected (password auth, not magic links; Dodo vars
   explicitly marked as reserved/unwired).

Documented divergences (intentional, left as-is):
- **`webhook_events` table has no writers** — dedup is Redis-only
  (`seen:comment:*`). Table kept as a future audit ledger; do not add hot-path
  writes without revisiting the ingestion latency budget.
- **`message_log.status='sent'` rows are never written** — sent-counts live in
  Redis and flush via the stats sync; `message_log` carries failures/rate-limit
  outcomes only (unique per comment). Clarified with a comment in
  `process-message.ts`.
- Unused shared type exports (`WebhookSource`, `MessageStatus`,
  `SubscriptionStatus`, `PlanId`, `InstagramConnectionStatus`) are retained as
  domain documentation of DB column values.

## 7. Follow-ups (recommended next)

1. **Run migration `20260824000000`** against production during the deploy
   (after the app cutover; it only relaxes a CHECK + adds a table).
2. **Rotate the Meta app secret** referenced as exposed in the earlier audit
   (`docs/CODE_AUDIT_REPORT.md`) if not already done, and confirm no scripts
   contain secrets (none found in the current tree).
3. **Operator purge job:** `data_deletion_requests` rows reach `pending`;
   wire a scheduled purge of the corresponding Supabase auth user + data (or
   document manual runbook) to close the compliance loop.
4. Consider structured log shipping (e.g. Loki/VictoriaLogs) — output is
   already JSON-ready.
5. The upgrade/checkout flow links to `/dashboard?upgrade=pro` without a real
   checkout backend yet (Dodo keys exist in `.env.example`) — wiring payments
   end-to-end is the biggest remaining product gap.

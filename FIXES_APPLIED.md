# AutoDM — Fixes Applied in This Session

Date: 2026-09-03
Scope: security, payment correctness, reliability, VPS production readiness.
Pre-existing uncommitted UI changes (landing, tailwind, login, etc.) were left untouched.

Verification after fixes:
- `pnpm --filter @AutoDM/db build` — pass
- `pnpm --filter @AutoDM/{db,queue-consumer,webhook-worker,web} typecheck` — pass
- `pnpm --filter @AutoDM/queue-consumer test` — 22/22 pass
- `pnpm --filter @AutoDM/web test` — 4/4 pass
- `docker compose -f docker-compose.yml config` — OK
- `docker compose -f docker-compose.prod.yml config` — OK (warns only if `GHCR_REPO_OWNER` unset)

---

## 1. Cashfree webhook replay protection — fail closed

File: `apps/webhook-worker/src/verify-cashfree-signature.ts`

What changed:
- Old: if `timestamp` was missing/non-numeric, the 5-minute freshness check was silently skipped.
- New: missing/non-numeric/non-positive timestamps are rejected (`return false`).

Effect:
- Attacker can no longer replay an old signed webhook with a stripped/malformed `x-webhook-timestamp` header.
- Legit Cashfree deliveries always send numeric timestamps, so no behavior change for valid traffic.

Why necessary:
- Replay = double fulfillment / subscription extension attacks. Fail-closed is the only safe default for payment webhooks.

---

## 2. Webhook worker hardening

File: `apps/webhook-worker/src/index.ts`

What changed:
- `PORT` and `WEBHOOK_WORKER_PORT` unified: `Number(PORT || WEBHOOK_WORKER_PORT || 3001)`. Previously compose healthcheck used `WEBHOOK_WORKER_PORT` which the app ignored.
- `REDIS_URL` missing in production now exits (`process.exit(1)`) instead of silently falling back to `redis://localhost:6379`.
- Missing `CASHFREE_SECRET_KEY` logs a loud warning at boot (Meta path stays alive).
- `hub.verify_token` compare changed from `===` to `timingSafeEqual`.
- Backpressure loop bounded to ~5s, then returns `503 Busy` instead of holding the connection forever (slowloris protection).
- `/health` now pings Redis (`OK` vs `503 REDIS_DOWN`).
- `paymentQueue.add` now uses `jobId: cashfree-${paymentId}`, `attempts: 6`, exponential 30s backoff, `removeOnComplete/Fail` caps, and sanitizes `amount` (finite, 0–10M) and `currency` (`/^[A-Z]{3}$/` else `INR`).

Effect:
- No silent insecure Redis downgrade in prod.
- Transient DB failures no longer lose paid orders — BullMQ retries deterministically without duplicates.
- Healthchecks no longer report healthy when Redis is down.
- Malformed webhook money values cannot poison fulfillment.

Why necessary:
- Single-attempt payment jobs = lost revenue on any transient DB blip. Unbounded request holds = Meta timeouts / connection exhaustion.

---

## 3. Subscription fulfillment correctness

File: `packages/db/src/fulfillment.ts`

What changed:
- Idempotency scoped to `(source, external_id)` — matches DB `UNIQUE(source, external_id)`. Was `external_id` only, so Cashfree `pay_X` could collide with Dodo `pay_X`.
- `paymentTime` clamped to `[now-24h, now+5m]`; invalid dates fall back to `now`. Active subs still extend additively from `renews_at`.
- `payment_transactions.insert` now stores `payment_method` + `raw_payload` (columns existed since `20260901000000` migration but were omitted).
- New optional params: `paymentMethod`, `rawPayload`.

Effect:
- No cross-provider false `alreadyFulfilled`.
- Forged/backdated `event_time` cannot shift `renews_at` arbitrarily.
- Accounting/audit trail is complete for disputes/chargebacks.

Why necessary:
- Money path must be idempotent on the exact DB key and must not trust provider timestamps blindly.

---

## 4. Yearly billing detection — strict prefix

Files: `apps/queue-consumer/src/process-payment.ts`, `apps/web/src/app/dashboard/page.tsx`

What changed:
- Old: `orderId.includes("_yr_")` plus raw amount thresholds.
- New: authoritative `/^cf_yr_/` (server-generated `cf_{yr|mo}_…` in `create-order`); `rawPayload.billing_cycle === "yearly"` honored; amount thresholds only as legacy fallback when prefix is not `cf_mo_`.

Effect:
- A crafted order ID containing `_yr_` elsewhere no longer upgrades 30d → 365d.
- Price changes do not silently reclassify billing cycles.

Why necessary:
- Billing duration must derive from server-generated IDs, not substring matching.

---

## 5. Payment IDOR — exact ownership

Files: `apps/web/src/app/api/payments/verify-order/route.ts`, `apps/web/src/app/dashboard/page.tsx`

What changed:
- Old: `targetId.includes(user.id.slice(0,8))`.
- New: exact `^cf_(mo|yr)_{8charPrefix}_\d+$` plus exact `customer_details.customer_id === user.id` binding from Cashfree API. Mismatch returns 403 and (dashboard) refuses fulfillment.

Effect:
- User A cannot verify/fulfill User B's link by guessing a substring.
- Cashfree is the source of truth for ownership, not URL text.

Why necessary:
- `includes()` on an 8-char prefix is brute-forceable and semantically wrong for ownership.

---

## 6. Cache eviction — delete only real keys

Files: `apps/queue-consumer/src/process-payment.ts`, `apps/web/src/app/dashboard/page.tsx`

What changed:
- Removed `sub:user:*` and `user:*:plan` deletes. Only `cache:subscription:*` is ever written (`process-message.ts:145`).

Effect:
- No noisy deletes of non-existent keys; no false confidence that stale plan data was cleared.

Why necessary:
- Dead keys mask real stale-cache bugs (`cache:campaign_by_id`, `cache:ig_account` are handled elsewhere).

---

## 7. Checkout safety

File: `apps/web/src/components/payments/CheckoutModal.tsx`

What changed:
- `paymentUrl` now validated: `https:` + hostname allowlist (`*.cashfree.com`, `*.cashfree.in`, self) before `window.location.href`.
- `autodm_tz` cookie adds `Secure` on HTTPS.

Effect:
- Compromised/malicious API response cannot bounce users to phishing domains.
- Timezone cookie is not sent over plain HTTP when the site is HTTPS.

Why necessary:
- Open redirects from payment flows are high-severity phishing primitives.

---

## 8. Auth log privacy

File: `apps/web/src/app/actions/auth.ts`

What changed:
- Removed `${cleanEmail}` from 4 `console.log/warn` lines (sign-in, signup, resend, password reset).

Effect:
- Emails no longer land in plaintext server logs / log shippers.

Why necessary:
- PII minimization; logs are often retained longer and viewed more broadly than DBs.

---

## 9. Payment link creation — no placeholder email

File: `apps/web/src/app/api/payments/create-order/route.ts`

What changed:
- Removed `user.email || "creator@autodm.com"` fallback. Now 400s when email is missing.

Effect:
- Cashfree never receives a fake `creator@autodm.com` receipt address.

Why necessary:
- Placeholder PII breaks receipts, refunds, and audit trails.

---

## 10. Security headers — HSTS

File: `apps/web/next.config.mjs`

What changed:
- Added `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.

Effect:
- Browsers refuse plain-HTTP downgrades even if Caddy/Nginx/Cloudflare TLS is misconfigured.

Why necessary:
- Auth cookies + OAuth codes must never travel over HTTP.

---

## 11. Observability — health + error pages

New: `apps/web/src/app/api/health/route.ts`, `apps/web/src/app/error.tsx`, `apps/web/src/app/not-found.tsx`, `apps/web/src/app/icon.svg`

What changed:
- `GET /api/health` returns `{status:"ok"}`.
- Route error boundary + 404 page + favicon stop blank crashes and `/favicon.ico` 404 noise.
- `queue-consumer` health now reports `paymentWorkerRunning` + `redisOk` with 503 when degraded.

Effect:
- Compose healthchecks and VPS monitors can detect hung workers/Redis instead of reporting false healthy.

Why necessary:
- Without probes, orchestrators cannot restart degraded containers.

---

## 12. Deploy config

Files: `docker-compose.yml`, `docker-compose.prod.yml`, `.dockerignore`, `.env.example`

What changed:
- Added `web.healthcheck` (`wget /api/health`) + `depends_on redis:healthy` in both compose files.
- `.dockerignore` now excludes `*.tsbuildinfo`, `docs/`, `.github/`, `.vscode/`, `supabase/`, `coverage/`, `*.md` (smaller context, no secret-adjacent files in images).
- `.env.example` documents `GHCR_REPO_OWNER`, `IMAGE_TAG`, `WEBHOOK_WORKER_PORT`, `PORT` (previously used by prod compose but undocumented).
- Minor: duplicate ternary in dashboard DMs card collapsed; `console.error` replaced with structured `createLogger`.

Effect:
- Faster builds, correct health-gated startup, operators can pin `IMAGE_TAG=<sha>` for rollbacks.

Why necessary:
- Undocumented prod vars + missing web probe = failed or unmonitored VPS deploys.

---

## 13. Tests updated

File: `apps/queue-consumer/src/__tests__/process-payment.test.ts`

What changed:
- Mocks updated for double `.eq()` chain (source + external_id).
- `del` expectation updated to single `cache:subscription:*` call.
- Yearly test uses fresh `paymentTime` and asserts `renewsAt ≈ paymentTime + 365d` (±60s) instead of a hardcoded 2026 date, matching the new clamp.

Effect:
- Tests encode the new secure behavior instead of the old trusting behavior.

---

## Still required on the VPS (manual, not code)

1. Real `.env` with `https://` app URL, strong `REDIS_PASSWORD`, live Cashfree `PRODUCTION`, Supabase keys. Do not copy local `.env` (contains test secrets).
2. Reverse proxy + TLS (Caddy/Nginx/Cloudflare) in front of `127.0.0.1:3000/3001`; keep 3002 internal.
3. `supabase db push`. Note: `subscriptions` check constraint still only allows `free/pro` — add `enterprise` via migration if you sell it.
4. CI gaps: `deploy.yml` runs tests only, no lint/typecheck/build, no migration step, no `curl /health` smoke gate, prunes rollback images. Add a health gate before considering deploys safe.
5. Accepted trade-offs left as-is: auth/IG limiters fail-open without Redis (availability over lockout); `payment_transactions` relies on `webhook_events` for dedup (no unique constraint); no edge WAF/rate-limit config versioned.

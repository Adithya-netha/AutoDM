# AutoDM — Step-by-Step Implementation Plan

**Purpose:** Fix every security hole, performance bottleneck, correctness bug, lockout/downtime risk, and scale failure identified in:

- `CODE_AUDIT_REPORT.md` (file-by-file audit)
- `AUTODM_SCALE_VERDICT.md` (1 vCPU / 2GB original capacity math)
- `AUTODM_SCALE_VERDICT (1).md` (2 vCores / 4GB RAM / 40GB NVMe — **current target hardware**)

**Target hardware (authoritative):** 2 vCores / 4GB RAM / 40GB NVMe, docker-compose on a single VPS, 500 Mbps burst / **500 GB/month** bandwidth (hard-capped to 10 Mbps after quota). Daily rolling 24h backups.

**Product target:** 1,000+ users, ~2,000 campaigns, ~3M webhook-event spikes. After this plan, that load sits at roughly **4–6× headroom** on the current VPS.

**Governing external limit (do not fight it):** Meta private-reply cap is **750 calls/hour per Instagram professional account**. Soft-cap at **600/hour**. Infra after P1 is already faster than Meta will ever let you send.

---

## How to use this document

1. Execute **Phase 0 the same day you read this.** Secrets in git are already compromised.
2. Phases 1–2 must ship **before real traffic**. Without them the pipeline hangs, drains for days, or blows past Meta/plan quotas.
3. Each step is independently shippable. Do not skip verification.
4. Prefer one PR per numbered step (or a tight group of related steps). Do not mix secret rotation with feature work.
5. **Do not copy secrets from the audit into tickets, chat, or this repo.** Rotate, then treat the old values as public.

### Status legend used in steps

| Field | Meaning |
| :--- | :--- |
| Severity | 🔴 must-fix before traffic · 🟡 correctness/security under load · 🟢 polish |
| Category | Security / Performance / Bug / Lockout-downtime / Scale |
| Files | Exact paths from the audit |
| Risk if skipped | What fails in production |
| Verify | How you know the step is done |

### Capacity snapshot (after this plan)

| Metric | Unfixed today | After this plan (2 vCores / 4GB) |
| :--- | :--- | :--- |
| Send throughput (infra) | ~5 jobs/sec (`concurrency=1`) | ~300–500 msgs/sec (2 replicas × concurrency 50) |
| 3M-event send drain (pessimistic) | ~6.94 days | Meta-paced per account (~2h for a 1,500-comment viral post at 750/hr) |
| Postgres reads per 3M jobs | ~12,000,000 | ~0 on cache hits |
| Redis during stats sync | `KEYS *` freeze 0.5–3s (whole pipeline stalls) | `SPOP` dirty-set, O(1) |
| Connected IG accounts before infra bottleneck | n/a (infra fails first) | ~5,000–7,000 (CPU contention first, then Redis memory) |

---

## Phase 0 — Immediate incident response (same day, before code)

These are not application features. They are already-leaked credentials. Shipping later code on top of unrotated secrets is wasted work.

### Step 0.1 — Rotate Meta App Secret

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Security |
| Files | `apps/web/scripts/check_app_subs.mjs` (source of leak) |
| Risk if skipped | Anyone with repo history can mint `APP_ID\|APP_SECRET`, hijack webhooks, read app metadata, exhaust Graph API quota, or impersonate the app. |

**Do this:**

1. In Meta Developer Console, rotate the App Secret for the AutoDM app.
2. Update `META_APP_SECRET` (and `META_APP_ID` if you also change it) in production, staging, and local `.env` files only — never in source.
3. Confirm webhook subscriptions still verify HMAC with the new secret (`apps/webhook-worker` signature path).
4. Invalidate any cached app-access tokens you generated as `APP_ID|APP_SECRET`.

**Verify:** Old secret rejected by Graph API; new secret verifies inbound webhooks; app still subscribed to comment webhooks.

### Step 0.2 — Rotate Supabase Service Role Key

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Security / Lockout-downtime |
| Files | `apps/web/scripts/upgrade.mjs` (source of leak) |
| Risk if skipped | Service role **bypasses RLS**. Attacker gets full CRUD on users, Instagram access tokens, campaigns, message logs. This is a total-compromise event, not a bug.

**Do this:**

1. In Supabase Project Dashboard → API / secrets: revoke the leaked service role key and issue a new one.
2. Update `SUPABASE_SERVICE_ROLE_KEY` on the VPS, CI, and local `.env`.
3. Restart `web`, `webhook-worker`, and `queue-consumer` so no process still holds the old key.
4. Review Postgres logs / Supabase auth logs around the period the key existed in git.

**Verify:** Old key returns 401; workers still read/write via service role; dashboard still works with anon + user JWT.

### Step 0.3 — Delete the leaking scripts from git (and history plan)

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Security |
| Files | `apps/web/scripts/check_app_subs.mjs`, `apps/web/scripts/upgrade.mjs` |
| Risk if skipped | Rotation is incomplete if the files stay in the default branch. History still contains the secrets — treat git history as public.

**Do this:**

1. Delete both files from the working tree.
2. Commit the deletion immediately.
3. If these ever lived on a public remote, assume secrets are public even after deletion (rotation in 0.1–0.2 is the real fix).
4. Optionally later: `git filter-repo` / BFG to purge history. Do not delay rotation waiting for history rewrite.
5. If you still need a local upgrade tool: a **gitignored** script under `scripts/dev/` that reads `process.env`, takes an explicit `--email`, and requires a typed confirmation. Do not rebuild this in the app repo until Phase 6 admin tooling.

**Verify:** `git grep` for the old key prefixes and Meta secret fragments returns nothing in HEAD (history may still have them).

---

## Phase 1 — Unlock throughput and stop Redis freezes

These five items are **non-negotiable** before real traffic. They are the difference between “works” and “hangs for days / exhausts Postgres / silently drops stats.”

Do **1.1 and 1.2 in the same PR.** Raising concurrency without an atomic rate limiter makes the race *more* likely, not less.

### Step 1.1 — BullMQ concurrency 1 → 50 + dedicated Redis connections

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Performance / Scale / Lockout-downtime |
| Files | `apps/queue-consumer/src/index.ts`, `apps/queue-consumer/src/process-message.ts`, `docker-compose.yml` |
| Risk if skipped | Default concurrency **1** ⇒ ~5 jobs/sec ⇒ **~6.94 days** to drain a 3M spike. Sharing one IORedis client with stats `KEYS`/`GETDEL` delays BullMQ lock renewal → stalled jobs → **duplicate DMs**. |

**Why this works (mechanics, not magic):**

- Concurrency is *not* threads. Each job waits ~200–300ms on Meta. At concurrency 1 the event loop sits idle. At 50, up to 50 Graph calls are in flight. Throughput ≈ `concurrency / latency` ≈ `50 / 0.25s` ≈ **200 jobs/sec per process**.
- This is a software unlock. It does not need more CPU. I/O-bound waits do not consume a core.
- BullMQ needs a **dedicated** connection (`maxRetriesPerRequest: null`) for dequeue + lock heartbeat. Stats must not share it.

**Do this:**

1. Create two IORedis clients in `apps/queue-consumer/src/index.ts`:
   - `bullmqConnection` — only for `Worker` / `Queue`.
   - `statsConnection` — only for dirty-set stats, cache-aside, throttles.
2. Construct the worker as:

```ts
const worker = new Worker("SEND_QUEUE", handler, {
  connection: bullmqConnection,
  concurrency: parseInt(process.env.QUEUE_CONCURRENCY || "50", 10),
  lockDuration: 60_000, // Meta can be slow; default 30s causes stalled reassignment
});
```

3. Pass `statsConnection` into `processMessage` and `createThrottles`. Never pass `bullmqConnection` to application Redis commands.
4. Set `QUEUE_CONCURRENCY=50` in compose (start at 50, not 100 — 100 is the later lever).
5. Subscribe to `worker.on("stalled", ...)` and log/alert. Stalls at concurrency 50 mean **all in-flight jobs** on that process may be reassigned → duplicate sends.
6. Keep the job handler **await-only**. No sync `JSON.stringify` of huge objects, no tight loops. A blocked event loop at concurrency 50 stalls lock renewal for every in-flight job.

**Verify:**

- With a test queue of 200 jobs against a mock Meta (fixed 250ms delay), one consumer finishes in ~1–2s, not ~50s.
- Redis `CLIENT LIST` shows ≥2 connections from the consumer.
- Kill-pause a handler longer than `lockDuration` in staging and confirm `stalled` fires (then restore).

### Step 1.2 — Atomic rate-limit check-and-increment (makes 1.1 safe)

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Bug / Scale / Lockout-downtime |
| Files | `apps/queue-consumer/src/throttle.ts`, `apps/queue-consumer/src/process-message.ts` |
| Risk if skipped | Check-then-act (`ZCARD` then later `ZADD`, or read count then send then `INCR`) at concurrency 50 × 2 replicas = up to **100 concurrent jobs for the same account** all seeing “under 750” → Meta 429s / account restriction / app-level lockout. Free-plan monthly cap (read then send then increment) is the same race. |

**Do this — commenter limit (limit = 1 / 24h):**

Replace ZSET with one atomic string:

```ts
const allowed = await redis.set(`rl:commenter:${campaignId}:${commenterId}`, "1", "EX", 86400, "NX");
return { success: allowed !== null };
```

**Do this — account hourly limit (750, soft 600):**

Do **not** use the audit’s sample that `ZCARD`s then `ZADD`s in a second round-trip. That is still a race. Use a Lua script executed with `EVAL`/`DEFINE` so Redis runs compare+increment with no interleaving:

```lua
-- KEYS[1] = rl:account:{igAccountId}:hour
-- ARGV[1] = now_ms, ARGV[2] = window_start_ms, ARGV[3] = limit, ARGV[4] = member, ARGV[5] = ttl_sec
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ARGV[2])
local count = redis.call('ZCARD', KEYS[1])
if count >= tonumber(ARGV[3]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, oldest[2] or ARGV[1]}  -- denied + oldest score for exact delay
end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
redis.call('EXPIRE', KEYS[1], ARGV[5])
return {1, 0}
```

- Default `accountPerHour` stays 750 (Meta’s documented ceiling).
- Add `ACCOUNT_HOURLY_SOFT_CAP` default **600** and use that as `ARGV[3]` in production.
- On deny, compute delay from oldest score: `max(1000, oldest + 3600000 - now)` instead of a static 60s (`process-message.ts`).

**Do this — Free-plan monthly quota:**

Increment Redis **before** calling Meta, atomically:

```ts
const n = await redis.incr(monthKey);
await redis.expire(monthKey, ttlUntilMonthEnd, "NX"); // or set TTL once
if (n > planMax) {
  await redis.decr(monthKey);
  throw new QuotaExceeded(); // do not send
}
```

If Meta send fails with a retryable error, `DECR` (or leave it and accept a conservative over-count — prefer DECR on definite non-send). Never increment only after success.

**Verify:**

- Integration test: fire 100 parallel jobs for one account with limit 10. Exactly 10 succeed; 90 delay/reject. Repeat across **two consumer processes**.
- Free user with cap 10: 50 parallel jobs send exactly 10 DMs.
- Denied job’s next delay is within ~1s of the real window expiry, not a blind 60s.

### Step 1.3 — Replace `KEYS stats:*` with dirty-set + lossless restore

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Performance / Scale / Lockout-downtime / Bug |
| Files | `apps/queue-consumer/src/index.ts` (sync loop), increment sites in `process-message.ts` |
| Risk if skipped | `KEYS` is O(N) on the whole keyspace (`seen:comment:*`, `rl:*`, BullMQ hashes). Under load Redis freezes **0.5–3s**. Webhook ingest, matching, and dequeue all stall. Meta retries pile up. `GETDEL` before a successful Postgres RPC **permanently deletes** DM counts → billing/quota/analytics corruption (operators then “lock” accounts that look over/under quota). |

**Do this:**

1. On every successful (or reserved) DM increment:
   - `INCRBY stats:campaign_dms:{campaignId} 1`
   - `SADD dirty:campaigns {campaignId}`
   - `INCRBY stats:user_month_dms:{userId}:{yyyymm} 1`
   - `SADD dirty:users {userId}:{yyyymm}`
2. Sync job every N seconds (keep ~5 min, or 30–60s if dashboard lag matters):

```ts
const ids = await statsConnection.spop("dirty:campaigns", 100);
// GET (not GETDEL) each counter, RPC, then DECRBY by the synced amount
// If RPC fails: SADD ids back; do not DECRBY
```

3. **Do not `GETDEL` first.** Pattern:
   - `GET` current value `n`
   - RPC `bulk_update_*` with `n`
   - on success: `DECRBY key n` (if result goes negative, `SET 0` or use Lua to subtract min(n, current))
   - on failure: `SADD` the id back onto the dirty set; leave the counter intact
4. Wrap the whole sync in try/catch so one throw cannot kill the consumer process.

**Verify:**

- Redis `SLOWLOG` / latency during a 100k-key fixture: sync does not produce multi-hundred-ms `KEYS`.
- Kill Postgres mid-sync: Redis counters remain; next tick retries; Postgres eventually matches Redis.
- No `KEYS` calls remain in `apps/queue-consumer`.

### Step 1.4 — Redis cache-aside for per-job Postgres reads

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Performance / Scale / Lockout-downtime |
| Files | `apps/queue-consumer/src/process-message.ts` |
| Risk if skipped | 4 SELECTs per job × 3M = **12M Postgres queries**. Supavisor pool (typically 60–200) exhausts → **queue-consumer and web both hang**. This is a full product outage, not slow analytics. |

**Do this:**

Cache with TTL 300s (invalidate on campaign update / IG reconnect / plan change):

| Key | Source | TTL |
| :--- | :--- | :--- |
| `cache:campaign_by_id:{id}` | `campaigns` | 300s |
| `cache:ig_account:{id}` | `instagram_accounts` | 300s |
| `cache:subscription:{userId}` | `subscriptions` | 300s |

1. GET cache → JSON.parse on hit.
2. On miss, query Postgres, SET EX 300.
3. **Drop the happy-path `message_log` SELECT.** Idempotency is already: Redis `seen:comment:*` (24h) + BullMQ job id `comment-{id}` + Meta “already has a reply”. Keep `message_log` as write-after-send for audit, not a pre-send read.
4. Instantiate `createInstagramClient(...)` **once** at module load, not per job (GC churn).
5. On campaign pause/update/delete server actions: `DEL cache:campaign_by_id:{id}` (and matcher cache `cache:campaigns:{media_id}`).
6. On IG reconnect: `DEL cache:ig_account:{id}`.
7. On plan change: `DEL cache:subscription:{userId}`.

**Verify:**

- Staging: process 1,000 jobs for the same campaign; Postgres query count for those tables is a handful of misses, not 4,000.
- Update a campaign message; next job uses new copy within one request (cache deleted).
- Invalid token path still sets `connection_status = 'needs_reconnect'` and busts the account cache.

### Step 1.5 — Cache stampede lock + singleton clients in webhook matcher

| | |
| :--- | :--- |
| Severity | 🔴 (high in audit; required for spikes) |
| Category | Performance / Scale / Lockout-downtime |
| Files | `apps/webhook-worker/src/match-campaigns.ts`, `apps/webhook-worker/src/index.ts` |
| Risk if skipped | Viral post, cache cold: hundreds of concurrent requests all miss `cache:campaigns:{media_id}` and stampede Postgres. Combined with 1.4 unfixed, this is the ingest-side outage. Per-request `createClient` × millions of comments → V8 GC pauses → webhook TTFB > Meta’s retry window. |

**Do this:**

1. Move Supabase service client to **module scope** (one client per process).
2. On cache miss:

```ts
const lockKey = `lock:campaigns:${mediaId}`;
const got = await redis.set(lockKey, "1", "EX", 5, "NX");
if (!got) {
  await sleep(50);
  const retry = await redis.get(cacheKey);
  if (retry) return JSON.parse(retry);
  // last resort: read DB once more, or return empty and let next webhook fill
}
// winner: query DB, SET cache EX 300, DEL lock
```

3. Pipeline Redis for a webhook batch: `seen:comment:*` SETs and campaign cache GETs across comments in one `redis.pipeline()`.
4. Keep HTTP 200 to Meta in **< 50ms**. Matching stays fire-and-forget, but bound in-flight match work (simple counter or tiny in-memory queue, e.g. max 100 concurrent `matchAndEnqueue` chains) so a 10k/sec burst cannot unbounded-grow the event loop.
5. Remove duplicate `app.use(express.json())` in `index.ts`.

**Verify:**

- Load test: 1,000 concurrent comments on one `media_id` with empty cache → **one** Postgres campaign query (plus a small retry tail), not 1,000.
- Heap stays flat versus unbounded client allocation.
- Meta test webhook still acked < 50ms.

---

## Phase 2 — Stop lockouts, duplicate sends, and quota/billing corruption

Phase 1 makes you fast. Phase 2 makes “fast” not dangerous.

### Step 2.1 — TOCTOU: enforce campaign cap in Postgres, not in JS

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Bug / Security (plan integrity) |
| Files | `apps/web/src/app/actions/campaigns.ts`, new SQL migration |
| Risk if skipped | Double-click / two tabs: both read `count = 0`, both insert. Free tier 1-campaign cap is bypassed. |

**Do this:**

1. Add a DB constraint that does not depend on request timing. Practical approach for Free = 1 active campaign:
   - Partial unique index is awkward across plans. Prefer a `SECURITY DEFINER` function `create_campaign(...)` that `SELECT ... FOR UPDATE` on `subscriptions` (or `users`) then counts active campaigns and inserts in one transaction.
   - Or: trigger `BEFORE INSERT ON campaigns` that reads the user’s plan and raises if over cap.
2. Server action calls the RPC; on unique/raise, return a friendly “plan limit reached”.
3. Keep the JS pre-check for UX, but **the database is the source of truth**.

**Verify:** Two parallel `createCampaign` requests for a Free user: exactly one row; the other returns the limit error.

### Step 2.2 — Auth callback open redirect + host header poisoning

| | |
| :--- | :--- |
| Severity | 🔴 |
| Category | Security / Lockout (session theft / phishing) |
| Files | `apps/web/src/app/auth/callback/route.ts` |
| Risk if skipped | `next=//attacker.com` or `X-Forwarded-Host: evil.com` sends a freshly authenticated session to an attacker. |

**Do this:**

```ts
const rawNext = searchParams.get("next") ?? "/dashboard";
const next =
  rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\")
    ? rawNext
    : "/dashboard";

const appUrl = process.env.NEXT_PUBLIC_APP_URL; // required in prod
if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
return NextResponse.redirect(`${appUrl}${next}`);
```

- Never build redirects from `x-forwarded-host`.
- Reject scheme-relative and backslash tricks.

**Verify:** Unit tests for `next=/dashboard` (ok), `next=//evil.com` (fallback), `next=https://evil.com` (fallback), `next=/\evil.com` (fallback). Header `x-forwarded-host: evil.com` does not appear in `Location`.

### Step 2.3 — HTTP 303 on signout (prevent homepage 405 lockout)

| | |
| :--- | :--- |
| Severity | 🟢 (low) but user-facing downtime |
| Category | Bug / Lockout-downtime |
| Files | `apps/web/src/app/auth/signout/route.ts` |
| Risk if skipped | POST signout → 307 → browser POSTs `/` → **405**. User thinks logout “broke the site.” |

**Do this:** `NextResponse.redirect(new URL("/", request.url), { status: 303 })`.

**Verify:** POST `/auth/signout` ends on GET `/` with 200.

### Step 2.4 — Instagram token expiry false positive (UI lockout)

| | |
| :--- | :--- |
| Severity | 🟢 in audit, **operational lockout** in practice |
| Category | Bug / Lockout-downtime |
| Files | `apps/web/src/app/dashboard/components/InstagramConnection.tsx` |
| Risk if skipped | `expiresAt` null → `new Date(null) = 0` → `isExpiringSoon === true` forever. Users are pushed to reconnect working accounts; reconnect storms hit Meta + orphan rows (2.5). |

**Do this:**

```ts
const t = expiresAt ? new Date(expiresAt).getTime() : NaN;
const isExpiringSoon = Number.isFinite(t) && t - Date.now() < 7 * 86400000;
```

**Verify:** Account with `expires_at = null` does not show the expiry banner; a date 3 days out does.

### Step 2.5 — IG account switch orphans + webhook ghost processing

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Bug / Lockout-downtime / Scale |
| Files | `apps/web/src/app/api/auth/instagram/callback/route.ts` |
| Risk if skipped | User connects Account B; Account A row remains. Meta still delivers A’s comments; matcher still enqueues A’s campaigns. Users cannot “turn off” the old account from the UI (`limit(1)` latest). Feels like a haunted/lock-on integration. |

**Do this:**

1. In the callback, after upserting the new account: `UPDATE instagram_accounts SET connection_status = 'disconnected' WHERE user_id = $user AND ig_business_account_id <> $newId`.
2. Unsubscribe webhooks for disconnected IDs if Graph allows; at minimum matcher must ignore `connection_status != 'connected'`.
3. Pause or mark campaigns whose `ig_account_id` is disconnected.
4. Outer callback timeout 8–10s so the browser does not sit on a 4-call Meta waterfall until the gateway 524s (user sees “login failed” and retries → duplicate rows).
5. Compare OAuth `state` with `crypto.timingSafeEqual` on buffers of equal length.

**Verify:** Connect A then B: only B is `connected`; A’s comments do not enqueue; UI shows B.

### Step 2.6 — CSRF state bound to `user.id` + least-privilege OAuth scopes

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security |
| Files | `apps/web/src/app/actions/instagram.ts`, callback route |
| Risk if skipped | Login CSRF / account-linking: victim’s session attaches attacker’s IG, or vice versa. Extra scopes (`content_publish`, `insights`) expand blast radius when a token leaks and slow Meta App Review. |

**Do this:**

1. State payload: `{ userId, nonce, iat }` → HMAC-SHA256 with server secret → base64url cookie + query `state`.
2. Callback: verify HMAC, expiry (10 min), and `payload.userId === session.user.id`.
3. Scopes only:

```txt
instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments
```

**Verify:** State from user A’s start cannot complete on user B’s session. Graph debug shows no publish/insights scopes on new tokens.

### Step 2.7 — Isolate Instagram access tokens from the browser JWT

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security / Lockout (token theft → Meta lockout of the IG account) |
| Files | new migration (do not edit old `20260731000000_init.sql` in place), `packages/db`, callback, workers |
| Risk if skipped | RLS is row-level. `select('*')` from the browser console returns `access_token` for the user’s own row. XSS or a malicious extension steals long-lived IG tokens. |

**Do this:**

1. New table `instagram_tokens` (`account_id` PK/FK, `access_token`, `updated_at`).
2. `ENABLE ROW LEVEL SECURITY` and **no policies** (service role only).
3. Strip `access_token` from `instagram_accounts` (or leave nullable deprecated column then drop).
4. App code: workers/callback use service role to read tokens; dashboard types stay `InstagramAccountPublic`.
5. Backfill, then drop the old column in a follow-up migration.

**Verify:** Authed anon client `select * from instagram_accounts` has no token column; `instagram_tokens` returns empty/error for anon; workers still send DMs.

---

## Phase 3 — VPS hardening (OOM, disk, CPU, bandwidth, downtime)

This phase prevents **host-level lockout**: OOM-killer, disk-full, Redis eviction of live throttle keys, 10 Mbps overage throttle, and single-core contention.

Use **4GB / 2 vCore** numbers from verdict (1), not the audit’s 512MB/1 vCPU sample as-is.

### Step 3.1 — Memory caps, Redis maxmemory, log rotation

| | |
| :--- | :--- |
| Severity | 🔴 (infra) |
| Category | Lockout-downtime / Scale |
| Files | `docker-compose.yml` |
| Risk if skipped | Uncapped Node heaps (~1.4GB each) + unbounded Redis on 4GB → Linux OOM kills Redis or a worker → **ingest + send + dashboard die together**. `allkeys-lru` without enough RAM also evicts **active** `rl:account:*` keys → silent over-cap sends → Meta lockout. Unrotated JSON logs fill 40GB → disk-full, all containers crash-loop. |

**Do this (compose):**

| Service | Memory limit | `NODE_OPTIONS` | Notes |
| :--- | :--- | :--- | :--- |
| redis | 1600M | n/a | `maxmemory 1536mb`, `allkeys-lru` |
| queue-consumer | 700M | `--max-old-space-size=512` | send path |
| webhook-worker | 400M | `--max-old-space-size=256` | ingest |
| web | 512M | `--max-old-space-size=384` | lowest CPU priority |

Redis command:

```text
redis-server
  --appendonly yes
  --appendfsync everysec
  --no-appendfsync-on-rewrite yes
  --maxmemory 1536mb
  --maxmemory-policy allkeys-lru
  --requirepass <REDIS_PASSWORD>
```

- Bind web `127.0.0.1:3000` and webhook `127.0.0.1:3001` (TLS reverse proxy in front).
- Logging on every service: `json-file`, `max-size: 10m`, `max-file: 3`.
- Redis healthcheck; workers `depends_on: redis: condition: service_healthy`.
- `QUEUE_CONCURRENCY=50`.

**Verify:** `docker stats` under synthetic load stays under limits; `INFO memory` `used_memory` < `maxmemory`; `ls` of container logs never exceeds ~30MB per service.

### Step 3.2 — CPU pinning so both vCores are actually used

| | |
| :--- | :--- |
| Severity | 🟡 (required to realize 2-core capacity) |
| Category | Performance / Scale / Lockout-downtime |
| Files | `docker-compose.yml` |
| Risk if skipped | CFS lets `web` steal the core from Redis/consumer during a dashboard refresh *while* a viral spike is in flight. Lock heartbeats delay → stalled duplicates. Verdict (1): CPU contention is the **first** ceiling (~5k–7k accounts), not Redis RAM. |

**Do this (Option A from verdict 1 — recommended):**

```yaml
redis:
  cpuset: "0"
queue-consumer:
  cpuset: "1"
webhook-worker:
  cpuset: "0,1"
  cpu_shares: 768
web:
  cpuset: "0,1"
  cpu_shares: 256
```

- Redis alone on core 0: every stage depends on Redis latency.
- First consumer replica dedicated on core 1.
- When you add a **second** `queue-consumer` replica, run it as a second process (compose `scale` / second service). Do not expect `concurrency: 100` on one process to use the second core — Node is one event loop.

**Verify:** `docker exec` + `taskset`/`Cpus_allowed` shows the pins. Under spike, Redis p99 stays low while someone hammers `/dashboard`.

### Step 3.3 — Redis AUTH + no public ports

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security / Lockout-downtime |
| Files | `docker-compose.yml`, app `REDIS_URL`s |
| Risk if skipped | Open Redis on the docker bridge (or worse, published port) → flush / key inject / job forge. Open `:3000/:3001` on `0.0.0.0` without TLS → credential sniffing, webhook spoof if signature ever misconfigured. |

**Do this:**

1. `requirepass` + `REDIS_URL=redis://:password@redis:6379`.
2. Do not publish Redis ports.
3. Publish app ports only on `127.0.0.1`; Caddy/nginx/Caddy+Let’s Encrypt in front.
4. Prefer Meta webhook URL on HTTPS only.

**Verify:** External `nmap` does not show 6379/3000/3001. Apps still connect.

### Step 3.4 — Non-root Dockerfiles, `NODE_ENV=production`, layer cache

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security / Performance (CI) / Disk |
| Files | `apps/web/Dockerfile`, `apps/webhook-worker/Dockerfile`, `apps/queue-consumer/Dockerfile` |
| Risk if skipped | RCE in a Node dep is host-root-in-container. Missing `NODE_ENV=production` disables Express prod behavior. `COPY . .` before install busts cache → long deploys → longer freeze windows. Missing `public/` copy → 404 favicon/assets. |

**Do this (all three images):**

1. Copy `pnpm-lock.yaml`, `pnpm-workspace.yaml`, root + package `package.json` files → `pnpm install --frozen-lockfile` → then `COPY . .`.
2. Runner: `ENV NODE_ENV=production`, `USER` non-root (`nextjs` for web, `node` for workers).
3. Web: copy `public/` if present; prune devDependencies on workers (`pnpm prune --prod` or `--prod` install in runner).

**Verify:** `docker inspect` User ≠ root; rebuild after a TS-only change does not re-download the world; `wget` a public asset returns 200.

### Step 3.5 — Bandwidth quota and 10 Mbps overage (new constraint)

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Lockout-downtime / Scale |
| Files | ops/alerts (not app code unless you serve media) |
| Risk if skipped | 500 GB/month hard-capped to **10 Mbps**. Pure JSON DM traffic is fine at realistic rates. Docker pulls + log export + DB dumps + **any reply media** are not. Mid-incident 10 Mbps makes restores and webhook retry storms worse. |

**Do this:**

1. Alert at **80%** of 500 GB (provider panel or `vnstat` cron).
2. Do not serve IG thumbnails/video through this VPS; keep using IG CDN or an object store/CDN if you add media DMs later.
3. Pull images on the VPS sparingly; prune old tags.
4. If you add media in DMs, redo bandwidth math — the verdict’s 1–3 KB/call assumption dies immediately.

**Verify:** Monthly transfer dashboard exists; alert test fires.

### Step 3.6 — Single-VPS reliability (downtime you cannot code away)

| | |
| :--- | :--- |
| Severity | 🟡 (reliability ceiling) |
| Category | Lockout-downtime |
| Files | ops |
| Risk if skipped | One reboot kills ingest, match, and send together. Daily 24h backups help data, not availability. |

**Do this (minimum on this box):**

1. `restart: always` on all four services (already in hardened compose).
2. Reverse proxy health checks; Meta webhook URL only routed when webhook-worker is healthy (otherwise Meta retries — better than 500-storms).
3. Document restore: Redis RDB/AOF + `.env` + image tags. Practice once.
4. Later (out of scope for code PRs): second VPS or managed Redis when downtime has real cost. Do not block Phases 1–4 on this.

---

## Phase 4 — Request-path security and SSRF

### Step 4.1 — Restrict `reply_link` to http(s) (server, UI, render)

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security |
| Files | `apps/web/src/app/actions/campaigns.ts`, `CampaignBuilder.tsx`, `CampaignList.tsx` |
| Risk if skipped | `javascript:` / `data:` pass `new URL()`. Stored XSS via `<a href>` / preview. |

**Do this:** Shared helper `assertHttpUrl(s)` used in the server action (authoritative), builder submit, and list render (`href` only if http/https; otherwise omit or `#`).

**Verify:** Creating `javascript:alert(1)` is rejected; existing bad rows do not render as links.

### Step 4.2 — Keyword minimum length (quota drain / Meta lockout)

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Bug / Scale / Lockout-downtime |
| Files | `campaigns.ts`, `CampaignBuilder.tsx`, optionally `packages/shared/src/keyword.ts` |
| Risk if skipped | Keyword `"a"` matches every comment → 750/hr drain + Meta spam heuristics. |

**Do this:** Server-side: trim, min length 2 (or 3), reject single grapheme. UI mirror. Optional later: whole-word match in `keyword.ts` (product change — call out in changelog).

**Verify:** `"a"` rejected; `"link"` accepted.

### Step 4.3 — Auth rate limit + no user enumeration

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Security / Lockout (email bomb / brute force) |
| Files | `apps/web/src/app/actions/auth.ts` |
| Risk if skipped | Magic-link spam (provider lockout of your sending domain) and password spray. |

**Do this:**

1. Redis sliding window: 3 magic-link / 15 min / (IP + email); 10 password attempts / 15 min / IP.
2. Return generic errors: `"If an account exists, we sent a link"` / `"Invalid email or password"`. Do not pass `error.message` through.
3. Server-side password length ≥ 8 (align with 4.7).
4. Fail closed if `NEXT_PUBLIC_APP_URL` missing.

**Verify:** 20 rapid sign-in posts from one IP: later ones 429. Signup of existing email does not reveal “already registered”.

### Step 4.4 — Toast / query-param text injection

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Security |
| Files | `ToastHandler.tsx`, `login/page.tsx` |
| Risk if skipped | `?error=Call+this+number...` phishing inside your chrome. Not XSS (React escapes) but trust lockout. |

**Do this:** Unknown keys → generic message. Login page maps `auth-callback-failed` / `unauthorized` only. Clear query with `history.replaceState`, not `router.replace` (avoids extra RSC fetch).

**Verify:** `?error=anything-evil` shows generic copy; URL cleans without a full RSC reload.

### Step 4.5 — Security headers

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Security |
| Files | `apps/web/next.config.mjs` |

Add: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Prefer CSP later, not in the first headers PR.

**Verify:** `curl -I` production shows the headers.

### Step 4.6 — Login UX hardening

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Security / Bug |
| Files | `login/page.tsx`, `supabase/config.toml` |

Password min 8 client + `minimum_password_length = 8` in `config.toml` (and Supabase project auth settings in prod). `autoComplete="email" | current-password | new-password`.

### Step 4.7 — Campaign list alerts → toasts; thumbnail onError

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Bug |
| Files | `CampaignList.tsx` |

Replace `window.alert` with `ToastHandler`. `onError` hide/fallback on IG CDN images (signed URLs expire — looks like a broken product / “locked” media).

---

## Phase 5 — Dashboard and Meta-API performance (not the send path)

These do not gate the 3M spike, but they trip **app-level** Meta 90% usage (`x-app-usage`) which **does** lock sending for everyone.

### Step 5.1 — Cache `listRecentMedia` + cursor pagination

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Performance / Lockout-downtime (Meta app cap) |
| Files | `apps/web/src/app/actions/campaigns.ts`, `CampaignBuilder.tsx`, `packages/shared/src/instagram-client.ts`, `dashboard/new/page.tsx` |
| Risk if skipped | 1,000 dashboards × live Graph `media` = app-usage spike. Builder `limit=48,72,100` re-fetches earlier pages. SSR waits 2s+ on Meta → TTFB lockup. Linear `.find()` on 100 posts fails for older reels. |

**Do this:**

1. Redis `cache:ig_media:{ig_business_account_id}` TTL 60–180s.
2. `getRecentMedia(limit, afterCursor)` using Graph `paging.cursors.after`.
3. `resolveInstagramPost`: `GET /{media_id}` (or permalink lookup), not scan-100.
4. New-campaign page: `<Suspense>` skeleton **or** client fetch; do not block SSR on Meta.
5. Invalidate media cache on explicit refresh button.

**Verify:** Second dashboard open is cache-hit; load-more uses `after=` once; resolving an old media id works without 100-list.

### Step 5.2 — Deduplicate dashboard SQL with `React.cache()`

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Performance |
| Files | `apps/web/src/app/dashboard/layout.tsx`, `page.tsx`, `new/page.tsx`, `packages/db` |

Wrap `getSubscription`, `getInstagramAccount` in `cache()` so layout + page share one query per request.

### Step 5.3 — Paginate campaigns; explain stats lag

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Performance / Bug (trust) |
| Files | `dashboard/page.tsx`, `CampaignList.tsx` |

`limit(20)` + cursor. Caption: analytics sync every N minutes **or** read Redis month counter for the signed-in user (optional, after 1.3).

### Step 5.4 — Set-based stats RPCs

| | |
| :--- | :--- |
| Severity | 🟡 |
| Category | Performance / Lockout (row lock storms during sync) |
| Files | new migration replacing loop bodies of `bulk_update_campaign_stats` / `bulk_update_subscription_stats` |

Replace `FOR ... LOOP` with `UPDATE ... FROM jsonb_to_recordset(...)`. 5–10× faster, fewer row locks when 1.3 syncs 100 ids.

**Verify:** RPC with 100 updates is one statement; `EXPLAIN` shows no per-row client round trip.

### Step 5.5 — `SUPABASE_URL` fallback + browser client singleton

| | |
| :--- | :--- |
| Severity | 🟢 |
| Category | Bug / Performance |
| Files | `packages/db/src/server.ts`, `packages/db/src/client.ts` |

Workers: `process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL`. Browser: module singleton `getBrowserClient()` so you do not open N realtime sockets.

**Verify:** queue-consumer boots in Docker with only `SUPABASE_URL` set.

---

## Phase 6 — Hygiene, tests, and admin (do not block launch)

### Step 6.1 — Repo hygiene

- Ensure `*.tsbuildinfo` ignored; stop tracking `apps/web/tsconfig.tsbuildinfo`.
- Delete root `package-lock.json` (pnpm workspace).
- Confirm `.gitignore` covers `.env`, `*.pem`.

### Step 6.2 — Tests you must add (map to phases)

| Test | Covers |
| :--- | :--- |
| Parallel 100 jobs / account cap 10, 2 worker processes | 1.1, 1.2 |
| Stats sync with Postgres down then up | 1.3 |
| Cache stampede: 1 DB read per media_id | 1.5 |
| Parallel createCampaign Free user | 2.1 |
| `next` open-redirect cases | 2.2 |
| Lua throttle oldest-score delay | 1.2 |
| `assertHttpUrl` | 4.1 |

### Step 6.3 — Optional authenticated admin upgrade

Only after 0.3: Server Action gated on `app_metadata.is_admin`, explicit `user_id`/`email`, audit log row. No scripts with service role in the repo.

### Step 6.4 — Second queue-consumer replica

When p99 job wait climbs under multi-account bursts:

1. Second `queue-consumer` service, same image, `QUEUE_CONCURRENCY=50`.
2. Pin it carefully (it will share cores — expected). Throughput ~300–500/sec infra vs Meta aggregate ~208/sec at 1,000 maxed accounts — **one replica is enough for the stated target**; replica 2 is headroom + stall recovery.
3. Confirm 1.2 Lua still holds (it will — atomicity is in Redis, not in process count).

---

## Suggested PR / merge order

Ship in this order. Each PR is reviewable alone.

| PR | Title | Depends on | Phase |
| :--- | :--- | :--- | :--- |
| 0 | Rotate Meta + Supabase secrets; delete leaking scripts | — | 0 |
| 1 | Split Redis connections, concurrency 50, lockDuration 60s, stalled logs | 0 | 1.1 |
| 2 | Atomic Lua/SET NX throttles + pre-increment plan quota | 1 | 1.2 |
| 3 | Dirty-set stats sync, no KEYS, no GETDEL-before-RPC | 1 | 1.3 |
| 4 | Cache-aside campaign/account/subscription; drop message_log pre-read; singleton IG client | 1 | 1.4 |
| 5 | Matcher singleflight + global Supabase client + pipeline + bounded ingest | 4 | 1.5 |
| 6 | DB-enforced campaign cap | — | 2.1 |
| 7 | Auth callback allowlist + 303 signout + toast/login error maps | — | 2.2–2.3, 4.4 |
| 8 | IG OAuth: HMAC state, scopes, disconnect-old, timeouts, expiry UI fix | — | 2.4–2.6 |
| 9 | `instagram_tokens` table + app cutover | 8 | 2.7 |
| 10 | Hardened compose: memory, Redis 1.5GB, AUTH, pins, logs, localhost binds | 1 | 3 |
| 11 | Non-root Dockerfiles, NODE_ENV, layer cache | 10 | 3.4 |
| 12 | http(s) reply_link + keyword min length + auth rate limit + headers | 7 | 4 |
| 13 | Media Redis cache, Graph cursor, GET-by-id, Suspense | 4 | 5.1 |
| 14 | `React.cache`, campaign pagination, set-based RPCs, env fallbacks | 3, 13 | 5.2–5.5 |
| 15 | Hygiene, tests that were not in PRs 1–6, optional admin upgrade | rest | 6 |

---

## Lockout / downtime map (what each failure feels like)

Use this when prioritizing hotfixes in production.

| Symptom | Likely cause | Fix step |
| :--- | :--- | :--- |
| Webhooks timeout; Meta retries; Redis CPU 100% | `KEYS stats:*` | 1.3 |
| DMs trickle (~5/sec) during a viral post | `concurrency=1` | 1.1 |
| Duplicate DMs | Shared Redis conn / event-loop block / lockDuration 30s | 1.1, 3.2 |
| Dashboard + workers hang together | Postgres pool exhaustion (12M reads) | 1.4, 1.5 |
| Analytics/billing wrong after a blip | `GETDEL` then RPC fail | 1.3 |
| Meta 429 / account restricted | Non-atomic 750 window | 1.2, 4.2 |
| Free user sent >10 DMs or >1 campaign | TOCTOU | 1.2 (quota), 2.1 (campaigns) |
| Whole VPS dead, `oom-kill` in dmesg | No memory caps | 3.1 |
| Disk full, containers restarting | Docker logs | 3.1 |
| Site 405 after logout | 307 POST | 2.3 |
| “Reconnect Instagram” on healthy accounts | null `expiresAt` | 2.4 |
| Old IG still sending after switch | orphan rows | 2.5 |
| Phishing redirect after magic link | `next` / `X-Forwarded-Host` | 2.2 |
| Sudden 10 Mbps everything-slow | bandwidth overage | 3.5 |
| App-wide Meta slowdown | uncached `listRecentMedia` | 5.1 |

---

## What you do **not** need to build

- A new queue architecture. webhook-worker → Redis → queue-consumer → Graph is the right shape.
- Horizontal Kubernetes for the 1,000-user target. One VPS + 1 consumer @ 50 concurrency is enough **after P1**. Second replica is headroom.
- Raising Meta’s 750/hour cap. Soft-cap 600 and drain per account.
- Replacing HMAC verification, keyword module (except min length), plan config module, or `crypto-compare.ts`.

---

## Definition of done (launch bar)

You may put real Instagram traffic on this box only when all of the following are true:

1. Meta App Secret and Supabase service role rotated; leaking scripts gone from HEAD.
2. Consumer concurrency is an explicit env (50), two Redis connections, `lockDuration >= 60s`.
3. Account throttle is one Redis atomic (Lua); two processes cannot exceed the cap in a parallel test.
4. No `KEYS` in application code; stats survive a killed RPC.
5. Per-job path does not SELECT campaigns/accounts/subscriptions on cache hit.
6. Matcher stampede test shows one DB fill per media id.
7. Auth `next` cannot leave the origin; `x-forwarded-host` unused.
8. Compose: Redis `maxmemory ~1536mb`, per-service memory limits, log rotation, ports on `127.0.0.1`, Redis password.
9. `reply_link` http(s) only; campaign cap enforced in SQL.
10. Staging soak: synthetic 10k webhook burst acked < 50ms p95; Redis latency no multi-second stalls; no OOM; no duplicate sends in `message_log` for unique comment ids.

---

## Open product choices (defaults if nobody decides)

| Question | Default in this plan |
| :--- | :--- |
| Account send cap | Soft 600/hr, hard 750/hr (Meta) |
| First consumer concurrency | 50 (not 100) |
| Redis maxmemory on 4GB box | 1536mb |
| CPU layout | Pin Redis core 0, consumer core 1 |
| Keyword policy | Min length 2, still substring match |
| Stats dashboard | Keep 5 min sync; add “updates every 5 min” copy; optional live Redis read later |
| Second consumer replica | Not at launch; add when wait time grows |
| Token table cutover | New table + backfill in PR 9; drop old column after a bake period |

---

## Sources

Findings and numbers in this plan are traced to the three source documents. Where they disagree, **this plan follows `AUTODM_SCALE_VERDICT (1).md` for hardware and race-safety**, and `CODE_AUDIT_REPORT.md` for file-level defects.

| Topic | Authority |
| :--- | :--- |
| File list, secrets, SSRF, RLS, Docker, SQL loops | `CODE_AUDIT_REPORT.md` |
| Why 🔴 items gate scale; 5 → 200 jobs/sec; 12M queries | `AUTODM_SCALE_VERDICT.md` |
| 2 vCore / 4GB pins, 1.5GB Redis, Lua vs check-then-act, bandwidth 500GB, replica safety | `AUTODM_SCALE_VERDICT (1).md` |

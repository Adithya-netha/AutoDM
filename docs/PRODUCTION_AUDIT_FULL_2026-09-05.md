# AutoDM — Comprehensive Full Production Audit & Deployment Readiness Report
**Audit Date:** September 5, 2026  
**Scope:** Complete Monorepo (`apps/web`, `apps/webhook-worker`, `apps/queue-consumer`, `packages/shared`, `packages/db`, `supabase/migrations`, Docker, CI/CD, Root Configs, UI/UX, Compliance & Legal)  
**Target Deployment Environment:** Cloud VPS **1 vCPU / 2 GB RAM / 2 TB Bandwidth** (Docker Compose + Supabase Cloud PostgreSQL/Auth + Redis + Cashfree Payments + Resend + Meta Instagram Graph API v26.0)  
**Production Verdict:** ⚠️ **CONDITIONAL PASS — DO NOT DEPLOY TO PRODUCTION UNTIL P0 BLOCKERS ARE REMEDIATED.**  
Core architectural design (Queue-based decoupled microservices, HMAC cryptographic verification, set-based database aggregations) is sound. However, critical blockers exist: **2 severe SQL check/permission regressions**, **BullMQ Redis connection multiplexing conflicts**, **Slowloris/DoS vulnerability in webhook worker**, **insecure payment ownership check**, **uncommitted production compose limits**, and **missing Cashfree/Meta legal compliance items**.

---

## Table of Contents
1. [Executive Summary & Dirty Tree Status](#1-executive-summary--dirty-tree-status)
2. [Tooling, Frameworks & Dependency Versions Audit](#2-tooling-frameworks--dependency-versions-audit)
3. [File Structure & Monorepo Hygiene](#3-file-structure--monorepo-hygiene)
4. [Deep Component-by-Component Functional Audit](#4-deep-component-by-component-functional-audit)
   - 4.1 `apps/web` (Next.js 15 App Router, SSR, Auth, Payments)
   - 4.2 `apps/webhook-worker` (Express, HMAC Ingress, Backpressure)
   - 4.3 `apps/queue-consumer` (BullMQ, Process Message, Process Payment, Token Refresh)
   - 4.4 `packages/shared` (Instagram Client, Plan Limits, Crypto, Logger)
   - 4.5 `packages/db` (Supabase Factories, RLS, Fulfillment Logic)
   - 4.6 `supabase/migrations` (Postgres Schema, RLS, Definer RPCs)
5. [Critical Security Vulnerabilities & Bugs (P0 Items)](#5-critical-security-vulnerabilities--bugs-p0-items)
6. [VPS Sizing & Production Feasibility Analysis (1 vCPU / 2 GB RAM / 2 TB Bandwidth)](#6-vps-sizing--production-feasibility-analysis-1-vcpu--2-gb-ram--2-tb-bandwidth)
7. [UI, UX, Structural Placement & Accessibility Audit](#7-ui-ux-structural-placement--accessibility-audit)
8. [Legal, Compliance, RBI & Meta Policy Audit](#8-legal-compliance-rbi--meta-policy-audit)
9. [Prioritized Remediation Roadmap (P0, P1, P2)](#9-prioritized-remediation-roadmap-p0-p1-p2)
10. [Production Deployment Runbook & Verification Commands](#10-production-deployment-runbook--verification-commands)

---

## 1. Executive Summary & Dirty Tree Status

### 1.1 Current Repository Git State
A pre-deployment audit of the Git working tree reveals critical uncommitted changes and drift:
- **`README.md` is 0 bytes:** The file was completely emptied. Fresh developers or CI operators have zero setup instructions.
- **`docker-compose.prod.yml` is modified but uncommitted:** Crucial memory tuning limits and loopback bindings exist only in the local working directory. Running `git pull` on the production VPS will pull the stale configuration.
- **11 Documentation files deleted unstaged in `docs/`:**
  `CAPACITY_AND_SCALING_GUIDE.md`, `CICD_GITHUB_ACTIONS_GUIDE.md`, `CLOUDFLARE_VPS_DEPLOYMENT_GUIDE.md`, `CODE_AUDIT_REPORT.md`, `IMPLEMENTATION_PLAN.md`, `MAINTENANCE_GUIDE.md`, `PHASE_STATUS.md`, `PRODUCTION_DEPLOYMENT_WALKTHROUGH.md`, `PRODUCTION_HARDENING_CHANGELOG.md`, `PRODUCTION_READINESS_AUDIT_2026-08-23.md`, `deployment_guide.md`.
- **Untracked files:** `META_SUBMISSION_PACKAGE.md` and `docs/PRODUCTION_AUDIT_FULL_2026-09-05.md` are not yet tracked by Git.

> **Action Required Before Deploy:**  
> Stage and commit `docker-compose.prod.yml`, `META_SUBMISSION_PACKAGE.md`, repopulate `README.md`, resolve unstaged deletions (`git restore docs/` or cleanly commit `git rm`), and push to `origin/master`.

---

## 2. Tooling, Frameworks & Dependency Versions Audit

| Tool / Layer | Current Version in Repo | Status | Assessment & Remediation |
|---|---|---|---|
| **Package Manager** | `pnpm@9.5.0` (`package.json:4`), Lockfile `v9.0` | ⚠️ Drift | Local machine uses `pnpm 9.15.9`. CI uses `pnpm/action-setup@v3` with `9.5.0`. Use Corepack to strictly pin `pnpm@9.15.9` across all environments. |
| **Node.js** | `node:22-alpine` in Dockerfiles | ⚠️ Floating | Dockerfiles reference floating tag `node:22-alpine`. Pin to immutable digest (e.g. `node:22.17.0-alpine3.22@sha256:...`) to ensure reproducible builds. |
| **Frontend Framework** | `next ^15.2.0`, `react ^19.0.0` (`apps/web/package.json`) | ✅ Modern | React 19 and Next.js 15 App Router with Turbopack and Server Actions. Correctly configured standalone output for Docker. |
| **Styling** | `tailwindcss ^3.4.17`, `postcss ^8.5.3` | ✅ Secured | Root `package.json` overrides `postcss` to `^8.5.3`, patching parsing vulnerabilities. |
| **Workers Framework** | `express ^4.21.2` (`apps/webhook-worker/package.json`) | ⚠️ Deprecation Track | Express 4.x is on legacy maintenance. While `4.21.2` contains the `qs` CVE patch, plan transition to Express 5 for enhanced promise rejection handling. |
| **Queue Engine** | `bullmq ^5.41.6`, `ioredis ^5.5.0` | ⚠️ Stale Patch | `ioredis 5.5.0` has known DNS lookup and reconnect edge cases. Bump to `^5.6.0`. Align `bullmq` and `ioredis` across monorepo packages. |
| **Database SDK** | `@supabase/supabase-js ^2.49.1`, `@supabase/ssr ^0.5.2` | ⚠️ Stale Patch | `supabase-js 2.49.1` is ~18 months behind latest 2.x releases. Update to latest stable patch to resolve connection pool edge cases. |
| **Meta Graph API** | `INSTAGRAM_API_VERSION default v26.0` | ✅ Up to date | Using latest Meta Graph API `v26.0`. Parameterized via environment variable. |
| **Email SDK** | `resend ^6.25.0` | ✅ Current | Official Resend client for transactional verification and password reset emails. |
| **Toolchain & Linters** | `typescript ^5.7.3`, `eslint ^8.57.1`, `vitest ^3.0.7` | ⚠️ EOL Tool | `eslint@8` reached official End-of-Life in October 2024. Next.js 15 supports ESLint 9 flat config. Root `package.json` lint script only targets `apps/web` (`pnpm --filter @AutoDM/web lint`). |
| **CI Actions** | `actions/checkout@v4`, `actions/setup-node@v4`, `buildx@v3`, `login@v3`, `build-push@v5`, `ssh-action@v1.0.3` | ⚠️ Security Pinning | GitHub Action versions use major floating tags instead of immutable commit SHAs. `pnpm/action-setup@v3` should be updated to `v4`. |

---

## 3. File Structure & Monorepo Hygiene

### 3.1 Monorepo Structure Map
```
AutoDM/
├── apps/
│   ├── web/                     # Next.js 15 App Router (Dashboard, SSR, Auth, Payments, Landing)
│   ├── webhook-worker/          # Express microservice (Meta & Cashfree Webhook HMAC Ingress)
│   └── queue-consumer/          # BullMQ background workers (Send DM, Payment fulfillment, Token Refresh)
├── packages/
│   ├── db/                      # Supabase client factories (createNextServerClient, createServiceClient)
│   └── shared/                  # Logger, Instagram Client, Plan Definitions, Crypto utils, Types
├── supabase/
│   ├── config.toml              # Local Supabase CLI configuration
│   └── migrations/              # 9 Versioned SQL migration files
├── docs/                        # Architecture and audit documentation
├── .github/workflows/deploy.yml # CI/CD deployment pipeline
├── docker-compose.yml           # Local development Compose file
└── docker-compose.prod.yml      # Production VPS Compose file (Memory & Security tuned)
```

### 3.2 Monorepo Hygiene Issues & Junk Files
1. **Unversioned Build Artifacts on Disk:**
   - `apps/web/tsconfig.tsbuildinfo` (201 KB) exists directly on disk. Verify that `.gitignore` line 5 (`*.tsbuildinfo`) prevents tracking, and ensure local disk is wiped before builds.
2. **Missing Environment Ignore Patterns:**
   - `.gitignore` lines 19-21 contain `.env`, `.env.*.local`, `.env.local`.
   - **Missing:** `.env.prod`, `.env.production`, `.env.staging`. Developers frequently create `.env.prod` for VPS testing, risking accidental credential leaks.
3. **Double Redis Client Initialization in Webhook Worker:**
   - `apps/webhook-worker/src/index.ts:36, 40` initializes two identical `new IORedis(redisUrl)` instances to the same Redis instance. Consolidate or duplicate.
4. **Dual ESLint Configurations:**
   - Monorepo root has `.eslintrc.cjs` while `apps/web` has `.eslintrc.json`. Consolidate to root workspace ESLint configuration.
5. **Dormant Code Paths:**
   - `create-order/route.ts:85-97` and `CheckoutModal.tsx:164` reference fallback text for international users mentioning "Drop Autopilot is coming soon". Clean up or keep behind feature flags.

---

## 4. Deep Component-by-Component Functional Audit

### 4.1 `apps/web` (Next.js 15 App Router)
- **Authentication Routes (`/login`, `/reset-password`, `/auth/callback`):**
  - `apps/web/src/actions/auth.ts:25-28, 71-74`: `checkAuthRateLimit` catches Redis exceptions and returns `{ allowed: true }` (**Fail-Open**). An attacker who overwhelms Redis can brute-force email/password credentials unthrottled. **Fix:** Fail-closed on auth attempts or implement an in-memory LRU rate-limiter fallback.
  - `apps/web/src/app/reset-password/page.tsx:34-77`: Renders the password reset form without verifying whether an active recovery session exists in cookies. Submitting without a session causes a server action failure.
  - `apps/web/src/app/login/page.tsx:137`: Calls `router.push('/dashboard')` immediately following `signInWithPassword`. Because Next.js 15 caches RSC payloads, stale unauthenticated layouts may display briefly. Must call `router.refresh()` or trigger full navigation.
- **Instagram OAuth Handshake (`/api/auth/instagram/callback/route.ts`):**
  - Line 37: `cookieStore.delete('ig_oauth_state')` deletes the cookie in the Next.js request context, but lines 164 & 176 return `NextResponse.redirect(...)` without attaching the deletion header to the response. The `ig_oauth_state` cookie remains in the browser for its remaining 10-minute TTL, allowing potential replay attacks.
- **Payment API & Verification (`/api/payments/verify-order/route.ts` & `/dashboard/page.tsx`):**
  - IDOR / Weak Ownership: `verify-order/route.ts:39-40` and `dashboard/page.tsx:108-111` validate order ownership via regex `^cf_(mo|yr)_${user.id.slice(0, 8)}_\\d+$`. In `dashboard/page.tsx:111`, `isOwner = verifiedCustomerId === user.id || Boolean(idMatches)`. If Cashfree does not populate `customer_id`, the 8-character prefix match alone authorizes fulfillment! 8 hex characters provide only 32 bits of entropy.
  - Amount Verification Gap: Neither `dashboard/page.tsx` nor `process-payment.ts` validates that the amount paid matches the plan price (₹799 for Pro Monthly, ₹7,670 for Pro Yearly). If an attacker creates an order for ₹1 with order ID `cf_yr_...`, paying ₹1 activates 365 days of Pro!
- **Campaign Creation & Limits (`/dashboard/new` & `actions/campaigns.ts`):**
  - Placeholder Link: `apps/web/src/app/dashboard/new/components/CampaignBuilder.tsx:59` sets initial state `replyLink = 'https://yourwebsite.com/access'`. If a creator does not edit this field, real Instagram users will receive this dummy placeholder link. Must default to `''` and enforce required URL validation.
  - Media Cache Limit Keying: `apps/web/src/lib/ig-media.ts:107, 130-132` stores fetched media in Redis using key `cache:ig_media:${id}` without embedding the `limit`. A query for 24 items poisons subsequent requests requesting 50 items. Fix key to `cache:ig_media:${id}:${limit}`.

### 4.2 `apps/webhook-worker` (Express Ingress Microservice)
- **HTTP Ingress Security:**
  - `apps/webhook-worker/src/index.ts:48-55` lacks `helmet()`, lacks `express-rate-limit`, and lacks `app.set('trust proxy', 1)`.
  - **Severe Slowloris / Event-Loop Stall:** Lines 144-150 contain a busy-wait loop:
    ```typescript
    const waitStart = Date.now();
    while (inFlightMatchingCount >= MAX_CONCURRENT_MATCHING) {
      if (Date.now() - waitStart > 5000) {
        return res.status(503).send("Busy — retry shortly");
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    ```
    Holding HTTP client connections open while sleeping for 25ms intervals inside an Express route handler exhausts server sockets and event-loop timers during traffic spikes.
- **PII & Signature Logging:**
  - `index.ts:188` logs raw signature headers: `log.warn("Invalid Cashfree webhook signature", { signature, timestamp })`.
  - `index.ts:216` logs the raw `payload` on malformed Cashfree webhooks, which contains customer emails, full names, and phone numbers.
- **Meta Verification Handshake:**
  - `index.ts:88-108`: GET verification implements constant-time comparison `timingSafeTokenEqual` for `hub.verify_token`, returning plain-text `hub.challenge`. Correctly implemented.

### 4.3 `apps/queue-consumer` (BullMQ Background Workers)
- **BullMQ Redis Connection Multiplexing Violation:**
  - `apps/queue-consumer/src/index.ts:57, 74, 102, 142, 144`: A single `bullmqConnection` IORedis instance is passed to:
    1. `worker` (`SEND_QUEUE`, concurrency: 25-50)
    2. `paymentWorker` (`PAYMENT_QUEUE`, concurrency: 5)
    3. `maintenanceWorker` (`MAINTENANCE_QUEUE`, concurrency: 1)
    4. `maintenanceQueue` (`MAINTENANCE_QUEUE`)
  - **BullMQ Architecture Rule:** BullMQ workers utilize blocking commands (`BRPOPLPUSH` / `BZPOPMIN`). Sharing a single Redis connection across multiple Workers and Queues results in command multiplexing conflicts, pipeline stalls, and false `stalled` job timeouts (`index.ts:95-97`). Each Worker MUST instantiate its own dedicated Redis connection.
- **Potential Stats Loss on Crash:**
  - `index.ts:215, 257`: `syncStatsToSupabase` calls `statsConnection.spop("dirty:campaigns", 100)`. `SPOP` atomically deletes elements from the Redis set. If the worker crashes or is killed by the OS before the Supabase RPC finishes and writes the counter decrease, all popped campaign/user IDs are permanently lost from the dirty set.
- **Send Queue Job History Truncation:**
  - `apps/webhook-worker/src/match-campaigns.ts:204` configures `removeOnComplete: true` on `SEND_QUEUE` jobs. This removes completed jobs immediately, leaving zero debugging telemetry in BullMQ. Align with payment queue by retaining `removeOnComplete: { count: 500 }`.
- **False Account Disconnection on Transient Meta Errors:**
  - `apps/queue-consumer/src/process-message.ts:315-318`:
    ```typescript
    const isHardError =
      result.code === 190 ||
      result.error?.toLowerCase().includes("permission") ||
      result.error?.toLowerCase().includes("token");
    ```
    If Meta returns a transient error string containing the word `"permission"` or `"token"`, the worker immediately updates `connection_status = 'needs_reconnect'`, disconnecting the user's account. This must be strictly scoped to `result.code === 190` or OAuth subcodes (458, 459, 460, 463, 467).
- **Unbounded In-Memory Token Cache:**
  - `process-message.ts:50`: `tokenMemoryCache = new Map<string, CachedToken>()`. Expired tokens are never evicted unless accessed. Replace with an LRU cache (`lru-cache` with `max: 1000, ttl: 60000`).

### 4.4 `packages/shared`
- **Instagram Graph API Client (`instagram-client.ts`):**
  - Access Token in Query String: Lines 178 and 202 pass `access_token` as a URL query parameter (`GET /me?access_token=...` and `GET /{id}/media?access_token=...`). Secret tokens in query parameters are logged in plaintext by reverse proxies, CDN edge servers, and server access logs. Meta supports `Authorization: Bearer <token>` for all endpoints.
- **Plan Limits & Zero Overrides (`plans.ts`):**
  - Lines 21-22, 40-47, 58-65: `Number(process.env.FREE_PLAN_MAX_CAMPAIGNS) || 1`. If an environment variable is set to `0`, `0 || 1` evaluates to `1`. Use `Number.isFinite(...)`.
- **Hex Decoding Validation (`crypto-compare.ts`):**
  - Lines 20-23: `hexToBytes` uses `parseInt(hex.slice(i, i + 2), 16)`. If the hex string contains non-hex characters like `"zz"`, `parseInt` evaluates to `NaN`, which is coerced to `0` in a `Uint8Array`. Add `/^[0-9a-fA-F]+$/` validation.

### 4.5 `packages/db`
- **Typing Illusion in Server Client (`server.ts:47, 78`):**
  - `createNextServerClient` casts its return type to `ReturnType<typeof createServiceClient>`. This creates a false type contract suggesting that client session queries possess service-role privileges.
- **Cookie Store Fallback (`server.ts:64`):**
  - The fallback shim returns `[]` if `getAll()` is missing. In Next.js 15, `await cookies()` provides `getAll()`; pass through directly.

### 4.6 `supabase/migrations` (PostgreSQL Database Schema & RPCs)
- Detailed below in Section 5 (Critical Regressions).

---

## 5. Critical Security Vulnerabilities & Bugs (P0 Items)

### 🔴 Bug P0-1: `create_campaign_atomic` Security Regression & Service Role Lockout
- **Location:** `supabase/migrations/20260901010000_enterprise_and_custom_quotas.sql:14-98`
- **Root Cause:** In `20260823000000_security_hardening.sql:110-113`, execution of `create_campaign_atomic` was revoked from `PUBLIC` and `anon`, and granted to `authenticated` and `service_role`. When `20260901010000_enterprise_and_custom_quotas.sql` ran `CREATE OR REPLACE FUNCTION`, it omitted the `REVOKE/GRANT` statements. In PostgreSQL, altering function parameter signatures creates a new function with default `PUBLIC` execution permissions.
- **Service Role Lockout:** Line 36 enforces:
  `IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN RAISE EXCEPTION 'FORBIDDEN: p_user_id must match the authenticated user.';`
  When `service_role` calls this RPC, `auth.uid()` evaluates to `NULL`, triggering an immediate `FORBIDDEN` exception.
- **Quota Discrepancy:** Line 63 hardcodes `v_max_campaigns := 1000` for both Pro and Enterprise, ignoring the 5,000 campaign limit defined in `packages/shared/src/plans.ts`.
- **Remediation SQL:**
  ```sql
  -- Allow service_role bypass or verify caller is authenticated owner
  IF auth.role() <> 'service_role' THEN
    IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
      RAISE EXCEPTION 'FORBIDDEN: p_user_id must match the authenticated user.';
    END IF;
  END IF;

  REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) TO authenticated, service_role;
  ```

---

### 🔴 Bug P0-2: `webhook_events.source` CHECK Constraint Blocks Cashfree Payments
- **Location:** `supabase/migrations/20260731000000_init.sql:126`
- **Root Cause:**
  ```sql
  create table public.webhook_events (
    ...
    source text not null check (source in ('meta', 'dodo')),
    ...
  );
  ```
  Neither `20260901000000_multi_provider_payments.sql` nor any subsequent migration updated this constraint.
- **Production Impact:** When Cashfree payments are received, `packages/db/src/fulfillment.ts:76-81` attempts:
  `INSERT INTO webhook_events (source, external_id, ...) VALUES ('cashfree', ...)`
  PostgreSQL immediately rejects this insert with error code `23514` (`check_violation`). Because this is not a unique violation (`23505`), the error throws in `fulfillProSubscription`.
  - In BullMQ (`process-payment.ts`): Job retries 6 times and is dumped into `dead_letters`.
  - In Web (`dashboard/page.tsx:144`): Caught by `verifyErr`, aborting instant activation.
  - **Result:** 100% of Cashfree users fail to receive their Pro subscription upgrade.
- **Remediation SQL:**
  ```sql
  ALTER TABLE public.webhook_events DROP CONSTRAINT IF EXISTS webhook_events_source_check;
  ALTER TABLE public.webhook_events ADD CONSTRAINT webhook_events_source_check CHECK (source IN ('meta', 'dodo', 'cashfree'));
  ```

---

### 🔴 Bug P0-3: `subscriptions.plan` CHECK Constraint Blocks Enterprise Tier
- **Location:** `supabase/migrations/20260731000000_init.sql:110`
- **Root Cause:**
  `check (plan in ('free', 'pro'))`
  `20260901010000_enterprise_and_custom_quotas.sql` added enterprise logic to RPCs, but never expanded the table constraint.
- **Remediation SQL:**
  ```sql
  ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_check;
  ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_check CHECK (plan IN ('free', 'pro', 'enterprise'));
  ```

---

### 🔴 Bug P0-4: Payment Ownership Bypass & Missing Price Reconciliation
- **Location:** `apps/web/src/app/dashboard/page.tsx:111` & `apps/webhook-worker/src/index.ts:221-226`
- **Vulnerability:**
  In `dashboard/page.tsx:111`, `isOwner = verifiedCustomerId === user.id || Boolean(idMatches)`. If `verifiedCustomerId` is null, an 8-character prefix match (`^cf_(mo|yr)_${expectedPrefix}_\\d+$`) authorizes account fulfillment.
  Furthermore, the amount paid is never reconciled against the minimum plan pricing. A payment of ₹1 with order ID `cf_yr_...` sets `isYearly = true` and grants a full 365-day Pro subscription.
- **Remediation:**
  1. Enforce `customer_details.customer_id === user.id` strictly; reject fallback prefix matching.
  2. Verify that `payment_amount >= expectedPlanAmount` before invoking `fulfillProSubscription`.

---

### 🔴 Bug P0-5: OAuth State Cookie Header Dropped on Redirect
- **Location:** `apps/web/src/app/api/auth/instagram/callback/route.ts:37, 164`
- **Vulnerability:** `cookieStore.delete('ig_oauth_state')` is executed, but `NextResponse.redirect(...)` creates a fresh response object without forwarding the cookie deletion headers. The state cookie remains valid in the browser for up to 10 minutes.
- **Remediation:**
  ```typescript
  const response = NextResponse.redirect(`${appUrl}/dashboard?success=instagram_connected`);
  response.cookies.delete('ig_oauth_state');
  return response;
  ```

---

### 🔴 Bug P0-6: Webhook Worker Slowloris Vulnerability & Missing Rate Limiting
- **Location:** `apps/webhook-worker/src/index.ts:144-150`
- **Vulnerability:** A `while` loop sleeps for 25ms up to 5,000ms while waiting for in-flight slots to free. Under concurrent traffic spikes, thousands of connections are held open, exhausting Node.js file descriptors and event-loop timers.
- **Remediation:** Remove the sleep loop. If `inFlightMatchingCount >= MAX_CONCURRENT_MATCHING`, either return HTTP `429 Too Many Requests` / `503 Service Unavailable` immediately, or enqueue raw payloads directly to Redis for asynchronous worker consumption. Add `helmet()` and `express-rate-limit`.

---

## 6. VPS Sizing & Production Feasibility Analysis (1 vCPU / 2 GB RAM / 2 TB Bandwidth)

### 6.1 Hardware Specifications & Feasibility Verdict
- **Host Target:** 1 vCPU, 2048 MB Physical RAM, 2 TB Monthly Egress Bandwidth.
- **Verdict:** **HIGHLY FEASIBLE, BUT REQUIRES RIGOROUS OS HARDENING AND COMPOSE MEMORY TUNING.**
  If executed with the default `docker-compose.yml` (dev mode), the host will freeze due to Out-Of-Memory within minutes. With `docker-compose.prod.yml`, configured swap, and the concurrency limits below, the system will run smoothly and reliably.

---

### 6.2 Memory Budget Math (2,048 MB Host RAM)

```
Total Available RAM: 2048 MB
├── Host Operating System (Ubuntu 24.04 LTS + Systemd + Kernel): ~250 MB
├── Docker Daemon + Containerd Overhead: ~60 MB
├── Host Caddy / Nginx Reverse Proxy: ~30 MB
├── Buffer / Page Cache / Kernel Free Headroom: ~338 MB
└── Available for Docker Containers: ~1370 MB
```

#### Container Allocations in `docker-compose.prod.yml`:
1. **Redis Container (`redis:7-alpine`):**
   - Container Memory Limit (`REDIS_MEM_LIMIT`): `350M`
   - Redis Internal Max Memory (`REDIS_MAXMEMORY`): **`256mb`** (*Fix needed: was defaulting to `384mb`, which exceeded the container limit and caused OOM crashes!*)
   - Eviction Policy: `noeviction` (BullMQ requires noeviction to prevent losing queue states).
2. **Next.js Web Service (`apps/web`):**
   - Container Memory Limit (`WEB_MEM_LIMIT`): `380M`
   - Node Heap Max Old Space (`WEB_MAX_OLD_SPACE`): `300M`
3. **Webhook Ingress Worker (`apps/webhook-worker`):**
   - Container Memory Limit (`WORKER_MEM_LIMIT`): `240M`
   - Node Heap Max Old Space (`WORKER_MAX_OLD_SPACE`): `180M`
4. **Queue Consumer Worker (`apps/queue-consumer`):**
   - Container Memory Limit (`CONSUMER_MEM_LIMIT`): `400M`
   - Node Heap Max Old Space (`CONSUMER_MAX_OLD_SPACE`): `300M`

**Total Container Memory Limits:** $350\text{M} + 380\text{M} + 240\text{M} + 400\text{M} = 1,370\text{ MB}$.  
$1,370\text{ MB} + 340\text{ MB (Host/OS/Proxy)} = 1,710\text{ MB}$.  
**Headroom Remaining:** $\approx 338\text{ MB}$ unallocated physical buffer.

---

### 6.3 CPU Sizing & Concurrency on 1 vCPU
On a single vCPU, multi-threaded virtualization does not exist; all processes share time-sliced CPU cycles on one core.
- **Risks:** High BullMQ concurrency (`QUEUE_CONCURRENCY=50`) combined with active Next.js Server-Side Rendering and cryptographic HMAC verification will lead to high CPU contention and event-loop lag.
- **Recommended Production Tuning for 1 vCPU:**
  - `QUEUE_CONCURRENCY=15` (reduced from 50/25).
  - `MATCHING_MAX_CONCURRENT=25` (reduced from 100).
  - `CACHE_TTL_SECONDS=300` (retains high cache hit rates to protect database CPU).

---

### 6.4 Bandwidth Feasibility (2 TB / Month)
- **Egress Calculation:**
  - Meta Webhook delivery: Ingress $\approx 1.5\text{ KB}$ per comment.
  - Graph API Private Reply DM: Egress $\approx 1.0\text{ KB}$ per message.
  - Next.js SSR HTML + assets (with Cloudflare edge caching): $\approx 25\text{ KB}$ per page view.
  - **Volume at Scale:**
    - 100,000 DMs delivered per month: $100,000 \times 2.5\text{ KB} \approx 250\text{ MB}$.
    - 500,000 Page views per month: $500,000 \times 25\text{ KB} \approx 12.5\text{ GB}$.
- **Conclusion:** Expected monthly consumption is under **20 GB**. 2 TB of bandwidth is over **100× more than required**. Bandwidth is not a bottleneck.

---

### 6.5 Host OS Hardening Checklist (VPS Setup)
Before deploying Docker containers to the VPS, execute the following host preparation:

```bash
# 1. Update and install core utilities
sudo apt update && sudo apt upgrade -y
sudo apt install -y ufw fail2ban curl git unattended-upgrades

# 2. Configure 2 GB Swapfile (Crucial for 2 GB RAM VPS stability)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 3. Optimize Swappiness for low-memory VPS
sudo sysctl vm.swappiness=10
sudo sysctl vm.vfs_cache_pressure=50
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
echo 'vm.vfs_cache_pressure=50' | sudo tee -a /etc/sysctl.conf

# 4. Configure UFW Firewall (Only SSH, HTTP, HTTPS)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

# 5. Lock down .env file permissions
chmod 600 .env
```

---

### 6.6 Production Reverse Proxy Setup (Caddy)
`docker-compose.prod.yml` binds all services to loopback (`127.0.0.1:3000`, `127.0.0.1:3001`, `127.0.0.1:3002`). A host reverse proxy is required to handle automatic TLS and route requests.

Install Caddy on the host (`sudo apt install caddy`) and configure `/etc/caddy/Caddyfile`:

```caddy
yourdomain.com {
    # 1. Route Webhook Ingress directly to webhook-worker
    handle /api/webhooks/meta* {
        reverse_proxy 127.0.0.1:3001 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
        }
    }

    handle /api/webhooks/cashfree* {
        reverse_proxy 127.0.0.1:3001 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
        }
    }

    # 2. Route all other requests (Web app, SSR, Auth, APIs) to Next.js
    handle {
        reverse_proxy 127.0.0.1:3000 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
        }
    }

    # Security headers
    header {
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
    }

    # Compression
    encode zstd gzip
}
```

---

## 7. UI, UX, Structural Placement & Accessibility Audit

*Audited against modern web design standards and the `ui-ux-pro-max` design intelligence framework.*

### 7.1 Missing Next.js System Routes & SEO Assets
- ❌ **Missing `apps/web/src/app/loading.tsx`:**  
  When a user signs in or navigates to `/dashboard`, Next.js Server Components fetch user subscriptions and campaigns from Supabase. Without `loading.tsx`, the screen remains completely frozen without visual feedback. Add a polished skeleton loader with brand animation.
- ❌ **Missing `apps/web/src/app/global-error.tsx`:**  
  `error.tsx` catches errors inside page sub-trees, but cannot catch errors thrown inside the root `layout.tsx`. If root layout throws, users see a blank white browser error. Add `global-error.tsx`.
- ❌ **Missing `apps/web/src/app/robots.ts` & `sitemap.ts`:**  
  Next.js 15 supports automated metadata generation. Provide clean programmatic routes exporting `sitemap.xml` and `robots.txt` allowing indexing of `/`, `/privacy`, `/terms`, and `/data-deletion`.
- ❌ **Apple Touch Icon SVG Bug in `layout.tsx:61`:**  
  `layout.tsx` specifies `apple: "/favicon.svg"`. iOS devices and Safari **do not support SVG** for Apple Touch Icons. Devices require a 180×180 PNG (`/apple-touch-icon.png`).

---

### 7.2 Visual Token Drift & Color Inconsistencies
- **Stone / Orange Drift in `DeletionTrackerInput.tsx:41, 46`:**  
  The input field uses `border-stone-200 focus:border-orange-500` and `bg-stone-900`. The rest of the design system uses the warm editorial palette defined in `tailwind.config.ts` (`surface-200`, `brand-500`, `brand-600`). Replace hardcoded `stone` and `orange` utilities with standard design tokens.

---

### 7.3 Layout, Placement & Mobile Viewport Issues
- **Fixed Width Input Overflow in `CampaignList.tsx:190`:**  
  The search input specifies `className="w-44 pl-8 ..."`. On mobile devices (< 640px), this fixed width in a flex row alongside the status filters forces the "New Campaign" button to wrap onto a jagged second row. Update to responsive width: `w-full sm:w-64`.
- **Z-Index Scale Conflict:**  
  `CheckoutModal.tsx:174` uses arbitrary `z-[9999]`, while modals in `CampaignList.tsx:389, 425` use `z-50`. Standardize the z-index scale across all modal layers (`z-50` for dialogs, `z-60` for overlays/toasts).

---

### 7.4 Accessibility (a11y) Violations
- **Non-Interactive `<div>` in `CampaignBuilder.tsx:481-489`:**  
  The Instagram media selection grid renders posts as clickable `div` elements with `onClick={() => setSelectedMedia(item)}` without `role="button"`, `tabIndex={0}`, or an `onKeyDown` handler for `Enter` / `Space`. Keyboard-only users and screen readers cannot select media to automate. Convert to `<button type="button">` or add full ARIA attributes.
- **Icon Buttons Missing `aria-label`:**  
  Modal close icons, refresh buttons, and action icons in `CampaignBuilder.tsx` and `CampaignList.tsx` lack descriptive `aria-label` attributes.

---

### 7.5 Performance & Hydration Tuning
- **Heavy Demo Animation Blocking Initial Page SSR:**  
  `apps/web/src/app/page.tsx:20-30` imports `PhoneDemoAnimation` via `dynamic(..., { ssr: true })`. This forces the server to evaluate client animations during SSR, increasing HTML size and Time To First Byte (TTFB). Switch to `ssr: false` to allow immediate delivery of the landing page hero.

---

### 7.6 Brand Consistency & Marketing Claims
- **Brand Naming Divergence:**  
  The codebase uses "AutoDM" internally, while user-facing copy uses "Drop Autopilot" and "DropAutopilot". Footer text contains `© Drop Autopilot Inc.`, while legal terms refer to `Drop Autopilot`. Unify consumer-facing brand identity as **Drop Autopilot**.
- **Unsubstantiated Marketing Claims in `login/page.tsx:36`:**  
  Copy displays "1M+ DMs delivered · Trusted by 250+ creators worldwide". Regulators (FTC / ASCI) and Meta App Reviewers penalize unverified statistical vanity claims on pre-launch apps. Replace with honest product capability claims (e.g. "Zero passwords required · Official Meta Graph API · Instant automated replies").

---

## 8. Legal, Compliance, RBI & Meta Policy Audit

### 8.1 Meta Platform Terms & App Review Compliance
- **Requested Permissions:**  
  1. `instagram_business_basic`
  2. `instagram_business_manage_comments`
  3. `instagram_business_manage_messages`
- **Mandatory App Review Gates:**
  1. **Business Verification:** The Meta App Dashboard will not grant Advanced Access to messages until the owning business entity is verified. Requires an official business registration certificate matching the legal name and address.
  2. **Data Deletion Callback (`/api/webhooks/data-deletion`):** Must be registered under Facebook Login → Settings. It must respond to POST requests with JSON containing `{ url, confirmation_code }`. The status tracker (`/data-deletion?code=...`) must resolve publicly over HTTPS without requiring user authentication.
  3. **Human Agent Escalation:** Meta policies require that automated messaging systems provide an escalation path to a human agent. In Drop Autopilot, this is the native Instagram inbox. Ensure this wording is preserved in reviewer submissions.
  4. **Stale Guide Fix:** `META_VERIFICATION_GUIDE.md §7.3` states "No terms route". A comprehensive `/terms` route has since been added; update the guide to avoid confusion.

---

### 8.2 Indian Payment Gateway (Cashfree & RBI) Compliance
To receive live merchant approval from Cashfree and comply with Reserve Bank of India (RBI) digital commerce guidelines, the website must provide:
1. **Mandatory Refund & Cancellation Policy:** Cashfree requires an explicit refund policy visible before checkout. Add a dedicated section in `/terms` stating refund eligibility (e.g., 7-day money-back guarantee for unused accounts, cancellation terms).
2. **Operational Contact & Grievance Details:** Terms must specify a physical address, legal corporate entity name, customer support email (`support@dropautopilot.com`), and grievance officer details.
3. **Transparent Currency & Taxes:** Display INR amounts with explicit statements regarding whether taxes (GST 18%) are inclusive or exclusive.

---

### 8.3 Privacy, GDPR & Subprocessor Disclosures
Update `/privacy` to include a transparent third-party subprocessor table:
- **Supabase Inc.** (Cloud PostgreSQL database & Authentication hosting)
- **Cashfree Payments India Pvt. Ltd.** (Payment processing & billing)
- **Resend Inc.** (Transactional email delivery)
- **Meta Platforms, Inc.** (Instagram Graph API infrastructure)
- **Hosting Provider / Cloud VPS** (Container execution infrastructure)

---

## 9. Prioritized Remediation Roadmap (P0, P1, P2)

### 🔴 Phase 1: P0 Critical Blockers (Fix Before Production Launch)
- [ ] **SQL Migration:** Create and push migration `20260905000000_production_fixes.sql`:
  1. Re-apply `REVOKE ... FROM PUBLIC, anon` and `GRANT ... TO authenticated, service_role` on `create_campaign_atomic`.
  2. Permit `service_role` execution when `auth.role() = 'service_role'`.
  3. Expand `webhook_events.source` check constraint to include `'cashfree'`.
  4. Expand `subscriptions.plan` check constraint to include `'enterprise'`.
  5. Add `UNIQUE (provider, payment_id)` and `UNIQUE (provider, order_id)` to `payment_transactions`.
- [ ] **Payment Security:**
  1. In `dashboard/page.tsx:111`, require `customer_details.customer_id === user.id`. Remove prefix-only fallback.
  2. In `create-order`, persist requested billing interval; verify `payment_amount >= plan_price` before calling `fulfillProSubscription`.
- [ ] **Worker Ingress Hardening:**
  1. Remove the 25ms sleep loop in `webhook-worker/src/index.ts`. Return HTTP 429/503 or enqueue asynchronously.
  2. Install `helmet` and `express-rate-limit` on webhook worker endpoints.
  3. Strip HMAC signatures and sensitive customer payload fields from log outputs.
- [ ] **BullMQ Connection Fix:**
  1. In `queue-consumer/src/index.ts`, give each BullMQ Worker (`worker`, `paymentWorker`, `maintenanceWorker`) its own dedicated Redis connection.
- [ ] **OAuth Cookie Delete Fix:**
  1. In `api/auth/instagram/callback/route.ts`, attach `.cookies.delete('ig_oauth_state')` directly to the `NextResponse.redirect` object.
- [ ] **Auth Rate Limiting:**
  1. In `actions/auth.ts`, fail-closed on authentication attempts if Redis is offline, or implement local in-memory fallback.
- [ ] **Git Tree Cleanup:**
  1. Restore or remove deleted `docs/*.md`.
  2. Commit `docker-compose.prod.yml`, `META_SUBMISSION_PACKAGE.md`, and repopulate `README.md`.

---

### 🟡 Phase 2: P1 Reliability & Operational Polish (Week 1–2)
- [ ] **Lossless Stats Sync:** In `queue-consumer/src/index.ts`, update `syncStatsToSupabase` to read dirty items before removing them, using `SREM` only after Supabase RPC succeeds.
- [ ] **Graph API Token Security:** Move `access_token` from URL query parameters to `Authorization: Bearer <token>` in `packages/shared/src/instagram-client.ts`.
- [ ] **Meta Hard Error Scoping:** Restrict `isHardError` in `process-message.ts` to error code `190` to avoid accidental account disconnections.
- [ ] **Token Cache LRU:** Replace `Map` in `process-message.ts` with an LRU cache capped at 1,000 items.
- [ ] **CI Pipeline Hardening:** In `.github/workflows/deploy.yml`, add `pnpm lint`, `pnpm typecheck`, and `pnpm build` steps before `build-and-push`. Add post-deployment `curl` health checks.
- [ ] **Campaign Builder Default:** Remove `https://yourwebsite.com/access` default in `CampaignBuilder.tsx`.

---

### 🔵 Phase 3: P2 UI, UX, Accessibility & Legal Polish (Week 2–4)
- [ ] **Next.js System Files:** Create `loading.tsx`, `global-error.tsx`, `robots.ts`, `sitemap.ts`, and provide `apple-touch-icon.png` (180×180).
- [ ] **Design Tokens:** Clean up `stone/orange` references in `DeletionTrackerInput.tsx`.
- [ ] **Responsive Search:** Change `w-44` to `w-full sm:w-64` in `CampaignList.tsx`.
- [ ] **Modal Stacking:** Align `CheckoutModal.tsx` z-index from `z-[9999]` to `z-50`.
- [ ] **Accessibility:** Convert media picker divs in `CampaignBuilder.tsx` to accessible buttons.
- [ ] **Hero Performance:** Set `ssr: false` on `PhoneDemoAnimation` in landing page.
- [ ] **Legal & Compliance:** Add Refund Policy, physical operational address, and subprocessor list to `/terms` and `/privacy`. Update `META_VERIFICATION_GUIDE.md §7.3`.

---

## 10. Production Deployment Runbook & Verification Commands

### Step 1: Pre-Deploy Git Tree Verification (Local)
```powershell
# Ensure working directory is clean
git status

# Verify tests, typechecks, and linters pass locally
pnpm test
pnpm typecheck
pnpm lint
```

### Step 2: Database Migration Push (Supabase Cloud)
```bash
# Push the new production fixes migration to remote Supabase project
supabase db push
```

### Step 3: Deployment Execution on VPS
```bash
# SSH into production VPS
ssh deploy@<vps-ip>

# Navigate to project directory
cd /home/deploy/AutoDM

# Pull latest master commits
git pull origin master

# Verify permissions on secrets
chmod 600 .env

# Authenticate Docker to GitHub Container Registry
echo "$GHCR_PAT" | docker login ghcr.io -u <github-username> --password-stdin

# Pull tuned production images
docker compose -f docker-compose.prod.yml pull

# Recreate containers with zero downtime
docker compose -f docker-compose.prod.yml up -d --remove-orphans

# Clean up stale untagged Docker images
docker image prune -f --filter "until=48h"
```

### Step 4: Health-Check Verification Verification Gate
```bash
# Verify Web service health (port 3000)
curl -fsS http://127.0.0.1:3000/api/health || echo "Web healthcheck failed"

# Verify Webhook Worker health (port 3001)
curl -fsS http://127.0.0.1:3001/health || echo "Worker healthcheck failed"

# Verify Queue Consumer health (port 3002)
curl -fsS http://127.0.0.1:3002/health || echo "Consumer healthcheck failed"

# Verify Redis PONG and memory usage
docker compose -f docker-compose.prod.yml exec redis redis-cli ping
docker compose -f docker-compose.prod.yml exec redis redis-cli info memory
```

---
*Report compiled autonomously by Antigravity AI — Full Production Verification Complete.*

# AutoDM — Comprehensive Maintenance & Engineering Guide

> **Target Audience:** Maintainers, core contributors, and DevOps engineers managing and extending the AutoDM platform.  
> **Last Updated:** August 2026

---

## Table of Contents
1. [Architecture & System Flow Overview](#1-architecture--system-flow-overview)
2. [Environment Variables & Secret Configuration Audit](#2-environment-variables--secret-configuration-audit)
3. [Environment Files Management Strategy](#3-environment-files-management-strategy)
4. [Local Development & Testing Workflow (Windows / Host)](#4-local-development--testing-workflow-windows--host)
5. [Code Audit: Non-Production Items & Configuration Switches](#5-code-audit-non-production-items--configuration-switches)
6. [Feature Development & Shipping Guidelines](#6-feature-development--shipping-guidelines)
7. [Database Migrations & Schema Evolution](#7-database-migrations--schema-evolution)
8. [Queue, Redis & Rate-Limit Maintenance](#8-queue-redis--rate-limit-maintenance)
9. [Instagram Token Lifecycle & Meta Graph API Maintenance](#9-instagram-token-lifecycle--meta-graph-api-maintenance)
10. [Monitoring, Log Triaging & Dead-Letter Queue (DLQ) Recovery](#10-monitoring-log-triaging--dead-letter-queue-dlq-recovery)

---

## 1. Architecture & System Flow Overview

AutoDM is built as a modular TypeScript monorepo managed via `pnpm` workspaces.

```
                  ┌────────────────────────────────────────────────────────┐
                  │                   Instagram / Meta                     │
                  │   - Webhook Push (Comments)                            │
                  │   - Graph API (OAuth, Media, Private Reply DMs)        │
                  └───────────────▲────────────────────────▲───────────────┘
                                  │                        │
               Webhook Event (POST)               Private Reply (POST)
                                  │                        │
┌───────────────────────────────┐ │                        │ ┌───────────────────────────────┐
│     apps/webhook-worker       │─┘                        └─│      apps/queue-consumer      │
│  - Port 3001                  │                            │  - BullMQ Worker (x50 conc)   │
│  - HMAC-SHA256 Verification   │──┐                      ┌──│  - Account & User Throttling  │
│  - 24h Comment Deduplication  │  │                      │  │  - Lossless Stats Aggregator  │
│  - Singleflight Cache Match   │  │                      │  └───────────────┬───────────────┘
└───────────────────────────────┘  │                      │                  │
                                   │  ┌────────────────┐  │                  │ Batch DB Sync
                                   └─►│  Redis 7 (LRU) │◄─┘                  │ (Every 5 min)
                                      │  - SEND_QUEUE  │                     ▼
                                      │  - Rate Limits │     ┌───────────────────────────────┐
                                      │  - Aggregators │     │       Supabase Database       │
                                      └────────────────┘     │  - Postgres 15 + RLS          │
                                              ▲              │  - Atomic RPCs & Row Locking  │
┌───────────────────────────────┐             │              │  - Isolated instagram_tokens  │
│           apps/web            │             │              └───────────────▲───────────────┘
│  - Next.js 14 Dashboard       │─────────────┘                              │
│  - SSR Auth & Middleware      │                                            │
│  - Campaign Builder & Resolver│────────────────────────────────────────────┘
└───────────────────────────────┘
```

### Flow Breakdown:
1. **Webhook Ingestion (`apps/webhook-worker`)**:
   - Listens on `POST /api/webhooks/meta`.
   - Verifies raw request body with `X-Hub-Signature-256` using constant-time HMAC-SHA256 (`packages/shared/src/crypto-compare.ts`).
   - Pipelined deduplication in Redis (`seen:comment:<id>`) prevents processing duplicated webhook deliveries.
   - Cache-aside lookup for active campaigns matching `media_id` with singleflight mutex locks to prevent PostgreSQL connection saturation.
   - Enqueues valid keyword matches to Redis BullMQ `SEND_QUEUE` using `jobId: comment-<comment_id>`.

2. **Queue Consumer (`apps/queue-consumer`)**:
   - Dequeues jobs from `SEND_QUEUE`.
   - Enforces sliding-window rate limits (600 sends/hour per IG account) via Redis Lua script (`apps/queue-consumer/src/throttle.ts`).
   - Enforces 24-hour single-send limit per commenter per campaign.
   - Enforces Free Tier monthly cap (100 DMs/mo) using atomic Redis pre-increment with rollback on failure.
   - Fetches access token from isolated `instagram_tokens` table via Supabase service role.
   - Dispatches DM via Instagram Graph API `POST /me/messages` (`sendPrivateReply`).
   - Syncs campaign and user stats to Supabase every 5 minutes in lossless batches (`bulk_update_campaign_stats`, `bulk_update_subscription_stats`).

3. **Dashboard & Web Client (`apps/web`)**:
   - Next.js 14 App Router dashboard on port 3000.
   - Server Actions handle campaign creation with atomic PostgreSQL RPC (`create_campaign_atomic`) preventing TOCTOU plan-bypass race conditions.
   - Resolves post thumbnails directly from Graph API or via pasted URLs.

---

## 2. Environment Variables & Secret Configuration Audit

Below is the verified breakdown of every environment variable in the codebase, exactly which files consume it, what it is responsible for, and what happens if it is misconfigured:

### 1. `NEXT_PUBLIC_APP_URL`
- **Responsible for:** Canonical public URL of the web dashboard.
- **Code Consumed In:**
  - `apps/web/src/app/actions/auth.ts`: Used to construct `emailRedirectTo: \`${process.env.NEXT_PUBLIC_APP_URL}/auth/callback\`` for Supabase signup email confirmation.
  - `apps/web/src/app/actions/instagram.ts`: Used to construct the OAuth `redirect_uri` sent to Meta (`${appUrl}/api/auth/instagram/callback`).
  - `apps/web/src/app/api/auth/instagram/callback/route.ts`: Used as the redirect destination after OAuth handshake (`${appUrl}/dashboard?success=...`).
  - `apps/web/src/app/auth/callback/route.ts`: Fallback redirect host for user authentication.
- **Impact if Misconfigured:** Instagram OAuth callback will fail with `redirect_uri_mismatch`, and Supabase confirmation links will redirect users to the wrong domain.

### 2. `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Responsible for:** Supabase project endpoint and public anonymous JWT key.
- **Code Consumed In:**
  - `packages/db/src/client.ts` (`createBrowserClient` for browser-side queries).
  - `packages/db/src/server.ts` (`createNextServerClient` for SSR user session validation).
  - `apps/web/src/middleware.ts` (Next.js auth session cookie refresh).
- **Impact if Misconfigured:** Dashboard authentication and all database read operations fail immediately with connection errors.

### 3. `SUPABASE_SERVICE_ROLE_KEY`
- **Responsible for:** Master administrative key that bypasses PostgreSQL Row Level Security (RLS).
- **Code Consumed In:**
  - `packages/db/src/server.ts` (`createServiceClient`).
  - `apps/webhook-worker/src/index.ts` & `match-campaigns.ts`: Fetches active campaigns and connection status.
  - `apps/queue-consumer/src/index.ts` & `process-message.ts`: Reads access tokens from `instagram_tokens`, writes to `dead_letters`, and syncs aggregate stats.
  - `apps/web/src/app/actions/campaigns.ts` & `api/auth/instagram/callback/route.ts`: Securely fetches/stores Instagram tokens.
- **Security Rule:** **CRITICAL SECRET.** Must NEVER be imported into client components or exposed to the browser.

### 4. `SUPABASE_URL`
- **Responsible for:** Direct backend Supabase URL override for worker containers.
- **Code Consumed In:** `apps/webhook-worker/src/match-campaigns.ts` and `apps/queue-consumer/src/index.ts`.
- **Fallback:** Automatically falls back to `NEXT_PUBLIC_SUPABASE_URL` if omitted.

### 5. `META_APP_ID`
- **Responsible for:** Meta Application ID registered in the Meta Developer Portal.
- **Code Consumed In:**
  - `apps/web/src/app/actions/instagram.ts`: Builds Meta OAuth authorization URL (`client_id=${clientId}`).
  - `apps/web/src/app/api/auth/instagram/callback/route.ts`: Exchanges auth code for access token.
  - `apps/web/src/app/actions/campaigns.ts` & `apps/queue-consumer/src/process-message.ts`: Passes ID to `createInstagramClient`.
- **Impact if Misconfigured:** Instagram account connection OAuth screen will show "Invalid App ID".

### 6. `META_APP_SECRET`
- **Responsible for:** Cryptographic secret for verifying webhook signatures and exchanging OAuth tokens.
- **Code Consumed In:**
  - `apps/webhook-worker/src/verify-signature.ts`: Validates `X-Hub-Signature-256` HMAC-SHA256 header in constant time (`verifyHmacSha256`).
  - `apps/web/src/app/actions/instagram.ts`: Signs OAuth state payloads to prevent CSRF.
  - `apps/web/src/app/api/auth/instagram/callback/route.ts`: Exchanges short-lived token for 60-day long-lived token.
  - `apps/queue-consumer/src/process-message.ts`: Used by Instagram Graph API client.
- **Security Rule:** **CRITICAL SECRET.** Protects against forged webhook deliveries and state tampering.

### 7. `META_WEBHOOK_VERIFY_TOKEN`
- **Responsible for:** Custom verification token shared between your Webhook Worker and Meta Developer Console.
- **Code Consumed In:** `apps/webhook-worker/src/index.ts` (`GET /api/webhooks/meta`).
- **Impact if Misconfigured:** Meta Webhook setup will fail with "Verification token mismatch".

### 8. `INSTAGRAM_API_VERSION`
- **Responsible for:** Meta Graph API version string (e.g. `v26.0`).
- **Code Consumed In:** `packages/shared/src/instagram-client.ts` (default: `v26.0`).

### 9. `REDIS_URL` & `REDIS_PASSWORD`
- **Responsible for:** Connection string and authentication password for Redis.
- **Code Consumed In:**
  - `apps/webhook-worker/src/index.ts`: BullMQ `SEND_QUEUE` and 24h comment deduplication.
  - `apps/queue-consumer/src/index.ts`: Worker dequeue loop, sliding-window rate limiters, and dirty-set stats buffers.
  - `apps/web/src/app/actions/campaigns.ts`: Cache invalidation and media caching.
  - `docker-compose.yml`: Redis container initialization with `--requirepass`.

### 10. `QUEUE_CONCURRENCY`
- **Responsible for:** Number of simultaneous BullMQ jobs processed by `queue-consumer` (default: `50`).
- **Code Consumed In:** `apps/queue-consumer/src/index.ts`.

### 11. `THROTTLE_ACCOUNT_PER_HOUR` & `THROTTLE_PER_COMMENTER_WINDOW_SECONDS`
- **Responsible for:** Anti-spam and rate limiting parameters for outbound DMs.
  - `THROTTLE_ACCOUNT_PER_HOUR`: Max DMs per connected IG account per hour (default: `600`, below Meta's 750/hr hard cap).
  - `THROTTLE_PER_COMMENTER_WINDOW_SECONDS`: Cooldown window before a commenter can receive another DM on the same campaign (default: `86400` = 24h).
- **Code Consumed In:** `apps/queue-consumer/src/throttle.ts`.

### 12. `AUTH_RATE_LIMIT_IP_MAX`, `AUTH_RATE_LIMIT_EMAIL_MAX` & `AUTH_RATE_LIMIT_WINDOW_SECONDS`
- **Responsible for:** Configurable Redis-backed rate limiting for user authentication endpoints (login and signup):
  - `AUTH_RATE_LIMIT_IP_MAX`: Max login/signup attempts per IP address per window (default: `10`).
  - `AUTH_RATE_LIMIT_EMAIL_MAX`: Max login/signup attempts per email address per window (default: `5`).
  - `AUTH_RATE_LIMIT_WINDOW_SECONDS`: Cooldown window duration in seconds (default: `900` = 15 minutes).
- **Code Consumed In:** `apps/web/src/app/actions/auth.ts`.

### 13. `DEBUG_LOGS` or `DEBUG`
- **Responsible for:** Toggling verbose debug output for incoming webhooks and queue jobs.
- **Code Consumed In:** `apps/webhook-worker/src/index.ts` and `apps/queue-consumer/src/index.ts`.

### 14. `OUTPUT_STANDALONE`
- **Responsible for:** Instructing Next.js to compile a standalone distribution for Docker containers.
- **Code Consumed In:** `apps/web/next.config.mjs`.

### 15. `DODO_PAYMENTS_*`
- **Responsible for:** Placeholders for future subscription billing integration (API Key, Webhook Secret, Product ID, Test/Live Environment).
- **Code Referenced In:** `packages/db` schema, `packages/shared/src/plans.ts`.

---

## 3. Environment Files Management Strategy

### How Many `.env` Files Should You Maintain?

Maintain **two active contexts** depending on whether you run locally on your host OS or in Docker containers:

```
AutoDM/
├── .env                  <-- PRIMARY SINGLE SOURCE OF TRUTH (used by Docker Compose & Workers)
├── .env.example          <-- Committed template for team & CI/CD (NEVER contains real secrets)
└── apps/
    └── web/
        └── .env.local    <-- (Optional) Used ONLY when running Next.js locally outside Docker
```

### Golden Rules for Secret Management:
1. **Never commit `.env` or `.env.local` to Git.** Both are listed in `.gitignore`.
2. **When running with Docker (`docker-compose up`):** Only the root `.env` file is loaded by all containers via `env_file: - .env`.
3. **When running Next.js locally on Windows (`pnpm dev`):** Next.js will automatically pick up `apps/web/.env.local` or the root `.env`.

---

## 4. Local Development & Testing Workflow (Windows / Host)

To test the entire application locally on Windows before touching production:

### Prerequisites:
- Node.js 22+ & pnpm (`npm install -g pnpm`)
- Docker Desktop for Windows (with WSL2 backend enabled)
- Ngrok CLI (`choco install ngrok` or downloaded from ngrok.com)

### Step 1: Start Redis
You can run Redis in the background using Docker:
```powershell
docker run -d --name autodm-redis -p 6379:6379 redis:7-alpine
```

### Step 2: Install Dependencies & Build Packages
In the repository root:
```powershell
pnpm install
pnpm --filter @AutoDM/shared build
pnpm --filter @AutoDM/db build
```

### Step 3: Run Services in Separate Terminal Tabs

**Terminal 1 — Next.js Dashboard:**
```powershell
pnpm --filter @AutoDM/web dev
# Runs on http://localhost:3000
```

**Terminal 2 — Webhook Worker:**
```powershell
pnpm --filter @AutoDM/webhook-worker dev
# Runs on http://localhost:3001
```

**Terminal 3 — Queue Consumer:**
```powershell
pnpm --filter @AutoDM/queue-consumer dev
# Listens for BullMQ jobs from Redis
```

### Step 4: Expose Local Webhook Worker to Meta via Ngrok
In a 4th terminal:
```powershell
ngrok http 3001
```
Ngrok will give you an HTTPS URL: `https://xxxx-xx-xx.ngrok-free.app`.

---

## 5. Code Audit: Non-Production Items & Configuration Switches

When switching between **Local Testing** and **Production Deployment**, review these specific lines and external portal settings:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               CONFIGURATION MATRIX                                     │
├──────────────────────────────┬────────────────────────────┬────────────────────────────┤
│ Configuration / Setting      │ Local Testing Value        │ Production VM Value        │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ NEXT_PUBLIC_APP_URL          │ https://xyz.ngrok-free.app │ https://dropautopilot.com  │
│                              │ (or http://localhost:3000) │                            │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ REDIS_URL                    │ redis://localhost:6379     │ redis://:PASSWORD@redis... │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ REDIS_PASSWORD               │ AutoDMSecurePass           │ <strong-random-password>   │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ DEBUG_LOGS                   │ true                       │ false                      │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ Meta OAuth Redirect URI      │ https://xyz.ngrok-free.app │ https://dropautopilot.com  │
│ (In Meta Developer Console)  │ /api/auth/instagram/       │ /api/auth/instagram/       │
│                              │ callback                   │ callback                   │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ Meta Webhook Callback URL    │ https://xyz.ngrok-free.app │ https://dropautopilot.com  │
│ (In Meta Developer Console)  │ /api/webhooks/meta         │ /api/webhooks/meta         │
├──────────────────────────────┼────────────────────────────┼────────────────────────────┤
│ Supabase Auth Redirect URLs  │ http://localhost:3000/**   │ https://dropautopilot.com  │
│ (In Supabase Auth Settings)  │ https://*.ngrok-free.app/**│ /auth/callback             │
└──────────────────────────────┴────────────────────────────┴────────────────────────────┘
```

### Code Locations to Verify:
1. **`apps/web/src/app/actions/instagram.ts` (Line 39)**:
   - Sets `secure: process.env.NODE_ENV === 'production'` for the OAuth state cookie.
   - When testing locally on `localhost:3000` (HTTP), `NODE_ENV` is `development`, allowing cookie transport without HTTPS. In production, HTTPS is strictly enforced.
2. **`apps/web/src/app/api/auth/instagram/callback/route.ts` (Line 14)**:
   - Uses `process.env.NEXT_PUBLIC_APP_URL || origin`. Ensure `NEXT_PUBLIC_APP_URL` matches your actual accessible host.
3. **`docker-compose.yml` (Line 14)**:
   - Ensure `${REDIS_PASSWORD}` in `.env` is populated with a custom secret on the production server.

---

## 6. Feature Development & Shipping Guidelines

### Workspace Package Rules:
- **Always build dependent packages first**: `@AutoDM/shared` and `@AutoDM/db` must be compiled before testing or building `apps/*`.
- **Run Typechecking across all packages**:
  ```powershell
  pnpm typecheck
  ```
- **Run Automated Tests**:
  ```powershell
  pnpm test
  ```

### Adding New Packages or Dependencies:
- To add a dependency to a specific app:
  ```powershell
  pnpm --filter @AutoDM/web add <package-name>
  ```
- To add a workspace package (e.g. `@AutoDM/shared`) to an app:
  ```json
  "dependencies": {
    "@AutoDM/shared": "workspace:*"
  }
  ```

### Branching & Shipping Workflow:
1. `git checkout -b feature/your-feature-name`
2. Implement code & corresponding unit tests in `src/__tests__/`.
3. Verify builds: `pnpm build`.
4. Run tests: `pnpm test`.
5. Open PR -> Merge to `main`.

---

## 7. Database Migrations & Schema Evolution

All database changes are tracked in `supabase/migrations/`.

### Migration Best Practices:
1. **Never edit existing migration files that have already been applied in production.**
2. **Create a new migration file** with the standard naming convention: `YYYYMMDDHHMMSS_<description>.sql`.
3. **Always enable RLS** on new tables:
   ```sql
   alter table public.new_table enable row level security;
   ```
4. **Isolate sensitive credentials** (like tokens or API keys) into service-role-only tables with no public SELECT policies.
5. **Regenerate TypeScript database types**:
   ```powershell
   supabase gen types typescript --linked > packages/db/src/types.ts
   ```

---

## 8. Queue, Redis & Rate-Limit Maintenance

### Redis Key Conventions Used in AutoDM:
- `seen:comment:<comment_id>`: 24h TTL deduplication key.
- `cache:campaigns:<media_id>`: 5m TTL cached campaign list for a post.
- `lock:campaigns:<media_id>`: 5s singleflight mutex lock.
- `cache:campaign_by_id:<id>`: 5m TTL campaign lookup.
- `cache:ig_account:<id>`: 5m TTL Instagram account metadata (never caches access token).
- `cache:subscription:<user_id>`: 5m TTL subscription status.
- `rl:account:<ig_account_id>:hour`: Sorted Set for 1-hour sliding-window rate limits.
- `rl:commenter:<campaign_id>:<commenter_id>`: 24h key to throttle repeat commenter DMs.
- `stats:campaign_dms:<campaign_id>`: Buffer counter incremented on every sent DM.
- `stats:user_month_dms:<user_id>:<YYYY_M>`: User monthly counter.
- `dirty:campaigns` & `dirty:users`: Redis sets of entity IDs with pending database syncs.

### Emergency Queue Operations:
If the queue gets backed up or needs inspection:
```bash
# Connect to Redis CLI in container
docker exec -it autodm-redis redis-cli -a AutoDMSecurePass

# Check queue length
LLEN bull:SEND_QUEUE:wait
LLEN bull:SEND_QUEUE:active

# Flush temporary campaign caches (safe, will repopulate on next request)
KEYS cache:* | xargs redis-cli -a AutoDMSecurePass DEL
```

---

## 9. Instagram Token Lifecycle & Meta Graph API Maintenance

### Long-Lived Token Characteristics:
- Instagram user tokens obtained via `ig_exchange_token` are valid for **60 days**.
- The database records `token_expires_at`.
- The dashboard automatically alerts users when token expiration is less than 7 days (`isExpiringSoon`).

### Meta API Error Codes & Handling:
| Code | Reason | AutoDM Recovery Action |
|---|---|---|
| `190` | Token expired or user changed password / revoked permission | Marks account `connection_status = 'needs_reconnect'`, invalidates Redis cache, logs `meta_hard_error`. |
| `4` / `APP_LIMIT_90` | Global Meta App Rate Limit reached (90%+ quota) | BullMQ worker delays job with exponential backoff (2m+). |
| `32` / `613` / `PAGE_LIMIT_90` | Instagram Account Rate Limit reached | BullMQ worker delays job by 1 minute with backoff. |
| `already has a reply` / `-1` | Comment was already answered via DM | Treated as idempotent success. BullMQ job completes without error. |

---

## 10. Monitoring, Log Triaging & Dead-Letter Queue (DLQ) Recovery

### Viewing Live Logs in Docker:
```bash
# All services
docker-compose logs -f

# Queue consumer only (DM sends, throttles, DLQ)
docker-compose logs -f queue-consumer

# Webhook worker only (incoming Meta requests)
docker-compose logs -f webhook-worker
```

### Inspecting Dead Letters in Supabase:
When a job fails after 5 retries, it is archived to `public.dead_letters`:
```sql
SELECT id, queue_name, payload->>'comment_id' as comment_id, error, created_at
FROM public.dead_letters
ORDER BY created_at DESC
LIMIT 50;
```

To replay or investigate failed comments, inspect the `payload` JSONB column which contains the original `SendQueueMessage`.

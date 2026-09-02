# Production Preflight Code Audit & Gap Analysis Report
**Project:** AutoDM (DropAutopilot) Monorepo  
**Auditor:** Senior Fullstack Systems Architect & Security Reviewer  
**Audit Date:** September 3, 2026  
**Target Environments:** Production VPS / Cloudflare / Docker Compose / Supabase / Redis  

---

## 1. Executive Summary & Production Readiness Verdict

### Verdict: ⚠️ CONDITIONAL PASS — NOT PRODUCTION READY UNTIL CRITICAL BLOCKERS ARE REMEDIED

The AutoDM codebase demonstrates impressive architectural maturity in its core foundation:
- **Clean Distributed System Boundaries:** Webhook ingestion (`apps/webhook-worker`), queuing/rate-limiting (`apps/queue-consumer`), and UI/SSR (`apps/web`).
- **Cryptographic Security:** Constant-time HMAC-SHA256 signature verification (`verifyMetaSignature`, `verifyCashfreeSignature`), timing-safe comparisons, and HMAC-signed OAuth state cookies.
- **Database & RLS Integrity:** Supabase PostgreSQL migrations isolate tokens to a dedicated table (`instagram_tokens`), use atomic stored procedures (`create_campaign_atomic`), and employ set-based bulk updates (`bulk_update_campaign_stats`).
- **Resilience:** Redis sliding-window Lua rate limiters, cache-aside deduplication with singleflight locks, and automated daily token refresh jobs.

However, a deep forensic scan across all packages and configuration files reveals **critical vulnerabilities, quota bypass bugs, business logic flaws in subscriptions, and deployment configuration defects** that will cause runtime failure, security regressions, or loss of customer billing integrity in production.

---

## 2. Monorepo Structural Inventory: What Is Required vs What Is Junk / Dead Code

### 2.1 Essential Components (REQUIRED)
| Path | Role | Status |
| :--- | :--- | :--- |
| `apps/web/` | Next.js 15 App Router frontend, SSR dashboard, auth actions, payment endpoints | **Core Required** |
| `apps/webhook-worker/` | Express.js worker for Meta & Cashfree webhook ingestion, signature validation, BullMQ publisher | **Core Required** |
| `apps/queue-consumer/` | BullMQ message worker, Meta Graph API client, token-refresh cron, payment fulfillment | **Core Required** |
| `packages/db/` | Supabase client factories (`createNextServerClient`, `createServiceClient`), DB types | **Core Required** |
| `packages/shared/` | Shared contracts, Logger, Instagram client, Plan limits, HMAC comparison | **Core Required** |
| `supabase/migrations/` | 9 versioned SQL migrations establishing tables, RLS, indexes, and RPCs | **Core Required** |

---

### 2.2 Junk, Dead Code, Unused Files & Redundancies (REMOVE / FIX)

#### 1. Orphaned / Uncommitted Deleted Components in Working Tree
In the local git state, several components were deleted but should be permanently cleaned from repository history:
- `apps/web/src/components/Reveal.tsx` — Dead animation wrapper.
- `apps/web/src/components/landing/CampaignVisualizer.tsx` — Replaced by `PhoneDemoAnimation.tsx`.
- `apps/web/src/components/landing/FlowingWorkflow.tsx` — Dead landing section.
- `apps/web/src/components/landing/LiveCounter.tsx` — Dead landing component.
- `apps/web/src/types/cashfree.d.ts` — Deleted; Cashfree drop-in SDK removed in favor of hosted links.

#### 2. Stray TypeScript Build Artifacts
Untracked `.tsbuildinfo` files exist in source folders rather than being ignored:
- `apps/web/tsconfig.tsbuildinfo` (191 KB)
- `apps/web/tsconfig.probe.tsbuildinfo` (58 KB)  
*Fix:* Verify `.gitignore` matches `*.tsbuildinfo` and remove these files from the source tree.

#### 3. Obsolete Type Definitions
- `packages/db/src/index.ts` (Line 40):
  ```typescript
  export type InstagramAccountPublic = Omit<InstagramAccountRow, "access_token">;
  ```
  `access_token` was dropped from `instagram_accounts` in migration `20260823000000_security_hardening.sql`. This `Omit` is a no-op dead type.

#### 4. Duplicate Font Ingestion
- `apps/web/src/app/globals.css` (Line 6):
  ```css
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&display=swap');
  ```
  `apps/web/src/app/layout.tsx` (Lines 5–10) *already* loads `Plus_Jakarta_Sans` via Next.js `next/font/google`, which self-hosts the font. The `@import` in `globals.css` generates an unnecessary, render-blocking external network call and violates strict Content Security Policy headers.

#### 5. Redundant In-Memory Redis Connections in Webhook Worker
- `apps/webhook-worker/src/index.ts` (Lines 30 & 34):
  Instantiates two separate `IORedis` connections (`redis` and `redisConnection`) to the same server in a single-threaded process. One client is sufficient for BullMQ queues, and another for pipeline dedup.

#### 6. Inactive / Dormant Dodo Payments Code
- Dodo Payments configuration and API handlers in `apps/web/src/app/api/payments/create-order/route.ts` (Lines 85–97), `packages/shared/src/plans.ts`, and `CheckoutModal.tsx` are dormant ("Phase 2 Ready"). They add dead branches and user-facing error text referring to "DropAutopilot".

---

## 3. Critical Production Negatives & Vulnerabilities (MUST FIX BEFORE LAUNCH)

### 🔴 ISSUE 1: Content Security Policy (CSP) Font & Payment Gateway Blocker
- **Files Affected:** `apps/web/next.config.mjs` (Lines 12–24)
- **Severity:** CRITICAL (Breaks styling & payment gateways in production)
- **Problem:**
  ```javascript
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    ...
  ].join('; ');
  ```
  1. `font-src` only allows `'self' data:`. Because `globals.css` imports Google Fonts, the browser tries to fetch font binaries from `https://fonts.gstatic.com`. The CSP will **block the font from downloading**, throwing CSP violation errors in the production console.
  2. `connect-src` only permits `https://*.supabase.co`. If Cashfree SDKs, analytics, or self-hosted Supabase instances (custom domain like `db.yourdomain.com`) are used, all client fetch/XHR requests will be blocked.
- **Remediation:**
  Remove the `@import` from `globals.css` (relying on self-hosted `next/font/google`). Add `https://fonts.gstatic.com` to `font-src`, and expand `connect-src` to include `https://*.cashfree.com` and custom Supabase domains.

---

### 🔴 ISSUE 2: Free Tier Quota Bypass via Campaign Status Toggle (IDOR / Quota Exploit)
- **Files Affected:** `apps/web/src/app/actions/campaigns.ts` (Lines 293–334)
- **Severity:** HIGH (Business Logic / Plan Cap Bypass)
- **Problem:**
  When creating a campaign, `create_campaign_atomic` strictly enforces that Free users cannot have more than 1 campaign. However, when toggling a campaign status in `toggleCampaignStatus`:
  ```typescript
  const nextStatus = campaign.status === 'active' ? 'paused' : 'active';

  const { data: updated, error } = await supabase
    .from('campaigns')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', campaignId)
    .eq('user_id', user.id);
  ```
  There is **zero quota validation** when `nextStatus === 'active'`. A free-tier user can create Campaign A, pause it, create Campaign B, pause it, repeat 100 times, and then click "Unpause" on all of them. All 100 campaigns will become active simultaneously in Postgres, completely defeating the Free plan limit!
- **Remediation:**
  Before setting `status = 'active'`, query the user's subscription and active campaign count. If the user is on the Free tier and already has 1 active campaign, reject the update with `PLAN_LIMIT_REACHED`.

---

### 🔴 ISSUE 3: Subscription Time-Truncation on Renewal (Billing & Data Loss)
- **Files Affected:**
  - `apps/queue-consumer/src/process-payment.ts` (Lines 85–94)
  - `apps/web/src/app/dashboard/page.tsx` (Lines 114–117)
- **Severity:** HIGH (Direct Financial Injustice to Users)
- **Problem:**
  In both fulfillment paths, `renews_at` is calculated as:
  ```typescript
  const durationDays = isYearly ? 365 : 30;
  const baseTime = paymentTime ? new Date(paymentTime).getTime() : Date.now();
  const renewsAt = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000).toISOString();
  ```
  If an active Pro user has 20 days remaining on their subscription and renews early, their new `renews_at` is calculated from `Date.now()`. **Their remaining 20 days are permanently erased!**
- **Remediation:**
  Inspect the existing subscription's `renews_at`. If `existing.renews_at && new Date(existing.renews_at) > new Date()`, calculate the new expiration as `new Date(existing.renews_at).getTime() + durationDays * 86400000`.

---

### 🔴 ISSUE 4: Hardcoded Fallback Redis Password in Docker Compose
- **Files Affected:** `docker-compose.yml` (Lines 14, 16, 46, 69, 103)
- **Severity:** HIGH (Security Standard Non-Compliance)
- **Problem:**
  ```yaml
  --requirepass ${REDIS_PASSWORD:-AutoDMSecurePass}
  environment:
    - REDIS_PASSWORD=${REDIS_PASSWORD:-AutoDMSecurePass}
  ```
  If a developer forgets to define `REDIS_PASSWORD` in `.env`, the entire production stack boots up using the publicly visible fallback password `AutoDMSecurePass`.
  *(Note: `docker-compose.prod.yml` uses `${REDIS_PASSWORD?REDIS_PASSWORD is required}`, which is the correct pattern).*
- **Remediation:**
  Remove `:-AutoDMSecurePass` fallbacks in `docker-compose.yml` and require `REDIS_PASSWORD` explicitly, or restrict default passwords to non-production environments only.

---

### 🔴 ISSUE 5: Broken Standalone Docker Build — Missing `public/` Folder
- **Files Affected:** `apps/web/Dockerfile` (Lines 29–31)
- **Severity:** MEDIUM-HIGH (Runtime 404s for all static assets)
- **Problem:**
  ```dockerfile
  COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
  COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
  ```
  Next.js standalone mode requires copying the `public/` folder manually into `./apps/web/public`. Because this line is missing, any static assets placed in `public/` (favicons, OpenGraph images, robots.txt) will return **404 Not Found** in the container.
- **Remediation:**
  Add to `apps/web/Dockerfile`:
  ```dockerfile
  COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
  ```

---

### 🔴 ISSUE 6: Webhook BullMQ `jobId` Deduplication Bug
- **Files Affected:** `apps/webhook-worker/src/match-campaigns.ts` (Lines 182–202)
- **Severity:** MEDIUM-HIGH (Message Dropping Bug)
- **Problem:**
  ```typescript
  for (const campaign of campaigns) {
    if (commentMatchesKeyword(comment.text, campaign.trigger_keyword)) {
      ...
      await sendQueue.add("send-reply", message, {
        jobId: `comment-${comment.comment_id}`, // BullMQ-level deduplication
  ```
  If a post has multiple active campaigns with different trigger keywords or if an account has multiple campaigns matching a single comment:
  1. The first campaign is enqueued with `jobId: comment-<id>`.
  2. The second campaign attempts to enqueue with the *identical* `jobId`. BullMQ deduplicates or rejects it, silently dropping the second campaign reply!
  3. Furthermore, the loop continues without a `break;`, attempting redundant Redis operations.
- **Remediation:**
  Either enforce single-campaign-per-comment by adding a `break;` immediately after the first match, or change `jobId` to `comment-${comment.comment_id}-${campaign.id}`.

---

### 🔴 ISSUE 7: Broken Order Verification API Route for Payment Links
- **Files Affected:** `apps/web/src/app/api/payments/verify-order/route.ts` (Lines 17–45)
- **Severity:** MEDIUM-HIGH (Payment Verification Failure)
- **Problem:**
  `create-order/route.ts` generates payments using Cashfree's Hosted Payment Links (`createCashfreePaymentLink`), setting `returnUrl` to `/dashboard?payment=success&link_id={link_id}`.
  However, `verify-order/route.ts`:
  1. Only checks `searchParams.get("order_id")` and ignores `link_id`.
  2. Calls `fetchCashfreeOrder(orderId)` which queries `/orders/{orderId}/payments`.
  For Cashfree Payment Links, querying the orders endpoint with a `link_id` causes a **404 or 400 Bad Request**.
- **Remediation:**
  Update `verify-order/route.ts` to accept `link_id` or `order_id` and call `fetchCashfreePaymentLink` when a `link_id` is present (matching the robust logic already implemented in `dashboard/page.tsx`).

---

## 4. Code Quality, Flow & Reliability Negatives

### 🟡 ISSUE 8: Signup Flow Confusion & Passwordless Trap
- **Files Affected:** `apps/web/src/app/actions/auth.ts` (Lines 224–244)
- **Problem:**
  In `signUpWithPassword`, if Supabase returns "user already registered":
  ```typescript
  const { data: retryData } = await supabaseAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email: cleanEmail,
    options: { redirectTo: `${appUrl}/auth/callback` },
  });
  ```
  The user is sent `sendSignupVerificationEmail`. A user who already created a password-protected account receives an email saying *"Welcome! Confirm your email"*, and clicking it logs them in via a magic link without a password.
- **Remediation:**
  If an account exists, either return a standard login prompt or dispatch a dedicated email template stating *"Someone tried to sign up with this email. If this was you, please sign in with your password."*

---

### 🟡 ISSUE 9: False Positives in Substring Keyword Matching
- **Files Affected:** `packages/shared/src/keyword.ts` (Lines 22–30)
- **Problem:**
  ```typescript
  export function commentMatchesKeyword(commentText: string, triggerKeyword: string): boolean {
    const text = commentText.trim().toLowerCase();
    const kw = triggerKeyword.trim().toLowerCase();
    if (!kw) return false;
    return text.includes(kw);
  }
  ```
  Because this is a naive substring match:
  - Keyword `"link"` matches comments like *"I am linking my account"*, *"blinking"*, *"slinky"*.
  - Keyword `"dm"` matches *"admire"*, *"admit"*, *"roadmap"*.
  - Keyword `"in"` matches almost any English word!
- **Remediation:**
  Upgrade `commentMatchesKeyword` to support regex word boundaries `new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i')` or offer an exact/word-boundary matching option.

---

### 🟡 ISSUE 10: Campaign Limit Mismatch in Campaign Creation UI
- **Files Affected:** `apps/web/src/app/dashboard/new/page.tsx` (Line 38)
- **Problem:**
  ```typescript
  const [subscription, igAccount, campaigns] = await Promise.all([
    getDashboardSubscription(user.id),
    getDashboardIgAccount(user.id),
    getDashboardCampaigns(user.id, 1),
  ]);
  const currentCount = campaigns.length;
  ```
  Line 38 queries `getDashboardCampaigns(user.id, 1)` with a hardcoded limit of `1`.
  If a user is upgraded to an Enterprise plan or custom quota where `maxCampaigns = 5`, `campaigns.length` will **never exceed 1**. The UI limit check `currentCount >= effectivePlan.maxCampaigns` evaluates `1 >= 5` (false), hiding the true count from the UI.
- **Remediation:**
  Use `supabase.from('campaigns').select('*', { count: 'exact', head: true }).eq('user_id', user.id)` instead of querying an array limited to 1 item.

---

### 🟡 ISSUE 11: Paused Campaigns Block New Campaign Creation for Free Users
- **Files Affected:**
  - `supabase/migrations/20260901010000_enterprise_and_custom_quotas.sql` (Line 55)
  - `apps/web/src/app/actions/campaigns.ts` (Line 244)
- **Problem:**
  `SELECT count(*) INTO v_campaign_count FROM public.campaigns WHERE user_id = p_user_id;`
  This counts **all** campaigns, regardless of whether their status is `'active'` or `'paused'`. If a Free user pauses their campaign to test a new one, the system blocks them with:
  *"The Free plan includes 1 active campaign. You currently have 1 active campaign."*
  This directly contradicts the wording of the UI.
- **Remediation:**
  Update the query to count only active campaigns: `WHERE user_id = p_user_id AND status = 'active'`.

---

### 🟡 ISSUE 12: Duplicated Payment Fulfillment Logic
- **Files Affected:**
  - `apps/queue-consumer/src/process-payment.ts`
  - `apps/web/src/app/dashboard/page.tsx` (Lines 102–158)
- **Problem:**
  The logic for calculating `durationDays`, inserting into `webhook_events`, upserting `subscriptions`, creating `payment_transactions`, and evicting Redis keys is completely duplicated across two distinct files. Any bugfix or change in one file will create a drift with the other.
- **Remediation:**
  Extract fulfillment logic into a shared helper function in `packages/db` or `packages/shared`.

---

### 🟡 ISSUE 13: Monolithic 931-Line `'use client'` Landing Page Bundle Bloat
- **Files Affected:** `apps/web/src/app/page.tsx` (Line 1)
- **Problem:**
  Marking the entire 50 KB `page.tsx` file with `'use client'` forces Next.js to compile all static marketing copy (hero, features, testimonials, FAQ, comparison tables) into client JavaScript. This directly degrades Core Web Vitals (FCP, LCP, TBT) and SEO indexing.
- **Remediation:**
  Convert `page.tsx` to a Server Component. Extract only the interactive pieces (`CheckoutModal`, `PhoneDemoAnimation`, and pricing billing-cycle toggle) into client component islands.

---

### 🟡 ISSUE 14: Missing Favicon, Error Boundaries & 404 Pages
- **Files Affected:** `apps/web/src/app/`
- **Problem:**
  - No `favicon.ico`, `icon.tsx`, or `app/icon.svg` exists. Browsers requesting `/favicon.ico` receive 404s.
  - No `error.tsx` exists to catch uncaught React rendering exceptions.
  - No `not-found.tsx` exists for customized 404 experiences.
  - No `robots.ts` or `sitemap.ts` exists for search crawler indexing.
- **Remediation:**
  Add `icon.tsx` (or standard favicon assets), `error.tsx`, `not-found.tsx`, `robots.ts`, and `sitemap.ts`.

---

## 5. Brand & Domain Inconsistencies (AutoDM vs DropAutopilot)

There is a noticeable discrepancy between the internal codebase name (**AutoDM**) and the external consumer branding (**DropAutopilot**):
1. **Domain Fallback:** Multiple files fallback to `https://dropautopilot.com` (`data-deletion/route.ts`, `layout.tsx`, `templates.ts`, `resend.ts`).
2. **Email Senders:** `RESEND_FROM_EMAIL` defaults to `AutoDM <team@dropautopilot.com>`. If DNS records for `dropautopilot.com` are not validated in Resend, all transactional emails will fail to send.
3. **Copy Discrepancy in FAQ:** `FaqAccordion.tsx` (Line 35) claims:
   *"On the Free plan, you can run 1 active campaign and send up to 100 automated DMs each month. If you need more campaigns or unlimited sends, you can upgrade to DropAutopilot Pro for just $9/month anytime."*
   - Code limit: **1,000 DMs/month** (`FREE_PLAN_MAX_SENDS=1000`).
   - Regional price: **₹799/month in India** (`PRO_PRICE_INR=799`).
   - Copy says: **100 DMs/month** and **$9/month**.

---

## 6. Pre-Production Remediation Checklist

### Priority 1: Critical Security & Billing Fixes (Completed & Verified)
- [x] **Fix CSP in `apps/web/next.config.mjs`:** Removed `@import` from `globals.css`. Added `https://fonts.gstatic.com` to `font-src`, and added Cashfree domains + dynamic Supabase domain to `connect-src`.
- [x] **Fix Quota Bypass in `apps/web/src/app/actions/campaigns.ts`:** Prevented Free users from unpausing multiple campaigns beyond their plan limit.
- [x] **Fix Subscription Truncation in `process-payment.ts` & `dashboard/page.tsx`:** Extracted into shared `fulfillProSubscription` helper in `@AutoDM/db` with additive renewal preservation.
- [x] **Fix Insecure Redis Default in `docker-compose.yml`:** Replaced insecure `AutoDMSecurePass` fallbacks with `${REDIS_PASSWORD?REDIS_PASSWORD is required}`.
- [x] **Fix Dockerfile Static Asset Packaging in `apps/web/Dockerfile`:** Added `COPY --from=builder ... /app/apps/web/public ./apps/web/public` and initialized `public/.gitkeep`.
- [x] **Fix `jobId` Deduplication in `apps/webhook-worker/src/match-campaigns.ts`:** Added clean `break;` immediately after the first matching campaign reply is enqueued.
- [x] **Fix Cashfree Link ID verification in `apps/web/src/app/api/payments/verify-order/route.ts`:** Supported both `link_id` and `order_id` by calling `fetchCashfreePaymentLink` or `fetchCashfreeOrder`.

### Priority 2: Reliability & Business Logic Polishing
- [x] **Fix Campaign Quota Query in `new/page.tsx`:** Added `getDashboardCampaignCount` with exact head count query instead of hardcoded `limit(1)`.
- [x] **Campaign Quota Logic Alignment:** User confirmed total campaigns created (active + paused) count toward plan caps; aligned UI limit copy in `dashboard/new/page.tsx`.
- [x] **Keyword Matching Behavior:** User confirmed intentional preference for substring matching (`text.includes(kw)`) to trigger automated DMs on any partial keyword presence.
- [x] **Duplicated Payment Fulfillment:** Unified into `@AutoDM/db`'s `fulfillProSubscription`, guaranteeing parity across worker queues and dashboard return.
- [x] **Standardize Branding & FAQ Numbers:** Aligned FAQ text in `FaqAccordion.tsx` with actual 1,000 DMs/month free quota.
- [ ] **Add Favicon, `error.tsx`, and `not-found.tsx`:** Deferred for later per user instruction.

### Priority 3: Code Cleanup & Tree-Shaking
- [x] Cleaned `tsconfig.*.tsbuildinfo` cache files from source trees.
- [x] Cleaned dead type `InstagramAccountPublic` in `packages/db/src/index.ts`.
- [x] Refactored `apps/web/src/app/page.tsx` into a lightweight React Server Component by extracting `LandingNav` and `PricingSection` client islands.


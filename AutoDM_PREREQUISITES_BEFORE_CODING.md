# AutoDM — Prerequisites Before Coding

**Purpose:** Everything you must set up **manually** before an AI (or you) writes production code: accounts, API keys, secrets, dashboards, domains, local tools, and exact click-path procedures.  
**When to use:** Complete this checklist first, then open the build spec and start Phase 1.  
**Companion docs:**
- `AUTODM_COMPLETE_BUILD_SPECIFICATION.md` — what/how to build  
- `MASTER_BUILD_PLAN_ANTIGRAVITY (1).md` — original phase plan  

**Working name:** `AutoDM` (replace with your real product name when you create accounts/repos).

**Time budget:**
| Block | Typical time |
|---|---|
| Local tools install | 30–60 min |
| Cloudflare + domain + Supabase + Upstash + GitHub | 1–2 hours |
| Dodo Payments signup + product + webhook placeholder | 30–90 min (KYC may take longer) |
| Meta / Instagram app + Professional account linking | 1–3 hours active work |
| **Meta App Review / permissions for other users** | **days to weeks** (not required to *start coding* against your own test account) |
| **Total before first line of app code** | **~2–4 hours of clicking** + waiting on email/KYC/Meta |

---

## How to use this file

1. Work top to bottom.  
2. Check each `[ ]` when done.  
3. Store every secret in a **password manager** (1Password, Bitwarden, etc.) — never in chat, never in git.  
4. Create a private note titled `AutoDM secrets` and paste the **blank template in §14** as you fill values.  
5. You do **not** need Meta App Review complete to scaffold code or test on **your own** Instagram Professional account. You **do** need the Meta app + test account connected before Phase 3–5 live tests.

---

# 1. Accounts you must create (overview)

| # | Service | Why you need it | Cost to start |
|---|---|---|---|
| 1 | **GitHub** | Repo + CI secrets + deploys | Free |
| 2 | **Node.js 24 LTS + pnpm** | Local tooling | Free |
| 3 | **Cloudflare** | Workers, Queues, DNS, domain | Free tier usually enough to start |
| 4 | **Domain registrar → Cloudflare DNS** | Production URLs for OAuth + webhooks | Domain ~$10–15/yr |
| 5 | **Supabase** | Postgres + Auth | Free tier ok for v1 |
| 6 | **Upstash** | Redis HTTP for rate limits | Free tier ok for v1 |
| 7 | **Meta Developer + Business + IG Professional** | OAuth, comments webhooks, Private Replies | Free |
| 8 | **Facebook Page** | Required to link IG Professional for API | Free |
| 9 | **Dodo Payments** | Subscriptions / Merchant of Record | Free to signup; fees on transactions |
| 10 | **Email you control** | Magic links, Meta, Dodo KYC, support | Free |
| 11 | **(Optional) Google Antigravity / other AI IDE** | Build tool | Per product pricing |
| 12 | **(Optional) Discord or support inbox** | Launch support channel | Free |

**You do not need before coding:** Stripe, Razorpay, Vercel, AWS, Prisma Cloud, Redis Cloud TCP, a registered company (Dodo supports individuals — confirm payout KYC for your country).

---

# 2. Local machine setup

## 2.1 Node.js 24 LTS

**Why:** Install scripts, pnpm, Supabase CLI, Wrangler, tests. Cloudflare Workers themselves are not Node, but your laptop tooling is.

**Procedure (Windows):**
1. Go to https://nodejs.org → download **24.x LTS** (or use nvm-windows / fnm).  
2. Install.  
3. Open a **new** terminal:
   ```powershell
   node -v    # should show v24.x
   npm -v
   ```
4. If PowerShell blocks `npm.ps1` (“running scripts is disabled”):
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```
   Or call `npm.cmd` instead of `npm`.

## 2.2 pnpm

```powershell
npm install -g pnpm
pnpm -v
```

## 2.3 Git

1. Install Git for Windows: https://git-scm.com  
2. Configure:
   ```powershell
   git config --global user.name "Your Name"
   git config --global user.email "you@email.com"
   ```

## 2.4 Wrangler (Cloudflare CLI)

```powershell
npm install -g wrangler
wrangler -v
wrangler login
```
- Browser opens → log into Cloudflare → approve.  
- Confirm: `wrangler whoami`

## 2.5 Supabase CLI

```powershell
npm install -g supabase
supabase -v
```
(Or use Scoop/Chocolatey if you prefer.)

## 2.6 Dodo Payments CLI (for webhook testing later)

```powershell
npm install -g dodopayments-cli
# or follow https://docs.dodopayments.com for current install command
dodo --help
```
Used later for: `dodo wh listen` / `dodo wh trigger` — not required on day 1 of scaffold, required before serious Phase 7/9 testing.

## 2.7 (Optional) cloudflared

For tunneling a local worker URL to Meta webhooks during dev:  
https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/

## 2.8 Editor / AI build tool

- VS Code / Cursor / Antigravity / etc.  
- If Antigravity: install from https://antigravity.google, sign in with personal Gmail, open project folder after repo exists.  
- Autonomy tip from plan: **Review-driven** default; **Secure mode** for webhook + billing phases.

### Local checklist

- [ ] Node 24.x  
- [ ] pnpm  
- [ ] Git  
- [ ] Wrangler logged in  
- [ ] Supabase CLI  
- [ ] (Later) Dodo CLI  
- [ ] Editor ready  

---

# 3. GitHub repository

## 3.1 Create empty repo

1. https://github.com/new  
2. Name: `AutoDM` (or your product name).  
3. **Private** recommended (tokens will live in Actions secrets).  
4. **Do not** add README/license if you want a clean local first commit — or add README, either is fine.  
5. Create repo.  
6. Clone locally:
   ```powershell
   cd C:\Users\adith\Downloads
   git clone https://github.com/<you>/<repo>.git
   cd <repo>
   ```

## 3.2 What you will add later (not now)

GitHub **Actions secrets** (Phase 10) — list so you know what is coming:

| Secret name (suggested) | Value from |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard |
| `SUPABASE_ACCESS_TOKEN` | Supabase account tokens (for CI migrate if used) |
| `SUPABASE_DB_PASSWORD` / project ref | Supabase |
| `META_APP_SECRET` | Meta |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash |
| `DODO_PAYMENTS_API_KEY` | Dodo |
| `DODO_PAYMENTS_WEBHOOK_KEY` | Dodo |

Do **not** put these in the repo files.

### GitHub checklist

- [ ] Empty private repo created  
- [ ] Cloned to machine  
- [ ] You can push  

---

# 4. Cloudflare account + domain + Queues prep

## 4.1 Create Cloudflare account

1. https://dash.cloudflare.com/sign-up  
2. Verify email.  
3. Note **Account ID** (Workers overview right sidebar or account home).

## 4.2 Domain (strongly recommended before production OAuth/webhooks)

Meta and Dodo need **stable HTTPS URLs**. Localhost alone is painful for Meta webhooks.

**Procedure:**
1. Buy a domain (Cloudflare Registrar, Namecheap, Google Domains/Squarespace, etc.).  
2. In Cloudflare: **Add site** → enter domain → free plan is fine.  
3. At registrar, set **nameservers** to the two Cloudflare NS hosts shown.  
4. Wait until status is **Active**.  
5. Later you will point:
   - `app.yourdomain.com` or apex → Workers/web app  
   - `webhooks.yourdomain.com` or path on same app → Meta / Dodo endpoints  

**Minimum for early coding:** Cloudflare account + Wrangler login. Domain can finish while you scaffold Phases 1–2, but **block Phase 3–4 production wiring** until DNS is active.

## 4.3 API token for CI (can wait until Phase 10)

1. Cloudflare → **My Profile** → **API Tokens** → **Create Token**.  
2. Use template **Edit Cloudflare Workers** (or custom with Workers Scripts Edit, Account read, Queues edit).  
3. Save token **once** in password manager.

## 4.4 Queues (create when you reach Phase 4–5, or now)

In Cloudflare dashboard → **Workers & Pages** → **Queues**:

| Queue name (suggested) | Role |
|---|---|
| `autodm-send-queue` | Main send pipeline |
| `autodm-send-dlq` | Dead letters |

You can create these empty before coding; wrangler will also reference them in `wrangler.jsonc`.

### Cloudflare checklist

- [ ] Account created  
- [ ] Account ID saved  
- [ ] `wrangler login` works  
- [ ] Domain added + nameservers active (or scheduled)  
- [ ] (Optional now) API token for CI  
- [ ] (Optional now) Queues created  

**Secrets/values to save:**
```
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=          # for CI later
```

---

# 5. Supabase (database + auth)

## 5.1 Create project

1. https://supabase.com → Sign up.  
2. **New project**.  
3. Set:
   - Name: `AutoDM`  
   - Database password: **generate strong password** → save in password manager (you cannot see it again easily).  
   - Region: closest to you / users.  
4. Wait for project to provision.

## 5.2 Copy API keys

Project → **Settings** → **API**:

| Name | Where used | Public? |
|---|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` | Yes (URL is public) |
| `anon` `public` key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes (RLS protects data) |
| `service_role` `secret` key | `SUPABASE_SERVICE_ROLE_KEY` | **NO — server/workers only** |

**Never** put `service_role` in the Chrome extension, client bundle, or git.

## 5.3 Auth settings (do before magic-link login works)

1. **Authentication** → **Providers** → Email enabled.  
2. **URL configuration**:
   - Site URL: `http://localhost:3000` for dev; later production `https://your.domain`  
   - Redirect URLs allow list:
     - `http://localhost:3000/auth/callback`  
     - `https://your.domain/auth/callback`  
3. (Optional) Custom SMTP later for reliable magic links; default email works for early testing with limits.

## 5.4 Link CLI (when coding Phase 2)

```powershell
supabase login
cd your-repo
supabase init
supabase link --project-ref <PROJECT_REF>
```
Project ref is in **Settings → General**.

You will need the **database password** you set at creation for some link/migrate flows.

### Supabase checklist

- [ ] Project created  
- [ ] DB password saved  
- [ ] Project URL saved  
- [ ] anon key saved  
- [ ] service_role key saved  
- [ ] Auth redirect URLs set for local  
- [ ] (When coding) CLI linked  

**Secrets/values to save:**
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_DB_PASSWORD=
SUPABASE_PROJECT_REF=
```

---

# 6. Upstash Redis

## 6.1 Create database

1. https://upstash.com → Sign up.  
2. **Create Database** → Redis.  
3. Name: `AutoDM-throttle`.  
4. Type: **Regional** or **Global** (Global if users are multi-region; Regional is fine for v1 solo testing).  
5. Create.

## 6.2 Copy REST credentials

Database → **REST API** section:

| Value | Env var |
|---|---|
| `UPSTASH_REDIS_REST_URL` | same |
| `UPSTASH_REDIS_REST_TOKEN` | same |

Use the **REST** URL/token (HTTP). Do **not** plan on `ioredis` TCP — Workers cannot hold that.

### Upstash checklist

- [ ] Redis DB created  
- [ ] REST URL saved  
- [ ] REST token saved  

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

---

# 7. Meta / Instagram (longest path)

This is the critical path. Budget patience.

## 7.1 Personal assets you must control

You need **all** of these under accounts you own:

| Asset | Notes |
|---|---|
| Facebook personal account | For Meta Developer |
| **Meta Business Portfolio** (Business Suite) | https://business.facebook.com |
| **Facebook Page** | Create a Page for your brand/test |
| **Instagram Professional** account (Business or Creator) | Convert from personal if needed in IG app: Settings → Account type |
| Page ↔ Instagram link | In Meta Business Suite or Page settings → Instagram → connect |

**Test tip:** Keep a **second** Instagram account (can be personal) to leave comments during live tests (Phase 9). Commenter does not need to be Professional.

### Checklist — identity assets

- [ ] Facebook account  
- [ ] Business Portfolio  
- [ ] Facebook Page  
- [ ] IG Professional account  
- [ ] Page linked to that IG account  
- [ ] Second IG account for commenting (optional but recommended)  

## 7.2 Meta Developer account + App

1. https://developers.facebook.com → log in → accept developer terms if prompted.  
2. **My Apps** → **Create App**.  
3. Choose type suited for business / **Business** (follow current UI labels).  
4. App name: `AutoDM` (or product name).  
5. Add products (App Dashboard → Add Product):
   - **Instagram** (Graph / API product as shown)  
   - **Webhooks**  
   - **Facebook Login for Business** (or Facebook Login — configure for Instagram Business Login per current docs)

## 7.3 App IDs and secrets

App Dashboard → **Settings** → **Basic**:

| Field | Env / secret |
|---|---|
| App ID | `META_APP_ID` (not super-secret but treat carefully) |
| App Secret → Show | `META_APP_SECRET` (**secret**) |

Save App Secret in password manager only.

## 7.4 Pin Graph API version (do this yourself)

1. In App Dashboard find the **Graph API version** dropdown / settings.  
2. Write down the version (e.g. `v24.0`).  
3. You will set:
   ```
   INSTAGRAM_API_VERSION=v24.0
   ```
4. **Do not** copy a version from a random blog or from the build doc’s guesses — Meta sources disagree; **your dashboard is source of truth**.

## 7.5 OAuth redirect URIs (configure before Phase 3 works)

In **Facebook Login for Business** / Login settings → **Valid OAuth Redirect URIs**, add:

```
http://localhost:3000/api/auth/instagram/callback
https://YOUR_DOMAIN/api/auth/instagram/callback
```

Also ensure app domain / privacy policy URL fields are filled when Meta requires them (can use placeholders early; real policy needed for App Review).

## 7.6 Permissions to request

In App Review / Permissions (names shift — use dashboard list), you will typically need something equivalent to:

- `instagram_basic` (or current replacement)  
- `instagram_manage_comments`  
- `instagram_manage_messages`  
- Page-linking / pages permissions the wizard asks for  

**Development mode:** you can usually test with **roles** added as Developers/Testers on the app and your own connected IG account **before** full App Review.  
**Production for other creators:** requires App Review (Phase 8) — days/weeks, screencast, privacy policy.

Add yourself as Admin/Developer on the app.

## 7.7 Webhooks (configure when worker URL exists — Phase 4)

You cannot finish this until `apps/webhook-worker` has a public HTTPS URL.

**Prepare now:**
1. Invent a long random verify token (password manager), e.g. 32+ chars:
   ```
   META_WEBHOOK_VERIFY_TOKEN=...
   ```
2. Later in App → **Webhooks**:
   - Callback URL: `https://<webhook-worker-host>/` (or exact path your worker uses)  
   - Verify token: same as env  
   - Subscribe to object **Instagram** field **`comments`**  
3. Meta will GET your worker with `hub.challenge` — worker must echo it (Phase 4 code).

## 7.8 Instagram account role on the app

- Add the Facebook user that owns the Page/IG as admin.  
- In Business settings, ensure the app can access the Page / IG asset (Meta Business asset assignment). If OAuth “works” but media list is empty, asset permissions are usually wrong.

### Meta checklist

- [ ] Developer account  
- [ ] Business app created  
- [ ] Instagram + Webhooks + Login products added  
- [ ] App ID + App Secret saved  
- [ ] Graph API version written down → `INSTAGRAM_API_VERSION`  
- [ ] OAuth redirect URIs listed (local + future prod)  
- [ ] Your user is app admin; Page/IG linked  
- [ ] Random `META_WEBHOOK_VERIFY_TOKEN` generated (use later)  
- [ ] (Later) Webhook subscription to `comments`  
- [ ] (Later) App Review when onboarding strangers  

```
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
INSTAGRAM_API_VERSION=
```

---

# 8. Dodo Payments (billing)

## 8.1 Sign up

1. Go to https://dodopayments.com (or current signup URL from their docs).  
2. Sign up as **individual / solo seller** if that is your case (no company required to start per plan).  
3. Complete **identity KYC** as prompted.  
4. **Confirm payout** destination (e.g. individual Indian bank account) is supported for your case during onboarding — this is a **dashboard/KYC question**, not code. If blocked, resolve with Dodo support before relying on live payouts.

## 8.2 Test mode API key

1. Dashboard → **Developer** / **API Keys**.  
2. Create/copy **test mode** secret key → `DODO_PAYMENTS_API_KEY`  
3. Never commit it.

## 8.3 Create Product + price ($9/mo Pro)

1. Create a **Product** for Pro plan.  
2. Add **recurring monthly** price **$9** (or your currency if Dodo UI prices differently — product is $9/mo in the plan).  
3. Copy **Product ID** → `DODO_PAYMENTS_PRO_PRODUCT_ID`

## 8.4 Webhook endpoint (placeholder first)

1. **Developer → Webhooks → Add Webhook**.  
2. URL: placeholder for now, e.g. `https://example.com/api/webhooks/dodo` — update when `apps/web` is deployed to:
   ```
   https://YOUR_DOMAIN/api/webhooks/dodo
   ```
3. **Subscribe to events** — open the event picker and select at least:
   - Payment succeeded (exact name in picker)  
   - Every **subscription lifecycle** event: activation, renewal, on-hold, cancellation/expiry (whatever the picker offers)  
4. **Copy the list of exact event type strings** into a note for the AI (Phase 7). The build docs intentionally do **not** hardcode the full list.  
5. Copy **Webhook Secret Key** → `DODO_PAYMENTS_WEBHOOK_KEY`

## 8.5 Environment flag

```
DODO_PAYMENTS_ENVIRONMENT=test_mode
```
Switch to `live_mode` only at launch with **new** live API key + webhook secret.

## 8.6 Alerts (optional early)

Enable Dodo webhook delivery failure emails if available (Dashboard → Webhooks → Alerting).

### Dodo checklist

- [ ] Account + KYC started/done  
- [ ] Payout eligibility confirmed for your situation  
- [ ] Test API key saved  
- [ ] Pro product $9/mo + Product ID saved  
- [ ] Webhook endpoint created (placeholder OK)  
- [ ] Events subscribed; **exact names** written down  
- [ ] Webhook secret saved  
- [ ] CLI installed for later tests  

```
DODO_PAYMENTS_API_KEY=
DODO_PAYMENTS_WEBHOOK_KEY=
DODO_PAYMENTS_ENVIRONMENT=test_mode
DODO_PAYMENTS_PRO_PRODUCT_ID=
DODO_ALLOW_UNSAFE_WEBHOOK_UNWRAP=false
```

**Legal note (not a software step):** Dodo as Merchant of Record handles transaction tax remittance in many cases; **your income may still be taxable**. Talk to a CA when real revenue appears. FEMA/reporting still your responsibility if applicable.

---

# 9. App URL and env skeleton

Decide your public app base URL early:

```
NEXT_PUBLIC_APP_URL=https://YOUR_DOMAIN
```

Local:

```
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Optional throttle overrides (defaults exist in code later):

```
THROTTLE_ACCOUNT_PER_HOUR=100
THROTTLE_PER_COMMENTER_WINDOW_SECONDS=86400
```

---

# 10. What is password vs API key vs “just config”

| Item | Type | Commit to git? | Who uses it |
|---|---|---|---|
| GitHub password / PAT | Credential | No | You / CI |
| Supabase DB password | Password | No | You / CLI migrations |
| Supabase anon key | Public key | In client OK | Browser |
| Supabase service_role | **Secret key** | No | Workers + server only |
| Meta App Secret | **Secret** | No | Server / webhook-worker |
| Meta verify token | Shared secret | No | You + Meta + worker |
| Upstash REST token | **Secret** | No | queue-consumer |
| Dodo API key | **Secret** | No | Server |
| Dodo webhook key | **Secret** | No | Webhook route |
| Cloudflare API token | **Secret** | No | CI / wrangler |
| Instagram long-lived user token | **Secret** | No | DB only (service role); obtained via OAuth at runtime — **you do not create this before coding** |
| Magic link emails | Session | N/A | Supabase Auth |

**There is no single “project password.”** There are many secrets. Use a password manager vault `AutoDM`.

---

# 11. Order of operations (recommended sequence)

Do it in this order to minimize rework:

```
1. Local tools (Node, pnpm, Git, Wrangler login)
2. GitHub empty repo + clone
3. Cloudflare account (+ start domain transfer/NS if you have a domain)
4. Supabase project + keys + auth redirect localhost
5. Upstash Redis + REST keys
6. Dodo account + test key + $9 product + webhook placeholder + event name list
7. Meta: Business Portfolio, Page, IG Professional link
8. Meta App + products + App ID/Secret + Graph version + OAuth redirect URIs
9. Generate META_WEBHOOK_VERIFY_TOKEN (subscribe webhook after worker URL exists)
10. Fill password-manager template (§14)
11. Copy blank .env.example from build spec into repo when Phase 1 scaffolds
12. THEN start coding / AI Phase 1
```

**Blocked on external waiting (can code other phases meanwhile):**
- Domain NS propagation  
- Dodo KYC approval  
- Meta App Review (only blocks *other people’s* accounts, not your dev testing)  

---

# 12. Manual work that is NOT needed before Phase 1 coding

You can start **scaffold / monorepo / schema design** without:

- [ ] Live Meta webhook subscription (need public URL first)  
- [ ] Dodo live mode  
- [ ] Privacy Policy / Terms hosted (needed for App Review / launch)  
- [ ] Screencast for Meta  
- [ ] GitHub Actions secrets  
- [ ] Production custom domain on Workers  
- [ ] Discord support server  
- [ ] CA / tax setup  

---

# 13. Manual work required later (not “before coding,” but plan time)

| When | Manual task |
|---|---|
| Phase 3 | Paste OAuth redirects; test connect on real IG |
| Phase 4 | Point Meta webhook to worker; complete challenge |
| Phase 5 | Confirm Queues + DLQ in Cloudflare dashboard |
| Phase 7 | Update Dodo webhook URL to real `/api/webhooks/dodo`; confirm event names |
| Phase 8 | Privacy/Terms, screencast, App Review answers |
| Phase 9 | Second IG account live comment burst; `dodo wh trigger` |
| Phase 10 | GitHub Actions secrets; migration approval |
| Phase 11 | Dodo live keys; alerting; support channel |

---

# 14. Master secrets template (copy to password manager)

```text
=== AutoDM credentials (NEVER commit) ===
Created date:

## App
NEXT_PUBLIC_APP_URL=
PRODUCT_NAME=
GITHUB_REPO=

## Cloudflare
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
SEND_QUEUE_NAME=autodm-send-queue
DLQ_NAME=autodm-send-dlq

## Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_DB_PASSWORD=
SUPABASE_PROJECT_REF=

## Upstash
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

## Meta / Instagram
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
INSTAGRAM_API_VERSION=
OAUTH_REDIRECT_LOCAL=http://localhost:3000/api/auth/instagram/callback
OAUTH_REDIRECT_PROD=https://YOUR_DOMAIN/api/auth/instagram/callback
TEST_IG_USERNAME=
TEST_PAGE_NAME=
COMMENTER_TEST_IG_USERNAME=

## Dodo Payments
DODO_PAYMENTS_API_KEY=                 # test first
DODO_PAYMENTS_WEBHOOK_KEY=
DODO_PAYMENTS_ENVIRONMENT=test_mode
DODO_PAYMENTS_PRO_PRODUCT_ID=
DODO_SUBSCRIBED_EVENT_NAMES=           # paste exact strings from dashboard
DODO_WEBHOOK_URL_PLACEHOLDER=
DODO_WEBHOOK_URL_PROD=https://YOUR_DOMAIN/api/webhooks/dodo

## Throttles (optional)
THROTTLE_ACCOUNT_PER_HOUR=100
THROTTLE_PER_COMMENTER_WINDOW_SECONDS=86400

## Later live mode (leave blank until launch)
DODO_PAYMENTS_API_KEY_LIVE=
DODO_PAYMENTS_WEBHOOK_KEY_LIVE=
```

### Minimum filled before AI starts Phase 1

Enough to scaffold with blank env:

- [ ] GitHub repo exists  
- [ ] Node + pnpm + Git + Wrangler login  

### Minimum filled before Phase 2–3 meaningful runs

- [ ] All Supabase keys  
- [ ] Meta App ID/Secret + API version + IG Professional ready  
- [ ] Upstash REST pair  
- [ ] Dodo test key + product id (can mock until Phase 7, but better ready)  

### Minimum filled before Phase 4–5 live path

- [ ] Public HTTPS worker URL  
- [ ] Meta webhook subscribed  
- [ ] Queues exist  
- [ ] Service role on workers  

---

# 15. Step-by-step “day before coding” runbook (compressed)

**Morning — tools & repo (45 min)**  
1. Install Node 24, pnpm, Git, Wrangler; `wrangler login`.  
2. Create GitHub repo; clone.  
3. Create password manager note from §14.

**Midday — data & cache (45 min)**  
4. Supabase project; save URL, anon, service_role, DB password; set auth redirect localhost.  
5. Upstash Redis; save REST URL + token.  

**Afternoon — money & Meta start (90+ min)**  
6. Dodo signup; KYC; test API key; create $9 product; webhook placeholder; copy event names + webhook secret.  
7. Ensure IG Professional + Facebook Page linked.  
8. Create Meta Business app; add Instagram, Webhooks, Login; save App ID/Secret; pin Graph version; add localhost OAuth redirect.  
9. Generate webhook verify token; store it (subscribe later).  

**Whenever ready**  
10. Buy/point domain at Cloudflare (can overlap).  
11. Tell the AI: “Prerequisites done; follow `AUTODM_COMPLETE_BUILD_SPECIFICATION.md` Phase 1.”

---

# 16. Prerequisites status board (print / duplicate)

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Node 24 + pnpm + Git | ☐ | |
| 2 | Wrangler login | ☐ | |
| 3 | GitHub repo cloned | ☐ | |
| 4 | Cloudflare account + Account ID | ☐ | |
| 5 | Domain on Cloudflare NS | ☐ | |
| 6 | Supabase project + 3 keys + DB password | ☐ | |
| 7 | Supabase auth redirect URLs | ☐ | |
| 8 | Upstash REST URL + token | ☐ | |
| 9 | Dodo account + KYC | ☐ | |
| 10 | Dodo test API key | ☐ | |
| 11 | Dodo $9 product ID | ☐ | |
| 12 | Dodo webhook secret + event name list | ☐ | |
| 13 | FB Page + IG Professional linked | ☐ | |
| 14 | Meta app + products | ☐ | |
| 15 | META_APP_ID + SECRET | ☐ | |
| 16 | INSTAGRAM_API_VERSION from dashboard | ☐ | |
| 17 | OAuth redirect URIs added | ☐ | |
| 18 | META_WEBHOOK_VERIFY_TOKEN generated | ☐ | |
| 19 | Second IG commenter account | ☐ | |
| 20 | Secrets only in password manager | ☐ | |
| 21 | Build spec + this file in project folder | ☐ | |

When **1–4, 6–8, 14–17, 20–21** are done, you can start coding with confidence.  
When **all rows** except live Dodo / App Review are done, you can complete the full vertical slice.

---

# 17. Approximate AI tokens to finish the project

This is an **estimate for building the whole v1 with AI agents** (scaffold → schema → OAuth → webhooks → queue consumer → dashboard → Dodo → tests → CI). It is **not** a guarantee — models, retries, and how much you re-prompt dominate cost.

## 17.1 What “tokens” means here

- **Input tokens:** specs, repo files, tool results the model reads.  
- **Output tokens:** code and explanations the model writes.  
- Multi-file agents re-read the repo often → **input usually dwarfs output** (often ~3:1 to 10:1).  
- One “phase” is rarely one chat; failed deploys and review loops multiply usage.

## 17.2 Scope size (engineering, not tokens)

Rough finished v1 size if built as specified:

| Area | Ballpark |
|---|---|
| Source files | ~60–120 TypeScript/SQL files |
| Lines of code | ~6,000–15,000 LOC (including tests) |
| Phases with heavy AI | 1–7, 9–10 |
| Human-only / light AI | 0, 8, 11, 12 |

## 17.3 Token estimate by phase (AI coding assistant)

Assumes: capable coding model, monorepo context, **you paste/use the full build spec**, moderate retries (not endless thrash), tests written, no huge unrelated refactors.

| Phase | Work | Est. total tokens (in+out) | Notes |
|---|---|---|---|
| 0 | Prerequisites (you) | ~0 AI | This doc |
| 1 | Monorepo scaffold | 150k–400k | Many small files |
| 2 | Schema + RLS + db package | 200k–500k | SQL + policy care |
| 3 | Instagram OAuth + client | 300k–700k | API surface + errors |
| 4 | Webhook worker + HMAC | 250k–600k | Security-sensitive |
| 5 | Queue consumer + Upstash | 300k–700k | Retries, DLQ, caps |
| 6 | Dashboard UI | 400k–900k | Most UI tokens |
| 7 | Dodo billing + webhooks | 300k–800k | Highest “get it right” cost |
| 8 | App Review copy | 50k–150k | Draft only |
| 9 | Test suite | 300k–700k | Vitest across packages |
| 10 | CI/CD + wrangler | 150k–400k | YAML + deploy docs |
| 11–12 | Launch polish | 50k–200k | Copy, alerts |
| **Integration debugging buffer** | Live Meta/Dodo/CF issues | **500k–2M** | Often the real cost |
| **Re-reads of long specs** | Spec ~ co-located each phase | **200k–500k** | Your specs are large |

### Combined ranges

| Scenario | Total tokens (approx.) | What it assumes |
|---|---|---|
| **Efficient / low rework** | **~2.5M – 4M** | Clean phases, few deploy fights, you do Meta/Dodo dashboards correctly |
| **Typical solo + AI** | **~5M – 8M** | Normal bugs, 1–2 webhook signature fights, OpenNext quirks, UI iteration |
| **Painful / many retries** | **~10M – 15M+** | Wrong API versions, App Review thrash in code, agent rewrites monorepo, context thrashing |

**Most builders should budget the middle: ~5–8 million tokens of AI usage to reach a working v1**, plus your own dashboard time.

## 17.4 Rough cost conversion (illustrative only)

Prices change constantly. Use this only for ballpark:

| If blended price were… | 5M tokens | 8M tokens |
|---|---|---|
| $0.50 / 1M tokens | ~$2.50 | ~$4 |
| $3 / 1M tokens | ~$15 | ~$24 |
| $5 / 1M tokens | ~$25 | ~$40 |
| $15 / 1M tokens (premium coding) | ~$75 | ~$120 |

Many products bill **input and output at different rates**, and agent tools add steps. **Check your tool’s current pricing** (Antigravity free preview vs Cursor/Claude/Codex paid).

**If Antigravity is free public preview with generous limits:** token *cost* may be ~$0 while still consuming quota/rate limits — the **5–8M token effort** still describes *how much model work* the project is.

## 17.5 How to reduce tokens

1. Keep **`AUTODM_COMPLETE_BUILD_SPECIFICATION.md`** as the single brain — don’t re-explain the product each chat.  
2. **One phase per agent session**; don’t ask for whole product in one shot.  
3. Don’t paste `node_modules` or large lockfiles into context.  
4. After Phase 1, prefer “continue from phase N acceptance criteria” over regenerating scaffold.  
5. You do Meta/Dodo/Cloudflare clicks yourself — AI guessing dashboard state wastes tokens.  
6. Secure mode / plan-first on Phases 4 & 7 avoids expensive security rewrites.  
7. Freeze UI: Tailwind only, no redesign loops.

## 17.6 Non-token costs (plan these too)

| Resource | Estimate |
|---|---|
| Your manual setup time | 2–4 hours + Meta wait |
| Your review/testing time | 10–25 hours across build |
| Domain | ~$10–15/year |
| Cloudflare / Supabase / Upstash | Often $0 on free tiers at start |
| Dodo | Transaction fees on real charges (check live pricing) |
| Meta | Free; App Review calendar time |
| Second phone/IG for testing | Free |

---

# 18. “Am I ready to code?” final gate

Answer **YES** only if:

1. Repo exists on your machine.  
2. Node 24 + pnpm work.  
3. Wrangler is logged in.  
4. You have a password-manager note with at least Supabase + Upstash + Meta app id/secret + Graph version (Dodo can be same day or next).  
5. You have (or are creating) an IG Professional account linked to a Page.  
6. You will not put secrets in git.  
7. Build spec is available to the AI.

If yes → start **Phase 1** in `AUTODM_COMPLETE_BUILD_SPECIFICATION.md`.

If no → finish the matching rows in §16; do not ask the AI to “just invent” API keys or App IDs.

---

**End of prerequisites guide.**  
Next file to open when this checklist is done: `AUTODM_COMPLETE_BUILD_SPECIFICATION.md` → Phase 1.

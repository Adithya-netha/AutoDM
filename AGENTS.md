# PROJECT

**AutoDM** — Instagram comment-to-DM automation for creators.

# CORE FLOW

A creator connects their Instagram Business/Creator account.

They create a campaign: pick one of their posts/reels, a trigger keyword, a reply message with a link. When someone comments the keyword, they receive that reply as an Instagram Private Reply, throttled to stay under Meta's rate limits and avoid spam flags.

# STACK

**Do not substitute without asking me first:**

- Next.js 16, App Router, TypeScript strict mode
- Deployed to Cloudflare Workers via `@opennextjs/cloudflare`
- Cloudflare Queues for the webhook → send pipeline (NOT BullMQ, NOT a long-running worker process — Workers cannot host that)
- Upstash Redis (`@upstash/redis/cloudflare` + `@upstash/ratelimit`) for throttle state, accessed over HTTP only
- Supabase Postgres for all persistent data, Supabase Auth for user login
- Dodo Payments for billing (Merchant of Record), via the `dodopayments` Node SDK, accessed over REST + webhooks
- pnpm workspaces monorepo: `apps/web`, `apps/webhook-worker`, `apps/queue-consumer`, `packages/db`, `packages/shared`
- Wrangler config files are `wrangler.jsonc`, not `wrangler.toml`, in every app that deploys as a Worker

# CONVENTIONS

- All Instagram API calls go through `packages/shared instagram-client` — never call `graph.facebook.com` directly from route handlers.
- All Dodo Payments calls go through `packages/shared dodo-client` — never instantiate the Dodo SDK inline in a route handler.
- All secrets read from env bindings, never hardcoded, never committed.
- Every table has row-level security policies scoped to `auth.uid()` where applicable.
- Every external webhook handler (Meta, Dodo) verifies signature before anything else, and checks `webhook_events` / comment id for idempotency before acting.

# WORKING STYLE

- Before writing code on money, credentials, or webhook verification, produce a short plan and wait for approval if required by the human.
- After a phase, summarize what changed and why.
- Do not add v1 non-goals: story triggers, DM-keyword triggers, broadcasts, multi-account per user, team seats.
- **Architectural Deviation Note (Phase 3):** To support tying an Instagram account to a user in Phase 3 (OAuth), we brought forward the implementation of basic Supabase Auth (Magic Link login, middleware, and minimal dashboard structure) from Phase 6 to Phase 3. This avoids needing a dummy user ID and sets up the correct database schema relationship early.

# REFERENCE

Follow `AUTO_DM_COMPLETE_BUILD_SPECIFICATION.md` as source of truth.

# AGENT OPERATIONAL RULES & CONTEXT CONTROL

## Single Source of Truth

- Treat `AUTO_DM_COMPLETE_BUILD_SPECIFICATION.md` as the single brain and absolute source of truth.
- Do not request re-explanations of product architecture or scope in each chat. Refer directly to the specification headings.

## Session Execution & Transitions

- Execute tasks strictly one phase per agent session. Do not attempt to process or ask for the whole product in one shot.
- After Phase 1, prefer continuing from "Phase N acceptance criteria" over regenerating scaffolds or re-analyzing the codebase.
- After completing a phase, update `docs/PHASE_STATUS.md` with a concise summary of what was completed, why, and a clear checklist of **manual work required by the human** to complete that phase entirely.

## Exclusions & Token Management

- **Excluded Paths:** Never read, scan, or paste large files or dependencies into context, including `node_modules`, `package-lock.json`, `pnpm-lock.yaml`, `.next/`, `dist/`, or `build/`. Inspect `package.json` directly for dependency checks.
- **Dashboard Interactivity:** Do not guess third-party dashboard states (Meta Developer Console, Dodo Payments, Cloudflare). Provide exact environment variables, webhooks, or DNS entries needed, pause execution, and wait for human confirmation.

## Secure Mode & Plan-First Execution

- Secure mode and plan-first execution are strictly required on Phase 4 and Phase 7.
- Before writing code involving money (billing), credentials, or webhook verification, produce a short plan and wait for human approval before proceeding.

# UI FREEZE & STYLING

- **Framework:** Pure Tailwind CSS utility classes ONLY.
- **Styling Freeze:** No custom CSS files, no visual redesigns, and no redesign loops. If the layout meets the functional requirements, accept it and move forward.

# V1 NON-GOALS (OUT OF SCOPE)

Do **NOT** plan, generate, or accept tasks related to the following features for v1:

- Story triggers
- DM-keyword triggers
- Broadcasts
- Multi-account management per user
- Team seats / multi-user organizations
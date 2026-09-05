# Meta App Review & Verification Guide — AutoDM (DropAutopilot)

> Purpose: take this Instagram Comment-to-DM SaaS from Development mode to
> Advanced Access (production) for real Business/Creator accounts.
> Researched against live Meta docs (June–August 2026), not training memory.
> Code references are to the current repo state.

---

## 0. What AutoDM does (reviewer-ready one-liner)

> AutoDM lets an Instagram Business/Creator account owner pick one of their own
> posts/reels, set a trigger keyword (e.g. `LINK`) and a reply template. When a
> follower comments the keyword, AutoDM sends that commenter a single private DM
> (private reply) containing the requested link. All sending is via the official
> Instagram Platform API; the account owner connects once via Business Login for
> Instagram (OAuth) and manages everything from the Creator Studio dashboard.

Use this exact wording in the App Dashboard use-case fields. Reviewers reject
vague copy like "social automation".

---

## 1. How the product works end-to-end (what the reviewer will test)

```
 IG user comments "LINK" on owner's reel
        │
        ▼  Meta → POST /api/webhooks/meta  (apps/webhook-worker/src/index.ts)
               │  HMAC-SHA256 verify (X-Hub-Signature-256)
               │  extractCommentsFromPayload() (parse-comment.ts)
               ▼
        matchAndEnqueueComments() — campaign keyword match → BullMQ SEND_QUEUE
        │
        ▼  apps/queue-consumer/src/process-message.ts
               │  re-check campaign active, subscription quota, throttles
               │  POST graph.instagram.com/v26.0/me/messages
               │  { recipient: { comment_id }, message: { text } }  (private reply)
               ▼
        Commenter gets 1 DM in Inbox (follower) or Requests (non-follower),
        with a link back to the post. Follow-ups only if they reply (24h window).
```

Key implementation facts (cite these in review notes if asked):

| Step | Code | Notes |
|---|---|---|
| OAuth connect | `apps/web/src/app/actions/instagram.ts:47-56` → `https://www.instagram.com/oauth/authorize` (Business Login for Instagram), `force_reauth=true`, HMAC-signed `state` bound to `user.id`, 10-min expiry, HttpOnly cookie | Scopes exactly `instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments` |
| Code exchange | `apps/web/src/app/api/auth/instagram/callback/route.ts:88-108` short-lived → 60-day long-lived → `GET /me?fields=id,username` → `subscribed_apps?subscribed_fields=comments` | Tokens stored ONLY in service-role `instagram_tokens` table, never in browser |
| Webhook ingest | `apps/webhook-worker/src/index.ts:83-136` + `parse-comment.ts` accepts `field: comments|comment`, coerces unknown leaves defensively | Responds 401 on bad signature, 503 when saturated (bounded 5s backpressure) |
| Send | `packages/shared/src/instagram-client.ts:220-256` `sendPrivateReply()` | Single message per comment; `already has a reply` treated as idempotent success; 25s timeout below BullMQ 60s lock |
| Throttles | `apps/queue-consumer/src/throttle.ts`, `process-message.ts` 600 DMs/account/hour (Meta hard cap 750), 1 DM per commenter per 24h, quota caps per plan | Guarantees the 7-day / single-message private-reply limits are never violated in practice |
| Token refresh | `apps/queue-consumer/src/token-refresh.ts` daily `17 4 * * *`, refreshes tokens expiring < 14d, marks `needs_reconnect` on code 190 | Long-lived tokens live ~60 days, must be >24h old to refresh |
| Data deletion | `apps/web/src/app/api/webhooks/data-deletion/route.ts` verifies `signed_request` HMAC, purges tokens/campaigns/logs, returns `{url, confirmation_code}` | Status tracker at `/data-deletion?code=…`, policy at `/privacy` |

---

## 2. Login path decision (do not mix paths)

AutoDM uses **Instagram API with Instagram Login** (Business Login for Instagram).

- Users log in with **Instagram credentials** at `instagram.com/oauth/authorize`.
- No Facebook Page linkage required on this path (docs, Aug 2026).
- Your app must use **either** Instagram Login **or** Facebook Login, never both
  (App Review for Instagram API, updated Jun 30 2026).
- Host is `graph.instagram.com`, tokens are Instagram User tokens, API version
  currently `v26.0` (`INSTAGRAM_API_VERSION`).

Consequence: request ONLY the `instagram_business_*` permission family.
Do NOT request `instagram_basic / instagram_manage_* / pages_*` (those belong to
the Facebook Login path) and do NOT request `business_management`,
`pages_show_list`, `ads_management`, etc.

---

## 3. Permissions to request — exact set, justification, and what to leave out

### 3.1 Request these three (Advanced Access each)

| Permission | Why this product needs it (paste into review form) | Screencast must show |
|---|---|---|
| `instagram_business_basic` | Base identity. Required to resolve the owner's IG Business ID (`GET /me`), list their media for campaign setup, and as a dependency of the other two. Without it no other scope can be granted. | OAuth consent screen granting it → dashboard shows connected `@username` + media grid of the owner's real posts. |
| `instagram_business_manage_comments` | Core trigger. Read incoming `comments` webhooks + `GET /{media}/comments` to match the owner's configured keyword; reply-to-comment attribution. | Owner's post → test comment `LINK` from a second account → webhook received → campaign match logged → (paired with messages) DM sent. Show comment visible on the post. |
| `instagram_business_manage_messages` | Core action. Send the single private-reply DM via `POST /me/messages {recipient:{comment_id}}` within 7 days of the comment. Also covers the 24h follow-up window if the recipient replies. | Same flow continued: commenter's IG inbox receives exactly 1 DM containing the configured link + post attachment. Show phone screen of the DM arriving. |

> Nuance (Aug 2026 docs conflict, handle explicitly): the Private Replies
> reference table for Instagram Login lists `basic + manage_comments`, while
> practitioner guides and the messaging docs treat `manage_messages` as the
> send permission and auto-attach the **Human Agent** feature when you request
> it. Request all three and justify `manage_messages` as "sends the DM".
> If a reviewer ever says `manage_messages` is unused, point at the `POST
> /me/messages` call and the DM-arrival footage — that IS the usage.
> Never pre-emptively drop `manage_messages`: without it the send call returns
> a permission error ("connected but silent").

When `instagram_business_manage_messages` is added, Meta auto-adds the
**Human Agent** feature row — acknowledge it in review: "Escalation path is the
native Instagram app: after our single automated private reply, any further
conversation happens 1:1 in the owner's Instagram inbox within the 24h/7-day
windows; we do not operate a separate bot inbox." (Messaging policy requires an
escalation path; native-app handoff is the standard answer for automation tools.)

### 3.2 Do NOT request (will cause rejection if unused)

- `instagram_business_content_publish` / `instagram_business_manage_insights`
  — app never publishes media, never reads insights. A prior internal audit
  already flagged these as over-privileged; current code correctly omits them.
- `instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`,
  `pages_read_engagement`, `pages_show_list`, `business_management`,
  `catalog_management`, Instagram Public Content Access, `ads_*` — Facebook
  Login family, not implemented. Requesting any triggers "permission not used".
- `live_comments` webhook field — only needed for Live broadcasts. Code
  subscribes to `comments` only (`instagram-client.ts:272`), which is correct
  for posts/reels. Do not claim Live support unless you implement it.

Rule (submission guide, 2026): "If you request permissions your app does not
use or that do not align with allowed usage, your submission will not be
approved." Request the minimum testable today; add more later via extension.

---

## 4. Pre-submission checklist (Dashboard + Business + Code)

### A. Business Verification FIRST (gates everything)

1. Meta Business Suite → Business portfolio (you must have **full control**) →
   Security Center → Business Verification.
2. Legal name, address, phone, email, website must match uploaded documents
   **word-for-word** (suffix mismatches like `LLC` vs `Tech` bounce).
3. Upload 2–3 clean, unexpired, readable docs (incorporation / trade licence +
   utility bill or bank statement < 90 days, exact requirements vary by country).
4. Complete domain verification (DNS TXT) and/or phone call verification.
5. Timeline: ~3–14 business days clean; weeks/months if mismatched. Free —
   "expediting services" are scams.
6. Connect the verified Business to the app: App Dashboard → Settings → Basic →
   Verification. Until this shows verified, Advanced Access cannot be granted.

### B. App Dashboard configuration

- App Type: Business. Add product **Instagram → Instagram API setup with
  Instagram login** (not the Facebook-login variant).
- Homepage / Privacy Policy / Terms URLs: all `https://` on the **same domain**
  as the app (e.g. `https://dropautopilot.com[/privacy]`). Cross-domain privacy
  URL is a top rejection reason.
- OAuth: Valid redirect URI exactly
  `https://yourdomain.com/api/auth/instagram/callback` (no trailing slash,
  `https` in prod). Matches `instagram.ts:47` + `callback/route.ts:86`.
- Webhooks → Instagram object → subscribe to `comments` field; set Verify Token
  = `META_WEBHOOK_VERIFY_TOKEN` value; callback URL =
  `https://<worker-host>/api/webhooks/meta`. Use the reviewer's "Test" button.
- Facebook Login → Settings → **Data Deletion Requests**: set Data Deletion
  Callback URL = `https://yourdomain.com/api/webhooks/data-deletion`.
  (Callback OR Instructions URL is mandatory; callback is implemented here.)
- Instagram App ID (from API-setup page, not the top-level Meta App ID) is what
  the OAuth URL uses as `client_id`. Keep `META_APP_ID/SECRET` in server env
  only.
- Roles: keep reviewers OUT of Roles; they test as external users. Add only
  your own test accounts as Testers for pre-review QA.

### C. Production readiness the reviewer will probe

- App publicly reachable over HTTPS (no ngrok, no intranet, no `localhost`).
  Deploy the VPS compose stack first; reviewer must load it externally.
- Make ≥1 successful API call **per requested permission within 30 days** of
  submission (logged within ~2 days; Graph Explorer calls count). Exercise:
  `GET /me`, `GET /{ig-id}/media`, comment-trigger → `POST /me/messages`.
- App in the correct mode sequence: build in Development → Business Verification
  → switch to Live → submit App Review. Do NOT go Live prematurely with only
  Standard Access (real users get "Feature unavailable", and role-only test
  data becomes visible).
- Provide reviewer login instructions + test credentials (see §6 template).
  Web is the only platform supporting Instagram Login — declare Web only.

---

## 5. Submission walkthrough (current flow, 2026)

1. Products → Instagram → **API setup with Instagram login** → *Complete app
   review* chevron → review the 3 permissions (+ auto-added Human Agent) →
   Continue to App Review → **App Review → Requests → Edit**.
2. Action items: confirm externally testable URL; confirm login button visible
   and brand-compliant; write per-permission use-case text (§3.1); confirm ≥1
   API call per permission in last 30 days.
3. Per permission: describe usage → upload **one screencast per permission**
   (1080p+, shows consent screen granting it + the feature working in YOUR UI;
   reviewer replays it step-by-step) → agree to allowed usage. Dependencies
   (`basic` underpins the other two) must all be included.
4. Verification details: platform = Web; step-by-step tester login; test
   user credentials (a real IG Business/Creator account pair, NOT a dashboard
   test user); note `Allow access to messages` toggle state (see §7).
5. Submit → accept Platform Onboarding Terms. Expect ~1 week standard;
   sensitive scopes 2–4 weeks. Track per-permission status independently.

---

## 6. Copy-paste templates

### Reviewer login instructions (Platform Settings field)

```
1. Open https://yourdomain.com and click Log in. Use reviewer test account
   (email / password below) — this is a standard app account, no Meta role.
2. You land on Creator Studio. Click "Connect Instagram" → you are redirected
   to instagram.com OAuth. Log in with the provided IG Business test account
   and approve instagram_business_basic, instagram_business_manage_comments,
   instagram_business_manage_messages.
3. Back on /dashboard you see the connected @username and the account's media
   grid (basic). Create a campaign: pick the top post, keyword LINK, message
   "Here is your link: {{link}}".
4. From a SECOND Instagram account (commenter credentials below), comment
   "LINK please" on that post. Within ~60s the commenter inbox receives exactly
   one DM with the link (manage_comments + manage_messages, private reply).
   Replies to the DM work inside the 24h window.
Test accounts: app login reviewer@example.com / <pass>; IG owner @… / <pass>;
IG commenter @… / <pass>. "Allow access to messages" is ON (IG → Messages and
story replies → Message requests → Connected tools).
```

### Per-permission justification (short, specific — adapt)

- **basic**: "Creator Studio calls GET /me and GET /{ig-id}/media after OAuth to
  display the owner's profile and post picker. No narrower scope exposes the
  account ID/media list."
- **manage_comments**: "Webhook POST /api/webhooks/meta receives comment events;
  server matches campaign keywords and calls GET /{media}/comments for context.
  Required to detect the LINK trigger."
- **manage_messages**: "On keyword match, server calls POST /me/messages with
  {recipient:{comment_id}} to deliver the single 7-day private-reply DM. No
  other send path exists."

---

## 7. Code changes required before you submit (gap analysis)

Priority order. Items 1–3 will get you rejected outright if skipped.

1. **Unify contact identity + domain.** Code currently mixes
   `privacy@dropautopilot.com`, `privacy@autodm.app`, `support@…`,
   `team@dropautopilot.com`, app name AutoDM vs DropAutopilot, and
   `metadataBase https://dropautopilot.com`. Reviewers cross-check policy ↔
   deletion page ↔ dashboard ↔ App Dashboard domain. Fix: single brand, single
   domain, single `privacy@<domain>` everywhere; ensure `NEXT_PUBLIC_APP_URL`,
   homepage URL, privacy URL, and deletion callback share that domain over HTTPS.
2. **Harden privacy policy for permission-level review.** `/privacy` must
   explicitly name each requested permission, what data each touches, retention
   (tokens until disconnect/uninstall; comment/DM logs N days; campaigns until
   deleted), and deletion methods with the live `/data-deletion` URL + contact
   email. Generic "we respect privacy" + mismatched retention claims are the #1
   policy rejection.
3. **Terms of Service page** (`/terms`) [COMPLETED & LIVE].
   The `/terms` page is fully live and linked across the footer, login, and registration flows.
   It includes explicit automation consent, acceptable-use policies (anti-spam), 7-day single private
   reply messaging limits, transparent billing terms, Cashfree Refund & Cancellation Policy (7-day money back),
   and complete Grievance Officer details.
4. **Prove `manage_messages` usage in-product (or drop it — not recommended).**
   No `messages` webhook or inbox exists; the only send is the private reply.
   That IS valid usage, but make it undeniable: surface "DM delivered" state
   per campaign in Creator Studio (already have `dms_sent_count`; add last-DM
   timestamp/status) so the screencast shows data rendered in YOUR front-end,
   not just a phone notification. Success tokens/console logs alone are rejected.
5. **Reviewer test harness.** Add a visible "Connect Instagram" entry point
   reachable without a paid account, plus seeded demo campaign copy. Ensure
   `?error=` states (`denied`, `invalid_state`, `no_page_linked`,
   `not_professional`) render human-readable help — reviewers intentionally deny
   consent and use non-Business accounts to test error paths.
6. **Document the IG-side toggle in-app.** "Allow access to messages" (IG →
   Messages and story replies → Message requests → Connected tools) must be ON
   or sends fail silently while showing "connected". Add a dashboard checklist
   hint + link; include its state in your screencast. This is the most common
   "connected but silent" support ticket and reviewers hit it too.
7. **Human Agent disclosure.** With `manage_messages` the dashboard auto-adds a
   Human Agent row. Add one paragraph to privacy/terms: "Automated private reply
   (1 msg / 7 days); human follow-up happens natively in the owner's Instagram
   inbox within platform windows." No code inbox required, but the statement is.
8. **Do not add `live_comments`, content_publish, insights, or any Facebook-login
   scopes** to chase "future features". Unused-permission requests are rejected
   and slow the whole submission. Add later via extension when code is live.

Non-blocking (already correct, keep): least-privilege 3-scope set, HMAC state +
single-use cookie, service-role-only token table, `comments`-only webhook
subscription with `DELETE`-then-`POST subscribed_fields=comments` (prevents
stale `messages` field), signature verification with fail-closed replay window,
deletion callback contract `{url, confirmation_code}` over HTTPS.

---

## 8. Screencast scripts (one video per permission, real accounts only)

Rules: real IG Business/Creator owner + real commenter account (test users
rejected); show the OAuth consent screen granting the scope; show the data in
YOUR UI; 1080p+; <3 min each; reviewer must be able to reproduce every click.

- **basic (90s):** app login → Connect Instagram → consent screen (all 3 scopes
  visible) → dashboard shows `@owner`, profile, media grid. Narrate: "basic
  provides identity + media list."
- **manage_comments (120s):** open owner's post → comment `LINK` from commenter
  account (show comment on post) → cut to server logs/dashboard "comment
  matched campaign" → show campaign `sent_count` increment. Narrate trigger.
- **manage_messages (120s):** same comment → commenter's phone/IG inbox receives
  exactly ONE DM with link + post reference → reply from commenter → owner sees
  it in IG app within 24h window. Narrate 7-day/single-message limits.

Common instant-fail mistakes: test-user accounts, missing consent screen,
"token acquired" console instead of rendered data, combined single video for all
scopes, staging URL behind auth the reviewer cannot reach.

---

## 9. Testing the deletion callback before submission

1. Log in with a real (tester) flow, connect IG, create a campaign.
2. In IG/FB: Accounts Center → Your Information and Permissions → Apps and
   Websites → remove the app → Send Request (or POST a signed `signed_request`
   to `/api/webhooks/data-deletion` in staging to simulate).
3. Assert: HTTP 200 JSON with BOTH `url` and `confirmation_code`; `url` loads
   publicly over HTTPS and shows pending→completed; tokens/campaigns/logs for
   that `meta_user_id` are gone; Redis keys evicted.
4. Confirm privacy policy deletion section describes exactly this flow + the
   tracker URL + contact email. Mismatched policy ↔ callback ↔ permissions is a
   standard rejection.

Current implementation already meets the contract; the work is registering the
HTTPS URL in Facebook Login → Settings and running the live test above.

---

## 10. Top rejection reasons → fix

| Rejection | Fix |
|---|---|
| Business Verification incomplete / name mismatch | Verify Business FIRST; exact-match docs; domain + phone verification |
| Permission requested but not demonstrated | One screencast per scope showing in-app data; never request roadmap scopes |
| Vague justification ("social features") | Use §6 feature-level copy naming endpoints |
| Privacy policy off-domain / generic / missing per-permission disclosure | Same-domain HTTPS policy naming all 3 scopes + retention + deletion URL |
| Deletion callback 404 / HTTP / wrong JSON / untested | HTTPS callback returning `{url, confirmation_code}`; live-test §9 |
| Screencast uses test user / hides consent | Real Business accounts, consent visible, reproducible steps |
| No API call in last 30 days per permission | Exercise each scope via app or Graph Explorer ≤30d before submit |
| App not externally testable / reviewer can't log in | Public HTTPS deploy + §6 credentials; Web platform only |
| Human Agent escalation missing | Add native-inbox escalation paragraph (§7.7) |
| App in Development mode | Verify business → Live → submit; don't flip early |

Timeline honesty: 1 week Business Verification (clean) + 1–3 weeks App Review
+ 1–2 weeks rejection iteration = plan 4–8 weeks. Meta decides independently;
no preparation guarantees approval.

---

## Sources (accessed Sep 2026)

- App Review for Instagram API (updated Jun 30 2026) —
  https://developers.facebook.com/docs/instagram-platform/app-review/
- Instagram Platform Overview / permissions & login types —
  https://developers.facebook.com/docs/instagram-platform/overview
- Business Login for Instagram (scopes incl. Jan 2025 rename) —
  https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login/
- App Review submission guide (screencast + 30-day API-call rules) —
  https://developers.facebook.com/documentation/resp-plat-initiatives/individual-processes/app-review/submission-guide
- Private Replies, Instagram Login vs Facebook Login (7-day / single-message) —
  https://developers.facebook.com/docs/instagram-platform/private-replies and
  https://developers.facebook.com/docs/messenger-platform/instagram/features/private-replies
- Messaging API 24h window + Human Agent escalation —
  https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api/
- Data Deletion Callback contract `{url, confirmation_code}` —
  https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback
- Business Verification (Advanced Access gate since Feb 2023) —
  https://developers.facebook.com/docs/development/release/business-verification/
- Practitioner cross-checks (Standard-Access wall, per-permission review,
  IG-side "Allow access to messages" toggle, Jun–Aug 2026) —
  https://singhamandeep.com/instagram-api-advanced-access-approval/ ,
  https://creatorflow.so/blog/instagram-dm-automation-permissions-checklist/

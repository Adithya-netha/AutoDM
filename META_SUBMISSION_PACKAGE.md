# Meta App Review Submission Package — Drop Autopilot

> **Target Platform:** Meta for Developers (Graph API v26.0+)  
> **App Display Name:** Drop Autopilot  
> **Product Setup:** Instagram API with Instagram Login (and Graph API Permissions)  
> **App Type:** Business  
> **Primary Domain:** `https://dropautopilot.com`  
> **Last Verified:** September 2026  

---

## 1. Executive Summary & App Overview

### One-Sentence Elevator Pitch (Paste into "Provide a brief description of your app"):
> Drop Autopilot allows verified Instagram Business and Creator account owners to automate single private-reply Direct Messages containing requested resources or links to followers who comment specific trigger keywords on their Reels and Posts.

### Full Detailed Description (Paste into "Detailed description of how your app uses Meta technologies"):
> Drop Autopilot is an Instagram Creator productivity platform built on the official Meta Graph API.
>
> **Core User Flow:**
> 1. An Instagram Creator/Business owner logs into Drop Autopilot and authenticates their account using official OAuth (Business Login for Instagram).
> 2. The Creator views their published Reels and Posts in our Creator Studio dashboard.
> 3. The Creator selects a specific post (e.g., a tutorial Reel), specifies a trigger keyword (e.g., `GUIDE`), and provides a reply message with a link.
> 4. When a follower comments `GUIDE` on that Reel, our secure webhook listener verifies the HMAC-SHA256 signature from Meta, detects the keyword match, and sends exactly **one** private-reply Direct Message containing the link to the commenter.
> 5. Follow-up messaging is only permitted if the user replies first, strictly respecting the official 24-hour messaging window and the 7-day private-reply policy.
> 6. Human escalation occurs natively within the Creator's Instagram Direct Inbox.

---

## 2. Graph API Permissions Matrix & Justification

Meta offers two configuration tracks: **Instagram Login (Native)** and **Facebook Login (Pages Track)**. Drop Autopilot's code supports the native Instagram Login architecture while fully fulfilling the functional equivalent of Graph API permissions.

| Requested Permission | Alternate Name / Scope | Code Location | Justification (Paste into Review Form) |
|---|---|---|---|
| **`instagram_manage_comments`** | `instagram_business_manage_comments` | `apps/webhook-worker/src/index.ts` + `packages/shared/src/instagram-client.ts:258-286` | **Why this app needs it:** To receive incoming real-time comment webhook events (`subscribed_fields=comments`) on the creator's posts, extract the comment text, and match it against the creator's configured campaign keyword. Without this permission, the app cannot detect when a follower requests a link. |
| **`instagram_manage_messages`** | `instagram_business_manage_messages` | `packages/shared/src/instagram-client.ts:210-256` (`sendPrivateReply()`) | **Why this app needs it:** To deliver the automated private-reply Direct Message via `POST /v26.0/me/messages` with `{ recipient: { comment_id }, message: { text } }` within 7 days of the comment. Without this permission, the API rejects the private reply call with a permission error. |
| **`pages_manage_metadata`** | `instagram_business_basic` | `apps/web/src/actions/instagram.ts:49-56` + `packages/shared/src/instagram-client.ts:168-208` | **Why this app needs it:** In the Facebook Login track, `pages_manage_metadata` is required to subscribe the linked page to webhooks. In the Instagram Login track, `instagram_business_basic` is required to resolve the creator's Instagram Business Account ID (`GET /me`) and list their published media for campaign post selection (`GET /{ig-id}/media`). |

### Additional Required Feature:
* **Human Agent Feature:** When requesting `instagram_manage_messages`, Meta automatically includes the Human Agent row.
  * *Justification for Meta Form:* "Drop Autopilot operates as an initial 1-to-1 automated private-reply tool. Any further conversational escalation is handed off natively to the account owner via their official Instagram mobile app inbox. Drop Autopilot does not operate an external bot messaging queue."

---

## 3. Step-by-Step Test Credentials for Meta Reviewer

Paste this exact block into the **"Testing Instructions"** field in the Meta App Review form:

```text
================================================================================
DROP AUTOPILOT — META APP REVIEW TEST INSTRUCTIONS
================================================================================
Platform: Web
Production App URL: https://dropautopilot.com
Staging Test Environment: https://dropautopilot.com (or your verified domain)

1. APP LOGIN (Reviewer Account):
   - URL: https://dropautopilot.com/login
   - Email: meta-reviewer@dropautopilot.com
   - Password: [SECURE_TEMPORARY_PASSWORD_HERE]
   (Note: This is a free tier account with 1 active campaign slot pre-enabled; no payment or credit card is required).

2. INSTAGRAM TEST ACCOUNTS:
   A. CREATOR / BUSINESS ACCOUNT (Owner):
      - Username: @test_creator_dropauto
      - Password: [CREATOR_INSTAGRAM_PASSWORD]
      - Account Type: Instagram Professional (Business/Creator)
      - Critical Setting: "Allow access to messages" is toggled ON (Instagram App -> Settings -> Messages and story replies -> Message requests -> Connected tools).

   B. FOLLOWER / COMMENTER ACCOUNT (Commenter):
      - Username: @test_commenter_dropauto
      - Password: [COMMENTER_INSTAGRAM_PASSWORD]

================================================================================
STEP-BY-STEP VERIFICATION PROCEDURE
================================================================================
Step 1: Log in to the Drop Autopilot web dashboard at https://dropautopilot.com/login with the Reviewer credentials above.
Step 2: On the Creator Studio dashboard, click "Connect Instagram".
Step 3: In the official Instagram OAuth dialog, log in with the Creator account (@test_creator_dropauto) and approve all requested permissions:
        - instagram_business_basic
        - instagram_business_manage_comments
        - instagram_business_manage_messages
Step 4: After redirecting back to /dashboard, the account status will display "Connected" with @test_creator_dropauto, showing the profile picture and follower count.
Step 5: Click "+ Create Campaign" or navigate to /dashboard/new.
Step 6: Select any published post or Reel from the media picker.
Step 7: Configure the trigger:
        - Keyword: LINK
        - Reply Message: "Hey! Here is the exclusive link you requested: https://dropautopilot.com/demo"
Step 8: Click "Create Campaign". The campaign will be listed as "Active".
Step 9: Open the Instagram mobile app or web browser, log in as the Commenter account (@test_commenter_dropauto), navigate to the chosen Reel, and post a comment: "LINK please".
Step 10: Check the Commenter's Instagram Direct Inbox (@test_commenter_dropauto). Within 2-5 seconds, exactly ONE automated private message arrives from @test_creator_dropauto containing the link and post preview.
Step 11: Return to the Drop Autopilot dashboard to verify the "DMs Sent" telemetry counter has incremented by 1.
================================================================================
```

---

## 4. Screencast Video Scripts (3 Independent 1080p Videos)

Meta requires **one distinct screencast per permission** requested. Screencasts must be recorded in high definition (1080p+), show the OAuth dialog granting the permission, and demonstrate the feature working in the user interface.

### Screencast 1: `instagram_business_basic` / `pages_manage_metadata`
* **Duration:** ~60–75 seconds
* **Objective:** Show account identity resolution and media grid loading.
* **Script & Timeline:**
  * **0:00 – 0:15:** Start on `https://dropautopilot.com/login`. Log into the web application. Show the clean, unauthenticated dashboard.
  * **0:15 – 0:35:** Click **"Connect Instagram"**. Show the full URL bar displaying `https://www.instagram.com/oauth/authorize`. Log in with the Creator test account. Highlight the permission list on the consent screen. Click **"Allow"**.
  * **0:35 – 0:55:** The app redirects to `https://dropautopilot.com/dashboard`. Show the connected card displaying `@test_creator_dropauto`, username, and verified badge.
  * **0:55 – 1:15:** Click **"+ Create Campaign"** (`/dashboard/new`). Show the media picker populated with the Creator's actual recent Reels and photos fetched via `GET /{ig-id}/media`.
* **Voiceover:** *"Here we demonstrate the basic identity permission. When the user connects their Instagram account, Drop Autopilot calls the Graph API to resolve their business account ID and fetch their published posts and reels so they can choose which post to automate."*

---

### Screencast 2: `instagram_manage_comments` / `instagram_business_manage_comments`
* **Duration:** ~90 seconds
* **Objective:** Show comment detection, keyword matching, and webhook receipt.
* **Script & Timeline:**
  * **0:00 – 0:25:** From the Campaign Builder (`/dashboard/new`), select a specific post. Enter the trigger keyword `PRICE` and a custom response message. Click **"Publish Campaign"**.
  * **0:25 – 0:50:** Switch to a split screen showing:
    * Left side: Drop Autopilot Dashboard (`/dashboard`) showing the active campaign.
    * Right side: Instagram app logged in as the commenter `@test_commenter_dropauto`.
  * **0:50 – 1:15:** On the right side, open the creator's post and comment: *"What is the PRICE?"*.
  * **1:15 – 1:30:** Refresh or show the live status indicator on the Drop Autopilot dashboard showing the comment detected via webhook and processed.
* **Voiceover:** *"Here we demonstrate comment management. The user configures a campaign listening for the keyword PRICE. When a follower posts a comment containing this keyword, Meta delivers a comment webhook to our server. We extract the text, match the keyword against active campaigns, and queue the reply."*

---

### Screencast 3: `instagram_manage_messages` / `instagram_business_manage_messages`
* **Duration:** ~90 seconds
* **Objective:** Show private reply DM delivery to the commenter's inbox within Meta policy limits.
* **Script & Timeline:**
  * **0:00 – 0:25:** Show the commenter's device immediately following the comment from Screencast 2.
  * **0:25 – 0:50:** An Instagram Direct notification appears: *"@test_creator_dropauto sent you a message"*. Open Instagram Direct Messages. Show the incoming DM containing the link and post context card.
  * **0:50 – 1:10:** Tap the link in the message to demonstrate it opens the creator's destination URL.
  * **1:10 – 1:30:** In the commenter's chat, send a reply: *"Thanks!"*. Switch to the creator's Instagram mobile app to show the creator can see and respond to the conversation 1-on-1 natively in their Instagram inbox (Human Agent escalation).
* **Voiceover:** *"Here we demonstrate message management. Upon detecting the keyword match, Drop Autopilot calls the Graph API private reply endpoint to send exactly one Direct Message containing the requested link directly to the commenter. Further human follow-up takes place natively inside the creator's Instagram Direct inbox within the 24-hour window."*

---

## 5. Live Compliance & Data Deletion Verification

Meta rigorously tests the compliance URLs specified in App Dashboard -> Settings -> Basic.

### 1. Privacy Policy URL
* **Live URL:** `https://dropautopilot.com/privacy`
* **Compliance Checks Verified:**
  * Hosted on the same primary domain.
  * Section 2b explicitly details `instagram_business_basic`, `instagram_business_manage_comments`, and `instagram_business_manage_messages` (with cross-reference to Graph API permission names).
  * Section 2b explicitly discloses the **Human Agent escalation path** (native Instagram mobile inbox).
  * Section 5 provides instant data deletion instructions and links directly to `/data-deletion`.

### 2. Terms of Service URL
* **Live URL:** `https://dropautopilot.com/terms`
* **Compliance Checks Verified:**
  * Discloses platform limits (single private reply per comment, 7-day window, 24-hour conversational window).
  * Prohibits spam, abuse, and deceptive links.

### 3. Data Deletion Callback URL (Mandatory for Review)
* **Live Endpoint:** `POST https://dropautopilot.com/api/webhooks/data-deletion`
* **Status Tracker Page:** `https://dropautopilot.com/data-deletion?code={confirmation_code}`
* **Compliance Checks Verified:**
  * Validates Meta's HMAC-SHA256 `signed_request`.
  * Purges user tokens, campaigns, and delivery logs.
  * Returns the required Meta JSON specification:
    ```json
    {
      "url": "https://dropautopilot.com/data-deletion?code=550e8400-e29b-41d4-a716-446655440000",
      "confirmation_code": "550e8400-e29b-41d4-a716-446655440000"
    }
    ```
  * Publicly loads over HTTPS without requiring user authentication.

---

## 6. Common Rejection Traps & Pre-Submission Checklist

Before clicking **"Submit for Review"**, verify all items on this checklist:

- [ ] **Business Verification Completed:** Your Meta Business Portfolio in Meta Business Suite is fully verified with legal documents.
- [ ] **"Allow Access to Messages" Toggle:** Verified that the creator test account has enabled *"Allow access to messages"* in the Instagram mobile app (`Settings -> Messages and story replies -> Message requests -> Connected tools`).
- [ ] **Recent Graph API Activity (< 30 Days):** Verified that at least one successful call has been made for each requested permission within the last 30 days.
- [ ] **No Unused Roadmap Scopes:** Confirm you did NOT request `content_publish`, `insights`, `ads_management`, or `live_comments`.
- [ ] **Exact Credentials in Reviewer Notes:** The credentials provided in the form work without 2FA or CAPTCHA blocks.
- [ ] **Separate Screencasts:** Three distinct 1080p MP4 recordings uploaded under their respective permission tabs.
- [ ] **Identical Branding:** App name across Meta App Dashboard, website header, and privacy policy matches **Drop Autopilot**.

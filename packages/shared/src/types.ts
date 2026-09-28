// packages/shared/src/types.ts
// Domain types shared across apps and packages.
// Spec reference: §5.3 (status enums), §5.4 (queue message contract).

// ============================================================
// Status enums
// ============================================================

export type CampaignStatus = "active" | "paused";

export type MessageStatus = "sent" | "failed" | "rate_limited";

export type PlanId = "free" | "pro";

export type SubscriptionStatus =
  | "inactive"
  | "active"
  | "on_hold"
  | "cancelled"
  | "expired";

export type WebhookSource = "meta" | "dodo" | "cashfree";

export type InstagramConnectionStatus =
  | "connected"
  | "needs_reconnect"
  | "expired"
  /** Set on a user's other accounts when a different IG account is connected */
  | "disconnected";

// ============================================================
// Lead Capture & Interaction types
// ============================================================

export type LeadCaptureField = "email" | "phone" | "both";

export type InteractionSessionStep =
  | "follow_gate_pending"
  | "lead_name_pending"
  | "lead_email_pending"
  | "lead_phone_pending"
  | "completed";

export interface LeadCaptureData {
  email?: string;
  phone?: string;
  first_name?: string;
  ig_username?: string;
}

// ============================================================
// Queue message contract — BullMQ SEND_QUEUE
// Spec reference: §5.4
// RULES:
//   - Never put access tokens in the queue message.
//   - Never put full reply text in the queue message.
//     Consumer loads campaign from DB on each dequeue.
// ============================================================

export type TriggerType = "post" | "story" | "all_stories" | "story_mention";

export interface SendQueueMessage {
  /** Discriminator between comment triggers and ongoing DM interactions */
  type?: "comment_trigger" | "dm_interaction";
  /** Trigger type (post comment vs story reply vs story mention) */
  trigger_type?: TriggerType;
  /** Campaign that matched */
  campaign_id: string;
  /** Instagram-scoped user id of the commenter/interactor (recipient) */
  recipient_ig_scoped_id: string;
  /** Meta comment id — primary idempotency key for comment private replies */
  comment_id?: string;
  /** Media / post / story id the interaction was on (debug + safety re-check) */
  media_id?: string;
  /** Story id if triggered by a story reply */
  story_id?: string;
  /** Raw comment text or incoming DM text */
  comment_text?: string;
  /** Quick reply payload if this is a button click (e.g. CHECK_FOLLOW) */
  quick_reply_payload?: string;
  /**
   * Commenter's Instagram username as delivered by the Meta webhook
   * (from.username). Optional — absent for some private/restricted senders.
   * Used ONLY to @mention them in the public acknowledgement reply.
   * Never trusted blindly: validated against the username alphabet at use.
   */
  commenter_username?: string;
  /** Enqueued timestamp ISO */
  enqueued_at: string;
}

// ============================================================
// DTOs
// ============================================================

/** Input DTO for campaign creation (from client → server action).
 *  The Instagram account is always resolved server-side from the
 *  authenticated user — never accepted from the client. */
export interface CreateCampaignInput {
  name: string;
  trigger_type?: TriggerType;
  trigger_post_id: string;
  trigger_post_permalink?: string;
  trigger_post_thumbnail_url?: string;
  trigger_keyword: string;
  reply_message: string;
  reply_link?: string;
  follow_gate_enabled?: boolean;
  follow_gate_message?: string;
  lead_capture_enabled?: boolean;
  lead_capture_field?: LeadCaptureField;
  lead_ask_name?: boolean;
  lead_prompt_message?: string;
  lead_success_message?: string;
  match_all_comments?: boolean;
  public_reply_enabled?: boolean;
  ig_account_id?: string;
}


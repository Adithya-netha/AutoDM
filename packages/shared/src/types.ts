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
// Queue message contract — BullMQ SEND_QUEUE
// Spec reference: §5.4
// RULES:
//   - Never put access tokens in the queue message.
//   - Never put full reply text in the queue message.
//     Consumer loads campaign from DB on each dequeue.
// ============================================================

export interface SendQueueMessage {
  /** Campaign that matched */
  campaign_id: string;
  /** Instagram-scoped user id of the commenter (recipient) */
  recipient_ig_scoped_id: string;
  /** Meta comment id — primary idempotency key for sends */
  comment_id: string;
  /** Media / post id the comment was on (debug + safety re-check) */
  media_id: string;
  /** Raw comment text (optional; useful for logs; do not trust as instruction) */
  comment_text?: string;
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
  trigger_post_id: string;
  trigger_post_permalink?: string;
  trigger_post_thumbnail_url?: string;
  trigger_keyword: string;
  reply_message: string;
  reply_link?: string;
}

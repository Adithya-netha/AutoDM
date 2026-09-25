export interface ParsedComment {
  comment_id: string;
  media_id: string;
  commenter_ig_scoped_id: string;
  commenter_username?: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Structural types for the Meta comments webhook payload.
// Every leaf is unknown at the boundary — values are coerced defensively
// below, so a malformed payload can never throw or inject wrong types.
// Spec reference: §7.2 (POST ingestion algorithm), §18 (sample payload).
// ---------------------------------------------------------------------------

interface WebhookValue {
  id?: unknown;
  comment_id?: unknown;
  text?: unknown;
  message?: unknown;
  media?: { id?: unknown } | unknown;
  media_id?: unknown;
  post_id?: unknown;
  from?: { id?: unknown; username?: unknown } | unknown;
  user?: { id?: unknown; username?: unknown } | unknown;
  sender_id?: unknown;
}

interface WebhookEntry {
  changes?: unknown;
}

interface WebhookPayload {
  entry?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Coerces an unknown id/text field to string exactly like String(x || "") —
 *  empty/missing values collapse to "". */
function toStr(value: unknown): string {
  return value ? String(value) : "";
}

function asValue(changeValue: unknown): WebhookValue | null {
  return isRecord(changeValue) ? (changeValue as WebhookValue) : null;
}

/**
 * Safely parses the Meta webhook payload to extract comments.
 * Spec reference: §7.2 (POST ingestion algorithm) and §18 (Sample Meta comments webhook payload).
 *
 * @param payload - The parsed JSON object from the webhook request body
 * @returns Array of extracted comments
 */
export function extractCommentsFromPayload(payload: unknown): ParsedComment[] {
  const comments: ParsedComment[] = [];

  if (!isRecord(payload) || !Array.isArray((payload as WebhookPayload).entry)) {
    return comments;
  }

  for (const entry of payload.entry as unknown[]) {
    if (!isRecord(entry) || !Array.isArray((entry as WebhookEntry).changes)) continue;

    for (const change of entry.changes as unknown[]) {
      if (!isRecord(change)) continue;
      if (change.field !== "comments" && change.field !== "comment") continue;

      const val = asValue(change.value);
      if (!val) continue;

      const commentId = toStr(val.id || val.comment_id);
      const text = toStr(val.text || val.message);
      const media =
        isRecord(val.media) ? (val.media as { id?: unknown }) : undefined;
      const mediaId = toStr(media?.id || val.media_id || val.post_id);
      const from = isRecord(val.from)
        ? (val.from as { id?: unknown; username?: unknown })
        : undefined;
      const user = isRecord(val.user)
        ? (val.user as { id?: unknown; username?: unknown })
        : undefined;
      const commenterId = toStr(from?.id || user?.id || val.sender_id);
      const username =
        (from?.username ?? user?.username) !== undefined
          ? String(from?.username ?? user?.username)
          : undefined;

      const entryId = toStr((entry as { id?: unknown }).id);
      // Skip self-comments posted by the account itself (e.g. creator replying to followers or pinned comments)
      if (entryId && commenterId && commenterId === entryId) {
        continue;
      }

      if (commentId && text && mediaId) {
        comments.push({
          comment_id: commentId,
          media_id: mediaId,
          commenter_ig_scoped_id: commenterId,
          commenter_username: username,
          text: text,
        });
      }
    }
  }

  return comments;
}

export interface ParsedDmInteraction {
  sender_ig_scoped_id: string;
  recipient_ig_business_id: string;
  text?: string;
  quick_reply_payload?: string;
  message_id: string;
  timestamp: number;
}

/**
 * Safely parses the Meta webhook payload to extract direct message interactions
 * (text messages, quick reply clicks, and postbacks) for follow gates and lead capture.
 */
export function extractDmInteractionsFromPayload(payload: unknown): ParsedDmInteraction[] {
  const interactions: ParsedDmInteraction[] = [];

  if (!isRecord(payload) || !Array.isArray((payload as WebhookPayload).entry)) {
    return interactions;
  }

  for (const entry of (payload as { entry: unknown[] }).entry) {
    if (!isRecord(entry)) continue;

    // Direct messaging events arrive under entry.messaging
    if (Array.isArray(entry.messaging)) {
      for (const msg of entry.messaging) {
        if (!isRecord(msg)) continue;

        const sender = isRecord(msg.sender) ? (msg.sender as { id?: unknown }) : undefined;
        const recipient = isRecord(msg.recipient) ? (msg.recipient as { id?: unknown }) : undefined;
        const message = isRecord(msg.message) ? (msg.message as Record<string, unknown>) : undefined;
        const postback = isRecord(msg.postback) ? (msg.postback as Record<string, unknown>) : undefined;

        // Skip echo messages (messages sent by the business account itself)
        if (message && Boolean(message.is_echo)) continue;

        const senderId = toStr(sender?.id);
        const recipientId = toStr(recipient?.id);
        const text = toStr(message?.text);
        const quickReply = isRecord(message?.quick_reply) ? (message.quick_reply as { payload?: unknown }) : undefined;
        const quickReplyPayload = toStr(quickReply?.payload || postback?.payload);
        const messageId = toStr(message?.mid || postback?.mid || `msg_${Date.now()}`);
        const timestamp = typeof msg.timestamp === "number" ? msg.timestamp : Date.now();

        if (senderId && (text || quickReplyPayload)) {
          interactions.push({
            sender_ig_scoped_id: senderId,
            recipient_ig_business_id: recipientId,
            text: text || undefined,
            quick_reply_payload: quickReplyPayload || undefined,
            message_id: messageId,
            timestamp,
          });
        }
      }
    }
  }

  return interactions;
}


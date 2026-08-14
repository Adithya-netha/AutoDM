export interface ParsedComment {
  comment_id: string;
  media_id: string;
  commenter_ig_scoped_id: string;
  commenter_username?: string;
  text: string;
}

/**
 * Safely parses the Meta webhook payload to extract comments.
 * Spec reference: §7.2 (POST ingestion algorithm) and §18 (Sample Meta comments webhook payload).
 *
 * @param payload - The parsed JSON object from the webhook request body
 * @returns Array of extracted comments
 */
export function extractCommentsFromPayload(payload: any): ParsedComment[] {
  const comments: ParsedComment[] = [];

  if (!payload || !Array.isArray(payload.entry)) {
    return comments;
  }

  for (const entry of payload.entry) {
    if (!Array.isArray(entry.changes)) continue;

    for (const change of entry.changes) {
      if ((change.field === "comments" || change.field === "comment") && change.value) {
        const val = change.value;
        const commentId = String(val.id || val.comment_id || "");
        const text = String(val.text || val.message || "");
        const mediaId = String(val.media?.id || val.media_id || val.post_id || "");
        const commenterId = String(val.from?.id || val.user?.id || val.sender_id || "");
        const username = val.from?.username || val.user?.username;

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
  }

  return comments;
}

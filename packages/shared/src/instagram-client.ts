// packages/shared/src/instagram-client.ts
// Instagram Graph API client
// Spec reference: §7.1, §15.1

import { createLogger } from "./logger.js";

const log = createLogger("IGClient");

export interface InstagramClientEnv {
  META_APP_ID: string;
  META_APP_SECRET: string;
  INSTAGRAM_API_VERSION: string; // e.g. "v26.0"
  /** Per-request Graph API timeout in ms (default: 25000). */
  GRAPH_API_TIMEOUT_MS?: string;
}

export interface TokenResult {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

export interface InstagramBusinessProfile {
  igBusinessAccountId: string;
  username?: string;
}

export interface MediaItem {
  id: string;
  caption?: string;
  media_type: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
}

export interface MediaPaging {
  cursors?: { before?: string; after?: string };
  next?: string;
}

export interface MediaPage {
  data: MediaItem[];
  paging?: MediaPaging;
}

export interface SendPrivateReplyResult {
  ok: boolean;
  id?: string;
  error?: string;
  code?: number | string;
}

export interface QuickReplyOption {
  content_type?: "text";
  title: string;
  payload: string;
}

export interface MessageButton {
  type: "postback" | "web_url";
  title: string;
  payload?: string;
  url?: string;
}

export interface SendMessageParams {
  accessToken: string;
  recipient: { comment_id: string } | { id: string };
  message: string;
  quickReplies?: QuickReplyOption[];
  buttons?: MessageButton[];
}

export interface UserFollowsResult {
  follows: boolean;
  name?: string;
  username?: string;
  /**
   * True when the follow status could not be determined (e.g. Meta Code 230
   * "User consent required" for strangers who never messaged the business).
   * Callers MUST NOT treat unknown as "not following" — an unknown status
   * means "no information", and gating on it false-accuses real followers.
   */
  unknown?: boolean;
  error?: string;
}

export interface InstagramClient {
  exchangeCodeForShortLivedToken(code: string, redirectUri: string): Promise<TokenResult>;
  exchangeForLongLivedToken(shortLivedToken: string): Promise<TokenResult>;
  /** Exchanges a valid long-lived token for a fresh ~60-day one. Meta requires
   *  the token to be >24h old and not yet expired. */
  refreshLongLivedToken(longLivedToken: string): Promise<TokenResult>;
  getInstagramBusinessProfile(accessToken: string): Promise<InstagramBusinessProfile>;
  listRecentMediaPage(
    accessToken: string,
    igBusinessAccountId: string,
    options?: { limit?: number; after?: string }
  ): Promise<MediaPage>;
  getActiveStories(accessToken: string, igBusinessAccountId: string): Promise<MediaItem[]>;
  sendPrivateReply(params: { accessToken: string; commentId: string; message: string }): Promise<SendPrivateReplyResult>;
  sendMessage(params: SendMessageParams): Promise<SendPrivateReplyResult>;
  /**
   * Posts a public reply to a comment (visible to everyone under the post).
   * Used for delivery acknowledgements ("Sent! Check your DM").
   * Non-fatal by design — callers should warn-and-continue on failure.
   */
  replyToCommentPublicly(params: { accessToken: string; commentId: string; message: string }): Promise<SendPrivateReplyResult>;
  checkUserFollowsBusiness(accessToken: string, userScopedId: string): Promise<UserFollowsResult>;
  subscribeAppToWebhooks(accessToken: string, igBusinessAccountId: string): Promise<{ success: boolean }>;
}


export function createInstagramClient(env: InstagramClientEnv): InstagramClient {
  const graphBaseUrl = `https://graph.instagram.com/${env.INSTAGRAM_API_VERSION}`;
  const graphBaseUrlNoVersion = `https://graph.instagram.com`;
  const apiBaseUrl = `https://api.instagram.com`;

  // Env-tunable per-request timeout (kept below the BullMQ lock duration)
  const requestTimeoutMs = (() => {
    const parsed = parseInt(env.GRAPH_API_TIMEOUT_MS || "", 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 25000;
  })();

  async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      
      const appUsageHeader = response.headers.get("x-app-usage");
      const pageUsageHeader = response.headers.get("x-business-use-case-usage");

      if (appUsageHeader) {
        try {
          const usage = JSON.parse(appUsageHeader);
          if (usage.call_count >= 90 || usage.total_time >= 90 || usage.total_cputime >= 90) {
            throw new Error(`Graph API App Limit Warning: Global app usage reached ${usage.call_count}% (Code: APP_LIMIT_90)`);
          }
        } catch(e) {
          if (e instanceof Error && e.message.includes("APP_LIMIT_90")) throw e;
        }
      }

      if (pageUsageHeader) {
        try {
           const usageMap = JSON.parse(pageUsageHeader);
           let maxCallCount = 0;
           const values = Object.values(usageMap);
           for (const val of values) {
              if (Array.isArray(val)) {
                 for (const item of val) {
                    if (item.call_count > maxCallCount) maxCallCount = item.call_count;
                 }
              }
           }
           if (maxCallCount >= 90) {
              throw new Error(`Graph API Page Limit Warning: Account usage reached ${maxCallCount}% (Code: PAGE_LIMIT_90)`);
           }
        } catch(e) {
           if (e instanceof Error && e.message.includes("PAGE_LIMIT_90")) throw e;
        }
      }

      if (!response.ok) {
        interface GraphErrorBody {
          error?: { message?: string; code?: number | string };
          error_message?: string;
          code?: number | string;
        }
        const errorBody = await response.json().catch(() => ({} as GraphErrorBody)) as GraphErrorBody;
        const errorMsg = errorBody.error?.message || errorBody.error_message || `HTTP ${response.status} ${response.statusText}`;
        const code = errorBody.error?.code || errorBody.code;
        throw new Error(`Graph API Error: ${errorMsg} (Code: ${code})`);
      }
      
      return response.json() as Promise<T>;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    async exchangeCodeForShortLivedToken(code: string, redirectUri: string): Promise<TokenResult> {
      const form = new URLSearchParams();
      form.append('client_id', env.META_APP_ID);
      form.append('client_secret', env.META_APP_SECRET);
      form.append('grant_type', 'authorization_code');
      form.append('redirect_uri', redirectUri);
      form.append('code', code);

      return fetchApi<TokenResult>(`${apiBaseUrl}/oauth/access_token`, {
        method: 'POST',
        body: form,
      });
    },

    async exchangeForLongLivedToken(shortLivedToken: string): Promise<TokenResult> {
      const params = new URLSearchParams({
        grant_type: "ig_exchange_token",
        client_secret: env.META_APP_SECRET,
        access_token: shortLivedToken,
      });

      return fetchApi<TokenResult>(`${graphBaseUrlNoVersion}/access_token?${params.toString()}`, { method: 'GET' });
    },

    async refreshLongLivedToken(longLivedToken: string): Promise<TokenResult> {
      const params = new URLSearchParams({
        grant_type: "ig_refresh_token",
        access_token: longLivedToken,
      });

      return fetchApi<TokenResult>(`${graphBaseUrlNoVersion}/refresh_access_token?${params.toString()}`, { method: 'GET' });
    },

    async getInstagramBusinessProfile(accessToken: string): Promise<InstagramBusinessProfile> {
      // Direct call to graph.instagram.com/me for the new Instagram API
      const res = await fetchApi<{ id: string; username: string }>(
        `${graphBaseUrlNoVersion}/me?fields=id,username`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (!res.id) {
        throw new Error("No Instagram Professional account found for this token.");
      }

      return {
        igBusinessAccountId: res.id,
        username: res.username,
      };
    },

    async listRecentMediaPage(
      accessToken: string,
      igBusinessAccountId: string,
      options: { limit?: number; after?: string } = {}
    ): Promise<MediaPage> {
      const limit = options.limit ?? 24;
      const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
      const params = new URLSearchParams({
        fields,
        limit: String(limit),
      });
      // Cursor-based pagination: only fetch the next slice instead of re-querying growing limits
      if (options.after) {
        params.set("after", options.after);
      }

      const res = await fetchApi<MediaPage>(
        `${graphBaseUrlNoVersion}/${igBusinessAccountId}/media?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      return {
        data: res.data || [],
        paging: res.paging,
      };
    },

    async getActiveStories(accessToken: string, igBusinessAccountId: string): Promise<MediaItem[]> {
      try {
        const res = await fetchApi<{ data?: MediaItem[] }>(
          `${graphBaseUrl}/${igBusinessAccountId}/stories?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );
        return res.data || [];
      } catch (err) {
        log.warn("Failed to fetch active stories from Meta Graph API", { err, igBusinessAccountId });
        return [];
      }
    },

    async checkUserFollowsBusiness(accessToken: string, userScopedId: string): Promise<UserFollowsResult> {
      try {
        const res = await fetchApi<{
          id?: string;
          is_user_follow_business?: boolean;
          name?: string;
          username?: string;
        }>(
          `${graphBaseUrl}/${userScopedId}?fields=is_user_follow_business,name,username`,
          {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${accessToken}`
            }
          }
        );
        return {
          follows: Boolean(res?.is_user_follow_business),
          name: res?.name,
          username: res?.username
        };
      } catch (err) {
        // Error means UNKNOWN — never false. Meta throws Code 230 ("User
        // consent required") for any stranger who never messaged the business,
        // which is the common case at comment time, not proof of non-follow.
        const rawMessage = err instanceof Error ? err.message : String(err);
        log.warn("Could not determine user follow status from Meta Graph API (treating as unknown, NOT as non-follower)", { err, userScopedId });
        return { follows: false, unknown: true, error: rawMessage };
      }
    },

    async sendMessage({ accessToken, recipient, message, quickReplies, buttons }): Promise<SendPrivateReplyResult> {
      let messageBody: Record<string, unknown>;

      const safeText = String(message || "").slice(0, 640);

      if (buttons && buttons.length > 0) {
        messageBody = {
          attachment: {
            type: "template",
            payload: {
              template_type: "button",
              text: safeText,
              buttons: buttons.slice(0, 3).map(btn => {
                if (btn.type === "web_url") {
                  return {
                    type: "web_url",
                    title: (btn.title || "").slice(0, 20),
                    url: btn.url || ""
                  };
                }
                return {
                  type: "postback",
                  title: (btn.title || "").slice(0, 20),
                  payload: (btn.payload || "").slice(0, 1000)
                };
              })
            }
          }
        };
      } else {
        messageBody = {
          text: safeText
        };
        if (quickReplies && quickReplies.length > 0) {
          messageBody.quick_replies = quickReplies.map(qr => ({
            content_type: qr.content_type || "text",
            title: (qr.title || "").slice(0, 20), // Meta limit: 20 characters
            payload: qr.payload || ""
          }));
        }
      }

      try {
        const res = await fetchApi<{ recipient_id?: string; message_id?: string; id?: string }>(
          `${graphBaseUrl}/me/messages`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              recipient,
              message: messageBody
            })
          }
        );
        return { ok: true, id: res.message_id || res.id };
      } catch (error: unknown) {
        const rawMessage = error instanceof Error ? error.message : String(error);
        let errorMsg = rawMessage;
        let code: number | string | undefined;

        const match = rawMessage.match(/Graph API (?:Error|App Limit Warning|Page Limit Warning): (.*) \(Code: (.*)\)/);
        if (match) {
           errorMsg = match[1];
           const parsedCode = parseInt(match[2], 10);
           code = isNaN(parsedCode) ? match[2] : parsedCode;
        }

        // A comment can only receive ONE private reply. A retry/redelivery that
        // hits "already has a reply" sent nothing new — report it as a terminal
        // failure (code ALREADY_REPLIED) so callers drop the job with a truthful
        // log line instead of a fake "DM sent". Never treat this as success.
        if (errorMsg?.includes('already has a reply')) {
          return { ok: false, error: errorMsg, code: 'ALREADY_REPLIED' };
        }

        // Fast-path: Never burn retries on invalid tokens or rate-limiting headers
        const isAuthOrRateLimitError =
          code === 190 ||
          code === 4 ||
          code === 32 ||
          code === 613 ||
          rawMessage.includes("APP_LIMIT_90") ||
          rawMessage.includes("PAGE_LIMIT_90") ||
          errorMsg?.includes("OAuthException") ||
          errorMsg?.includes("access token");

        if (isAuthOrRateLimitError) {
          return { ok: false, error: errorMsg, code };
        }

        // Defensive fallback 1: If Meta rejects button template attachment, retry with quick-replies (or text-only)
        if (messageBody.attachment) {
          log.warn("Meta rejected button template on recipient — retrying with quick_replies or text-only delivery", { errorMsg, recipient });
          try {
            const fallbackBody: Record<string, unknown> = { text: safeText };
            if (quickReplies && quickReplies.length > 0) {
              fallbackBody.quick_replies = quickReplies.map(qr => ({
                content_type: qr.content_type || "text",
                title: (qr.title || "").slice(0, 20),
                payload: qr.payload || ""
              }));
            }
            const retryRes = await fetchApi<{ recipient_id?: string; message_id?: string; id?: string }>(
              `${graphBaseUrl}/me/messages`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`
                },
                body: JSON.stringify({
                  recipient,
                  message: fallbackBody
                })
              }
            );
            return { ok: true, id: retryRes.message_id || retryRes.id };
          } catch (retryError) {
            const retryRaw = retryError instanceof Error ? retryError.message : String(retryError);
            if (retryRaw.includes('already has a reply')) {
              return { ok: true, id: 'already_replied' };
            }
            log.warn("Quick-replies fallback also rejected — attempting plain text delivery", { err: retryError });
            try {
              const plainTextRes = await fetchApi<{ recipient_id?: string; message_id?: string; id?: string }>(
                `${graphBaseUrl}/me/messages`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${accessToken}`
                  },
                  body: JSON.stringify({
                    recipient,
                    message: { text: safeText }
                  })
                }
              );
              return { ok: true, id: plainTextRes.message_id || plainTextRes.id };
            } catch (finalErr) {
              const finalRaw = finalErr instanceof Error ? finalErr.message : String(finalErr);
              if (finalRaw.includes('already has a reply')) {
                return { ok: true, id: 'already_replied' };
              }
              log.error("All fallback delivery attempts failed", { err: finalErr });
            }
          }
        }

        // Defensive fallback 2: If Meta rejects quick_replies on a specific comment recipient, retry with plain text
        if (messageBody.quick_replies && (errorMsg?.includes('quick_replies') || errorMsg?.includes('quick reply') || errorMsg?.includes('not supported') || errorMsg?.includes('(#100)'))) {
          log.warn("Meta rejected quick_replies on recipient — retrying text-only delivery", { errorMsg, recipient });
          try {
            const fallbackBody: Record<string, unknown> = { text: message };
            const retryRes = await fetchApi<{ recipient_id?: string; message_id?: string; id?: string }>(
              `${graphBaseUrl}/me/messages`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`
                },
                body: JSON.stringify({
                  recipient,
                  message: fallbackBody
                })
              }
            );
            return { ok: true, id: retryRes.message_id || retryRes.id };
          } catch (retryError) {
            const retryRaw = retryError instanceof Error ? retryError.message : String(retryError);
            if (retryRaw.includes('already has a reply')) {
              return { ok: true, id: 'already_replied' };
            }
            log.error("Text-only fallback delivery also failed", { err: retryError });
          }
        }

        return { ok: false, error: errorMsg, code };
      }
    },

    async sendPrivateReply({ accessToken, commentId, message }): Promise<SendPrivateReplyResult> {
      return this.sendMessage({
        accessToken,
        recipient: { comment_id: commentId },
        message
      });
    },

    async replyToCommentPublicly({ accessToken, commentId, message }): Promise<SendPrivateReplyResult> {
      const safeText = String(message || "").slice(0, 1000);
      if (!safeText.trim()) {
        return { ok: false, error: "Empty public reply text" };
      }
      try {
        const res = await fetchApi<{ id?: string }>(
          `${graphBaseUrl}/${commentId}/replies`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({ message: safeText })
          }
        );
        return { ok: true, id: res.id };
      } catch (error: unknown) {
        const rawMessage = error instanceof Error ? error.message : String(error);
        const match = rawMessage.match(/Graph API (?:Error|App Limit Warning|Page Limit Warning): (.*) \(Code: (.*)\)/);
        const errorMsg = match ? match[1] : rawMessage;
        const parsedCode = match ? parseInt(match[2], 10) : NaN;
        const code = match ? (isNaN(parsedCode) ? match[2] : parsedCode) : undefined;
        return { ok: false, error: errorMsg, code };
      }
    },

    async subscribeAppToWebhooks(accessToken: string, igBusinessAccountId: string): Promise<{ success: boolean }> {
      try {
        // 1. Delete prior app subscriptions to cleanly reset fields
        await fetchApi(
          `${graphBaseUrl}/${igBusinessAccountId}/subscribed_apps`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${accessToken}`
            }
          }
        ).catch(() => {});

        // 2. Subscribe to comments, incoming messages, and quick reply postbacks
        const res = await fetchApi<{ success: boolean }>(
          `${graphBaseUrl}/${igBusinessAccountId}/subscribed_apps?subscribed_fields=comments,messages,messaging_postbacks`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`
            }
          }
        );
        return res;
      } catch (err) {
        log.error("Failed to subscribe app to Instagram webhooks via API", { err });
        return { success: false };
      }
    }

  };
}

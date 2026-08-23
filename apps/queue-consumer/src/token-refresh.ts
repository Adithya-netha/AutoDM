// apps/queue-consumer/src/token-refresh.ts
// Daily maintenance job: refresh Instagram long-lived access tokens before
// they expire so creators never have to manually reconnect.
//
// Meta rules:
//   - Long-lived tokens last ~60 days.
//   - refresh_access_token returns a fresh long-lived token, but ONLY for
//     tokens that are still valid AND older than 24 hours.
//   - Expired/revoked tokens cannot be refreshed -> the account must be
//     marked needs_reconnect so the dashboard prompts a reconnect.

import type { SupabaseClient } from "@supabase/supabase-js";
import { type Database, type Tables } from "@AutoDM/db";
import { createLogger, createInstagramClient, type InstagramClient } from "@AutoDM/shared";
import type Redis from "ioredis";

const log = createLogger("TokenRefresh");

type Supabase = SupabaseClient<Database>;
type IgAccountRow = Pick<Tables<"instagram_accounts">, "id" | "token_expires_at">;

/** Refresh when the token expires within this window. */
const REFRESH_AHEAD_MS = 14 * 24 * 60 * 60 * 1000;
/** Meta rejects refresh calls for tokens younger than 24h. */
const MIN_TOKEN_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ACCOUNTS_PER_RUN = 200;
const TOKEN_QUERY_BATCH = 100;

export interface RefreshOutcome {
  checked: number;
  refreshed: number;
  markedReconnect: number;
  failed: number;
}

/**
 * Pure decision helper — decides whether a token should be refreshed now.
 * @param tokenExpiresAt ISO timestamp from instagram_accounts.token_expires_at
 * @param tokenUpdatedAt ISO timestamp of the instagram_tokens row write
 */
export function shouldRefreshToken(params: {
  tokenExpiresAt: string | null | undefined;
  tokenUpdatedAt: string | null | undefined;
  now?: number;
}): boolean {
  const now = params.now ?? Date.now();

  // Respect Meta's 24h minimum age between issuance and refresh
  if (params.tokenUpdatedAt) {
    const updatedAt = new Date(params.tokenUpdatedAt).getTime();
    if (Number.isFinite(updatedAt) && now - updatedAt < MIN_TOKEN_AGE_MS) {
      return false;
    }
  }

  // Unknown expiry — treat as stale and attempt a refresh (harmless if rejected)
  if (!params.tokenExpiresAt) return true;

  const expiresAt = new Date(params.tokenExpiresAt).getTime();
  if (!Number.isFinite(expiresAt)) return true;

  return expiresAt - now <= REFRESH_AHEAD_MS;
}

/**
 * Classifies a token-refresh failure as unrecoverable (account must reconnect)
 * vs transient (retry on the next scheduled run).
 * Exported for tests.
 *
 * Hard errors: Graph code 190 (invalid/expired OAuth token), explicit
 * invalid/revoked-token OAuth messages, or permission errors.
 * Everything else (network timeouts, 5xx, usage limits) is transient.
 */
export function isHardTokenError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const codeMatch = message.match(/\(Code: ([^)]+)\)/);
  const code = codeMatch ? codeMatch[1].trim() : "";
  return (
    code === "190" ||
    /invalid oauth/i.test(message) ||
    /(access[_ ]?token|oauth token).*(invalid|expired|revoked)/i.test(message) ||
    /(invalid|expired|revoked).*(access[_ ]?token|oauth token)/i.test(message) ||
    /permission/i.test(message)
  );
}

async function markNeedsReconnect(supabase: Supabase, redis: Redis, accountId: string): Promise<void> {
  await supabase
    .from("instagram_accounts")
    .update({ connection_status: "needs_reconnect", updated_at: new Date().toISOString() })
    .eq("id", accountId);
  await redis.del(`cache:ig_account:${accountId}`).catch(() => {});
}

export async function refreshExpiringTokens(
  supabase: Supabase,
  redis: Redis,
  env: NodeJS.ProcessEnv,
  igClient?: InstagramClient
): Promise<RefreshOutcome> {
  const client =
    igClient ??
    createInstagramClient({
      META_APP_ID: env.META_APP_ID ?? "",
      META_APP_SECRET: env.META_APP_SECRET ?? "",
      INSTAGRAM_API_VERSION: env.INSTAGRAM_API_VERSION || "v26.0",
      GRAPH_API_TIMEOUT_MS: env.GRAPH_API_TIMEOUT_MS,
    });

  const outcome: RefreshOutcome = { checked: 0, refreshed: 0, markedReconnect: 0, failed: 0 };

  const { data: accounts, error } = await supabase
    .from("instagram_accounts")
    .select("id, token_expires_at")
    .eq("connection_status", "connected")
    .limit(MAX_ACCOUNTS_PER_RUN);

  if (error) {
    throw new Error(`[TokenRefresh] Failed to load connected accounts: ${error.message}`);
  }
  if (!accounts || accounts.length === 0) return outcome;

  for (let i = 0; i < accounts.length; i += TOKEN_QUERY_BATCH) {
    const batch = accounts.slice(i, i + TOKEN_QUERY_BATCH) as IgAccountRow[];
    const ids = batch.map((a) => a.id);

    const { data: tokenRows } = await supabase
      .from("instagram_tokens")
      .select("account_id, access_token, updated_at")
      .in("account_id", ids);

    const tokensByAccount = new Map(
      (tokenRows ?? []).map((t) => [t.account_id, t])
    );

    for (const account of batch) {
      outcome.checked++;
      const tokenRow = tokensByAccount.get(account.id);

      if (!tokenRow?.access_token) {
        // Connected account with no isolated token — data integrity issue;
        // force a reconnect rather than failing later mid-send.
        log.warn("Connected account has no stored token — marking needs_reconnect", { accountId: account.id });
        await markNeedsReconnect(supabase, redis, account.id);
        outcome.markedReconnect++;
        continue;
      }

      if (!shouldRefreshToken({ tokenExpiresAt: account.token_expires_at, tokenUpdatedAt: tokenRow.updated_at })) {
        continue;
      }

      try {
        const refreshed = await client.refreshLongLivedToken(tokenRow.access_token);
        const expiresAtIso = refreshed.expires_in
          ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
          : null;

        const nowIso = new Date().toISOString();
        const { error: tokenErr } = await supabase
          .from("instagram_tokens")
          .update({ access_token: refreshed.access_token, updated_at: nowIso })
          .eq("account_id", account.id);
        if (tokenErr) throw new Error(`token write failed: ${tokenErr.message}`);

        const { error: accountErr } = await supabase
          .from("instagram_accounts")
          .update({ token_expires_at: expiresAtIso, updated_at: nowIso })
          .eq("id", account.id);
        if (accountErr) throw new Error(`account update failed: ${accountErr.message}`);

        await redis.del(`cache:ig_account:${account.id}`).catch(() => {});
        outcome.refreshed++;
      } catch (err) {
        if (isHardTokenError(err)) {
          log.warn("Unrecoverable token error — marking needs_reconnect", {
            accountId: account.id,
            err,
          });
          await markNeedsReconnect(supabase, redis, account.id);
          outcome.markedReconnect++;
        } else {
          // Transient (network, 5xx, usage limit) — retry on tomorrow's run
          log.error("Transient refresh failure — will retry next run", {
            accountId: account.id,
            err,
          });
          outcome.failed++;
        }
      }
    }
  }

  return outcome;
}

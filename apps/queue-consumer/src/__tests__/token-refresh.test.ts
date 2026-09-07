import { describe, it, expect, vi } from "vitest";
import { shouldRefreshToken, isHardTokenError } from "../token-refresh";

const NOW = new Date("2026-08-23T12:00:00Z").getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function iso(msFromNow: number): string {
  return new Date(NOW + msFromNow).toISOString();
}

describe("shouldRefreshToken", () => {
  it("refreshes when expiring within the 14-day window", () => {
    expect(
      shouldRefreshToken({
        tokenExpiresAt: iso(7 * DAY_MS),
        tokenUpdatedAt: iso(-30 * DAY_MS),
        now: NOW,
      })
    ).toBe(true);
  });

  it("skips tokens with plenty of lifetime left", () => {
    expect(
      shouldRefreshToken({
        tokenExpiresAt: iso(45 * DAY_MS),
        tokenUpdatedAt: iso(-15 * DAY_MS),
        now: NOW,
      })
    ).toBe(false);
  });

  it("never refreshes a token younger than 24h (Meta minimum age)", () => {
    expect(
      shouldRefreshToken({
        tokenExpiresAt: iso(59 * DAY_MS),
        tokenUpdatedAt: iso(-2 * 60 * 60 * 1000), // 2h ago
        now: NOW,
      })
    ).toBe(false);
  });

  it("refreshes already-expired-but-recently-written tokens only after 24h", () => {
    const expired = {
      tokenExpiresAt: iso(-1 * DAY_MS),
      tokenUpdatedAt: iso(-6 * 60 * 60 * 1000), // written 6h ago
      now: NOW,
    };
    // Still inside the 24h cooldown even though expired — nothing else to do
    expect(shouldRefreshToken(expired)).toBe(false);
    // After the cooldown, attempt the refresh (Meta will reject if truly dead)
    expect(shouldRefreshToken({ ...expired, tokenUpdatedAt: iso(-2 * DAY_MS) })).toBe(true);
  });

  it("treats unknown expiry as stale and attempts a refresh", () => {
    expect(shouldRefreshToken({ tokenExpiresAt: null, tokenUpdatedAt: null, now: NOW })).toBe(true);
    expect(shouldRefreshToken({ tokenExpiresAt: undefined, tokenUpdatedAt: undefined, now: NOW })).toBe(true);
  });

  it("treats malformed expiry timestamps as stale", () => {
    expect(
      shouldRefreshToken({
        tokenExpiresAt: "not-a-date",
        tokenUpdatedAt: iso(-10 * DAY_MS),
        now: NOW,
      })
    ).toBe(true);
  });
});

describe("isHardTokenError", () => {
  it("classifies Graph code 190 as unrecoverable", () => {
    expect(isHardTokenError(new Error("Graph API Error: bad token (Code: 190)"))).toBe(true);
  });

  it("classifies invalid-oauth messages as unrecoverable regardless of code", () => {
    expect(isHardTokenError(new Error("Invalid OAuth access token"))).toBe(true);
    expect(isHardTokenError(new Error("The access token has expired"))).toBe(true);
    expect(isHardTokenError(new Error("(Code: 10) Permission denied"))).toBe(true);
  });

  it("treats network/usage failures as transient", () => {
    expect(isHardTokenError(new Error("fetch failed"))).toBe(false);
    expect(isHardTokenError(new Error("Graph API Error: timeout reached (Code: 4)"))).toBe(false);
    expect(isHardTokenError(new Error("(#4) Application request limit reached"))).toBe(false);
  });

  it("does not treat every message mentioning 'token' as hard", () => {
    // A transient error that merely contains the word "token" must NOT
    // disconnect the account.
    expect(isHardTokenError(new Error("socket hang up while fetching token endpoint"))).toBe(false);
  });
});

describe("refreshExpiringTokens - Maintenance Cron Engine", () => {
  it("refreshes expiring tokens, updates DB, and evicts Redis cache", async () => {
    const { refreshExpiringTokens } = await import("../token-refresh");
    const accountId = "acc_expiring_1";

    const mockSupabase: any = {
      from: vi.fn((table: string) => {
        if (table === "instagram_accounts") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: accountId, token_expires_at: iso(7 * DAY_MS) }],
                  error: null,
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        if (table === "instagram_tokens") {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ account_id: accountId, access_token: "old_tok", updated_at: iso(-30 * DAY_MS) }],
                error: null,
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        return {};
      }),
    };

    const mockRedis: any = {
      del: vi.fn().mockResolvedValue(1),
    };

    const mockIgClient: any = {
      refreshLongLivedToken: vi.fn().mockResolvedValue({
        access_token: "refreshed_tok_xyz",
        expires_in: 5184000, // 60 days
      }),
    };

    const outcome = await refreshExpiringTokens(mockSupabase, mockRedis, {}, mockIgClient);

    expect(outcome.checked).toBe(1);
    expect(outcome.refreshed).toBe(1);
    expect(outcome.markedReconnect).toBe(0);
    expect(outcome.failed).toBe(0);

    expect(mockIgClient.refreshLongLivedToken).toHaveBeenCalledWith("old_tok");
    expect(mockRedis.del).toHaveBeenCalledWith(`cache:ig_account:${accountId}`);
  });

  it("marks account as needs_reconnect when access token is missing in DB", async () => {
    const { refreshExpiringTokens } = await import("../token-refresh");
    const accountId = "acc_orphan_1";

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });

    const mockSupabase: any = {
      from: vi.fn((table: string) => {
        if (table === "instagram_accounts") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: accountId, token_expires_at: iso(7 * DAY_MS) }],
                  error: null,
                }),
              }),
            }),
            update: updateMock,
          };
        }
        if (table === "instagram_tokens") {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({ data: [], error: null }), // Missing token row
            }),
          };
        }
        return {};
      }),
    };

    const mockRedis: any = { del: vi.fn().mockResolvedValue(1) };
    const mockIgClient: any = { refreshLongLivedToken: vi.fn() };

    const outcome = await refreshExpiringTokens(mockSupabase, mockRedis, {}, mockIgClient);

    expect(outcome.checked).toBe(1);
    expect(outcome.markedReconnect).toBe(1);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ connection_status: "needs_reconnect" })
    );
    expect(mockRedis.del).toHaveBeenCalledWith(`cache:ig_account:${accountId}`);
  });

  it("marks account as needs_reconnect on hard Meta code 190 error", async () => {
    const { refreshExpiringTokens } = await import("../token-refresh");
    const accountId = "acc_hard_err_1";

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });

    const mockSupabase: any = {
      from: vi.fn((table: string) => {
        if (table === "instagram_accounts") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: accountId, token_expires_at: iso(7 * DAY_MS) }],
                  error: null,
                }),
              }),
            }),
            update: updateMock,
          };
        }
        if (table === "instagram_tokens") {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ account_id: accountId, access_token: "invalid_tok", updated_at: iso(-30 * DAY_MS) }],
                error: null,
              }),
            }),
          };
        }
        return {};
      }),
    };

    const mockRedis: any = { del: vi.fn().mockResolvedValue(1) };
    const mockIgClient: any = {
      refreshLongLivedToken: vi.fn().mockRejectedValue(new Error("Graph API Error: (Code: 190) Invalid OAuth access token")),
    };

    const outcome = await refreshExpiringTokens(mockSupabase, mockRedis, {}, mockIgClient);

    expect(outcome.refreshed).toBe(0);
    expect(outcome.markedReconnect).toBe(1);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ connection_status: "needs_reconnect" })
    );
  });

  it("handles transient network error without marking needs_reconnect", async () => {
    const { refreshExpiringTokens } = await import("../token-refresh");
    const accountId = "acc_transient_1";

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });

    const mockSupabase: any = {
      from: vi.fn((table: string) => {
        if (table === "instagram_accounts") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: accountId, token_expires_at: iso(7 * DAY_MS) }],
                  error: null,
                }),
              }),
            }),
            update: updateMock,
          };
        }
        if (table === "instagram_tokens") {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ account_id: accountId, access_token: "valid_tok", updated_at: iso(-30 * DAY_MS) }],
                error: null,
              }),
            }),
          };
        }
        return {};
      }),
    };

    const mockRedis: any = { del: vi.fn().mockResolvedValue(1) };
    const mockIgClient: any = {
      refreshLongLivedToken: vi.fn().mockRejectedValue(new Error("fetch failed: socket hang up")),
    };

    const outcome = await refreshExpiringTokens(mockSupabase, mockRedis, {}, mockIgClient);

    expect(outcome.refreshed).toBe(0);
    expect(outcome.markedReconnect).toBe(0);
    expect(outcome.failed).toBe(1);
    expect(updateMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ connection_status: "needs_reconnect" })
    );
  });
});


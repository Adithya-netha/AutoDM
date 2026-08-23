import { describe, it, expect } from "vitest";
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

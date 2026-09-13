import { describe, it, expect, vi, beforeEach } from "vitest";
import { fulfillProSubscription } from "../fulfillment";

describe("fulfillProSubscription - Core Database Fulfillment & Additive Renewal Engine", () => {
  let mockSupabase: any;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn(),
    };
  });

  it("fulfills a new monthly subscription (30 days) and records transaction", async () => {
    const userId = "usr_new_123";
    const paymentId = "pay_test_001";
    const orderId = "cf_mo_test_001";

    // 1. Webhook events idempotency: not found
    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqEvent2 = vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock });
    const eqEvent1 = vi.fn().mockReturnValue({ eq: eqEvent2 });
    const selectEventMock = vi.fn().mockReturnValue({ eq: eqEvent1 });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    // 2. Subscriptions: no existing subscription
    const maybeSingleSubMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqSub = vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock });
    const selectSubMock = vi.fn().mockReturnValue({ eq: eqSub });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: null });

    // 3. Transactions: insert receipt
    const insertTxMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") {
        return { select: selectEventMock, insert: insertEventMock };
      }
      if (table === "subscriptions") {
        return { select: selectSubMock, upsert: upsertSubMock };
      }
      if (table === "payment_transactions") {
        return { insert: insertTxMock };
      }
      return {};
    });

    const now = Date.now();
    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId,
      orderId,
      paymentId,
      provider: "cashfree",
      amount: 799,
      currency: "INR",
      isYearly: false,
      paymentMethod: "upi",
    });

    expect(result.alreadyFulfilled).toBe(false);
    expect(result.durationDays).toBe(30);

    const renewsAtMs = new Date(result.renewsAt).getTime();
    const expectedExpiry = now + 30 * 24 * 60 * 60 * 1000;
    expect(Math.abs(renewsAtMs - expectedExpiry)).toBeLessThan(5000);

    expect(upsertSubMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        plan: "pro",
        status: "active",
        payment_provider: "cashfree",
        provider_order_id: orderId,
        provider_payment_id: paymentId,
        renews_at: result.renewsAt,
      }),
      { onConflict: "user_id" }
    );

    expect(insertTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        provider: "cashfree",
        order_id: orderId,
        payment_id: paymentId,
        amount: 799,
        currency: "INR",
        status: "success",
        payment_method: "upi",
      })
    );
  });

  it("additively extends active subscription when renewing early (preserves remaining days)", async () => {
    const userId = "usr_early_renewal";
    const paymentId = "pay_early_002";
    const orderId = "cf_mo_early_002";

    const now = Date.now();
    // User already has 15 days remaining on their active subscription
    const existingRemainingMs = 15 * 24 * 60 * 60 * 1000;
    const existingRenewsAt = new Date(now + existingRemainingMs).toISOString();

    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    // Existing active subscription returned
    const maybeSingleSubMock = vi.fn().mockResolvedValue({
      data: { status: "active", renews_at: existingRenewsAt },
      error: null,
    });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: null });
    const insertTxMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock, upsert: upsertSubMock };
      if (table === "payment_transactions") return { insert: insertTxMock };
      return {};
    });

    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId,
      orderId,
      paymentId,
      isYearly: false,
    });

    expect(result.alreadyFulfilled).toBe(false);
    expect(result.durationDays).toBe(30);

    // New renews_at MUST be existingRenewsAt + 30 days (i.e. 45 days from now), NOT now + 30 days!
    const renewsAtMs = new Date(result.renewsAt).getTime();
    const expectedAdditiveExpiry = new Date(existingRenewsAt).getTime() + 30 * 24 * 60 * 60 * 1000;
    expect(renewsAtMs).toBe(expectedAdditiveExpiry);
  });

  it("does not add to past expired date when subscription is already expired", async () => {
    const userId = "usr_expired_sub";
    const paymentId = "pay_expired_003";
    const orderId = "cf_mo_expired_003";

    const now = Date.now();
    // Subscription expired 5 days ago
    const expiredRenewsAt = new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString();

    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    const maybeSingleSubMock = vi.fn().mockResolvedValue({
      data: { status: "active", renews_at: expiredRenewsAt },
      error: null,
    });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: null });
    const insertTxMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock, upsert: upsertSubMock };
      if (table === "payment_transactions") return { insert: insertTxMock };
      return {};
    });

    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId,
      orderId,
      paymentId,
      isYearly: false,
    });

    // Since subscription was expired, renewal must start from current time (~now + 30 days), NOT from -5 days!
    const renewsAtMs = new Date(result.renewsAt).getTime();
    const expectedExpiry = now + 30 * 24 * 60 * 60 * 1000;
    expect(Math.abs(renewsAtMs - expectedExpiry)).toBeLessThan(5000);
  });

  it("fulfills yearly subscription for 365 days", async () => {
    const userId = "usr_yearly_1";
    const paymentId = "pay_yearly_001";
    const orderId = "cf_yr_order_001";

    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    const maybeSingleSubMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: null });
    const insertTxMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock, upsert: upsertSubMock };
      if (table === "payment_transactions") return { insert: insertTxMock };
      return {};
    });

    const now = Date.now();
    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId,
      orderId,
      paymentId,
      isYearly: true,
      amount: 7670.4,
    });

    expect(result.durationDays).toBe(365);
    const renewsAtMs = new Date(result.renewsAt).getTime();
    const expectedExpiry = now + 365 * 24 * 60 * 60 * 1000;
    expect(Math.abs(renewsAtMs - expectedExpiry)).toBeLessThan(5000);
  });

  it("clamps payment timestamps to prevent backdating (>24h) or future-dating (>5m)", async () => {
    const userId = "usr_clamp_test";
    const paymentId = "pay_clamp_001";
    const orderId = "cf_mo_clamp_001";

    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    const maybeSingleSubMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: null });
    const insertTxMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock, upsert: upsertSubMock };
      if (table === "payment_transactions") return { insert: insertTxMock };
      return {};
    });

    const now = Date.now();
    // 10 days in the past (malicious or stale payload)
    const staleTime = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();

    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId,
      orderId,
      paymentId,
      paymentTime: staleTime,
    });

    // Should be clamped to max 24h ago + 30 days
    const renewsAtMs = new Date(result.renewsAt).getTime();
    const minAcceptableExpiry = now - 24 * 60 * 60 * 1000 + 30 * 24 * 60 * 60 * 1000;
    expect(renewsAtMs).toBeGreaterThanOrEqual(minAcceptableExpiry - 1000);
  });

  it("skips duplicate fulfillment idempotently when webhook event exists", async () => {
    const existingRenewsAt = new Date(Date.now() + 25 * 86400000).toISOString();

    const maybeSingleEventMock = vi.fn().mockResolvedValue({
      data: { id: "evt_dup", processed_at: new Date().toISOString() },
      error: null,
    });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });

    const maybeSingleSubMock = vi.fn().mockResolvedValue({
      data: { renews_at: existingRenewsAt },
      error: null,
    });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock };
      if (table === "subscriptions") return { select: selectSubMock };
      return {};
    });

    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId: "usr_1",
      orderId: "ord_1",
      paymentId: "pay_dup",
    });

    expect(result.alreadyFulfilled).toBe(true);
    expect(result.renewsAt).toBe(existingRenewsAt);
  });

  it("handles race condition with duplicate key error (23505) on webhook_events gracefully", async () => {
    const existingRenewsAt = new Date(Date.now() + 28 * 86400000).toISOString();

    const maybeSingleEventMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleEventMock }) }),
    });
    // Concurrent worker inserted first -> 23505
    const insertEventMock = vi.fn().mockResolvedValue({
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });

    const maybeSingleSubMock = vi.fn().mockResolvedValue({
      data: { renews_at: existingRenewsAt },
      error: null,
    });
    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSubMock }),
    });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock };
      return {};
    });

    const result = await fulfillProSubscription({
      supabase: mockSupabase,
      userId: "usr_race",
      orderId: "ord_race",
      paymentId: "pay_race",
    });

    expect(result.alreadyFulfilled).toBe(true);
    expect(result.renewsAt).toBe(existingRenewsAt);
  });

  it("throws descriptive error when subscription upsert fails", async () => {
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({ error: null });

    const selectSubMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }),
    });
    const upsertSubMock = vi.fn().mockResolvedValue({ error: { message: "Database connection lost" } });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      if (table === "subscriptions") return { select: selectSubMock, upsert: upsertSubMock };
      return {};
    });

    await expect(
      fulfillProSubscription({
        supabase: mockSupabase,
        userId: "usr_err",
        orderId: "ord_err",
        paymentId: "pay_err",
      })
    ).rejects.toThrow("DB error activating subscription: Database connection lost");
  });

  it("throws descriptive error when webhook_events insert fails with non-23505 error", async () => {
    const selectEventMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }),
    });
    const insertEventMock = vi.fn().mockResolvedValue({
      error: { code: "50000", message: "disk full or dead connection" },
    });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") return { select: selectEventMock, insert: insertEventMock };
      return {};
    });

    await expect(
      fulfillProSubscription({
        supabase: mockSupabase,
        userId: "usr_ledger_err",
        orderId: "ord_ledger_err",
        paymentId: "pay_ledger_err",
      })
    ).rejects.toThrow("Failed to record webhook event ledger: disk full or dead connection");
  });
});


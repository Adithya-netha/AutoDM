// apps/queue-consumer/src/__tests__/process-payment.test.ts

import { describe, it, expect, vi, beforeEach } from "vitest";
import { processPayment } from "../process-payment";
import type { Job } from "bullmq";
import type { PaymentQueueMessage } from "@AutoDM/shared";

describe("processPayment - Subscription Fulfillment & Idempotency", () => {
  let mockSupabase: any;
  let mockRedis: any;

  beforeEach(() => {
    mockRedis = {
      del: vi.fn().mockResolvedValue(1),
    };

    mockSupabase = {
      from: vi.fn(),
    };
  });

  it("should successfully fulfill a new monthly payment and activate Pro plan (30 days)", async () => {
    const job = {
      id: "job_1",
      data: {
        provider: "cashfree" as const,
        eventType: "PAYMENT_SUCCESS_WEBHOOK",
        orderId: "cf_ord_123",
        paymentId: "pay_999",
        amount: 799,
        currency: "INR",
        status: "SUCCESS" as const,
        userId: "user_uuid_1",
        paymentMethod: "upi",
        paymentTime: "2026-09-01T12:00:00.000Z",
        enqueuedAt: "2026-09-01T12:00:01.000Z",
      } as PaymentQueueMessage,
    } as Job<PaymentQueueMessage>;

    // 1. Idempotency check: not processed yet (source + external_id scoped)
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const secondEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ eq: secondEqMock, maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });

    // 2. Insert into webhook_events
    const eventInsertMock = vi.fn().mockResolvedValue({ error: null });

    // 3. Upsert subscriptions
    const subUpsertMock = vi.fn().mockResolvedValue({ error: null });

    // 4. Insert payment_transactions
    const txInsertMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") {
        return {
          select: selectMock,
          insert: eventInsertMock,
        };
      }
      if (table === "subscriptions") {
        return {
          select: selectMock,
          upsert: subUpsertMock,
        };
      }
      if (table === "payment_transactions") {
        return {
          insert: txInsertMock,
        };
      }
      return {};
    });

    const result = await processPayment(job, mockSupabase, mockRedis);

    expect(result.status).toBe("fulfilled");
    expect(result.durationDays).toBe(30);
    expect(subUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user_uuid_1",
        plan: "pro",
        status: "active",
        payment_provider: "cashfree",
        provider_order_id: "cf_ord_123",
        provider_payment_id: "pay_999",
      }),
      { onConflict: "user_id" }
    );
    expect(txInsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user_uuid_1",
        provider: "cashfree",
        order_id: "cf_ord_123",
        payment_id: "pay_999",
        amount: 799,
        currency: "INR",
        status: "success",
      })
    );
    expect(mockRedis.del).toHaveBeenCalledWith("cache:subscription:user_uuid_1");
    expect(mockRedis.del).toHaveBeenCalledTimes(1);
  });

  it("should successfully fulfill a yearly payment and extend subscription by 365 days (20% OFF)", async () => {
    const recentTime = new Date().toISOString();
    const job = {
      id: "job_yearly",
      data: {
        provider: "cashfree" as const,
        eventType: "PAYMENT_SUCCESS_WEBHOOK",
        orderId: "cf_yr_ord_456",
        paymentId: "pay_yearly_888",
        amount: 7670, // 20% discounted annual price in INR
        currency: "INR",
        status: "SUCCESS" as const,
        userId: "user_uuid_yearly",
        paymentMethod: "upi",
        paymentTime: recentTime,
        enqueuedAt: recentTime,
      } as PaymentQueueMessage,
    } as Job<PaymentQueueMessage>;

    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const secondEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ eq: secondEqMock, maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const eventInsertMock = vi.fn().mockResolvedValue({ error: null });
    const subUpsertMock = vi.fn().mockResolvedValue({ error: null });
    const txInsertMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") {
        return { select: selectMock, insert: eventInsertMock };
      }
      if (table === "subscriptions") {
        return { select: selectMock, upsert: subUpsertMock };
      }
      if (table === "payment_transactions") {
        return { insert: txInsertMock };
      }
      return {};
    });

    const result = await processPayment(job, mockSupabase, mockRedis);

    expect(result.status).toBe("fulfilled");
    expect(result.durationDays).toBe(365);
    // paymentTime is clamped to [now-24h, now+5m]; renewsAt must be ~365d out.
    const expected = new Date(new Date(recentTime).getTime() + 365 * 24 * 60 * 60 * 1000).getTime();
    const renewsAt = (result as { renewsAt?: string }).renewsAt;
    if (!renewsAt) throw new Error("expected renewsAt on fulfilled payment");
    expect(Math.abs(new Date(renewsAt).getTime() - expected)).toBeLessThan(60 * 1000);
  });

  it("should skip duplicate webhook deliveries (idempotency via select)", async () => {
    const job = {
      id: "job_2",
      data: {
        provider: "cashfree" as const,
        eventType: "PAYMENT_SUCCESS_WEBHOOK",
        orderId: "cf_ord_123",
        paymentId: "pay_already_processed",
        amount: 799,
        currency: "INR",
        status: "SUCCESS" as const,
        userId: "user_uuid_1",
        enqueuedAt: "2026-09-01T12:00:01.000Z",
      } as PaymentQueueMessage,
    } as Job<PaymentQueueMessage>;

    // Idempotency check: already exists
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: { id: "event_1", processed_at: "2026-09-01T11:00:00Z" },
      error: null,
    });
    const secondEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ eq: secondEqMock, maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events" || table === "subscriptions") {
        return { select: selectMock };
      }
      return {};
    });

    const result = await processPayment(job, mockSupabase, mockRedis);

    expect(result.status).toBe("already_processed");
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it("should handle race conditions gracefully if insert hits duplicate key error (23505)", async () => {
    const job = {
      id: "job_race",
      data: {
        provider: "cashfree" as const,
        eventType: "PAYMENT_SUCCESS_WEBHOOK",
        orderId: "cf_ord_race",
        paymentId: "pay_race_123",
        amount: 799,
        currency: "INR",
        status: "SUCCESS" as const,
        userId: "user_uuid_1",
        enqueuedAt: "2026-09-01T12:00:01.000Z",
      } as PaymentQueueMessage,
    } as Job<PaymentQueueMessage>;

    // Select doesn't find it yet (simulating simultaneous execution)
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const secondEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ eq: secondEqMock, maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });

    // Insert fails with unique violation code 23505
    const eventInsertMock = vi.fn().mockResolvedValue({
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events" || table === "subscriptions") {
        return {
          select: selectMock,
          insert: eventInsertMock,
        };
      }
      return {};
    });

    const result = await processPayment(job, mockSupabase, mockRedis);

    expect(result.status).toBe("already_processed");
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it("should throw an error if required job fields are missing", async () => {
    const invalidJob = {
      id: "job_3",
      data: {
        provider: "cashfree" as const,
      } as any,
    } as Job<PaymentQueueMessage>;

    await expect(processPayment(invalidJob, mockSupabase, mockRedis)).rejects.toThrow(
      "Missing required payment job fields"
    );
  });

  it("should successfully fulfill payment with custom promotional or discounted amounts", async () => {
    const promoJob = {
      id: "job_promo",
      data: {
        provider: "cashfree" as const,
        eventType: "PAYMENT_SUCCESS_WEBHOOK",
        orderId: "cf_mo_ord_promo",
        paymentId: "pay_promo_1",
        amount: 299, // Custom promo price
        currency: "INR",
        status: "SUCCESS" as const,
        userId: "user_uuid_1",
        paymentMethod: "upi",
        paymentTime: "2026-09-01T12:00:00.000Z",
        enqueuedAt: "2026-09-01T12:00:01.000Z",
      } as PaymentQueueMessage,
    } as Job<PaymentQueueMessage>;

    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const secondEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ eq: secondEqMock, maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });

    const eventInsertMock = vi.fn().mockResolvedValue({ error: null });
    const subUpsertMock = vi.fn().mockResolvedValue({ error: null });
    const txInsertMock = vi.fn().mockResolvedValue({ error: null });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "webhook_events") {
        return { select: selectMock, insert: eventInsertMock };
      }
      if (table === "subscriptions") {
        return { select: selectMock, upsert: subUpsertMock };
      }
      if (table === "payment_transactions") {
        return { insert: txInsertMock };
      }
      return {};
    });

    const result = await processPayment(promoJob, mockSupabase, mockRedis);
    expect(result.status).toBe("fulfilled");
    expect(result.durationDays).toBe(30);
  });

  it("should reject underpaid webhook claims without activating (H2)", async () => {
    process.env.CASHFREE_APP_ID = "test_app_id";
    process.env.CASHFREE_SECRET_KEY = "test_secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        order_amount: 799,
        order_status: "PAID",
        customer_details: { customer_id: "user_uuid_1" },
      }),
    }));

    try {
      const job = {
        id: "job_underpaid",
        data: {
          provider: "cashfree" as const,
          eventType: "PAYMENT_SUCCESS_WEBHOOK",
          orderId: "cf_pro_mo_ab12cd34_123",
          paymentId: "pay_under_1",
          amount: 1, // spoofed shortfall vs the 799 order
          currency: "INR",
          status: "SUCCESS" as const,
          userId: "user_uuid_1",
          paymentMethod: "upi",
          paymentTime: "2026-09-01T12:00:00.000Z",
          enqueuedAt: "2026-09-01T12:00:01.000Z",
        } as PaymentQueueMessage,
      } as Job<PaymentQueueMessage>;

      const txInsertMock = vi.fn().mockResolvedValue({ error: null });
      const subUpsertMock = vi.fn();
      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "payment_transactions") {
          return { insert: txInsertMock };
        }
        if (table === "subscriptions") {
          return { upsert: subUpsertMock };
        }
        return {};
      });

      const result = await processPayment(job, mockSupabase, mockRedis);

      expect(result.status).toBe("rejected_unverified");
      expect(subUpsertMock).not.toHaveBeenCalled();
      expect(txInsertMock).toHaveBeenCalledWith(expect.objectContaining({ status: "failed" }));
    } finally {
      delete process.env.CASHFREE_APP_ID;
      delete process.env.CASHFREE_SECRET_KEY;
      vi.unstubAllGlobals();
    }
  });
});

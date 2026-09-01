// packages/shared/src/payments/types.ts
// Universal payment contracts and domain types for AutoDM multi-provider billing.

export type PaymentProvider = "cashfree" | "dodo";

export type PaymentCurrency = "INR" | "USD";

export interface CreatePaymentOrderInput {
  userId: string;
  userEmail: string;
  userPhone?: string;
  userName?: string;
  planId: "pro";
  provider?: PaymentProvider;
  currency?: PaymentCurrency;
  amount?: number;
}

export interface CreatePaymentOrderResult {
  provider: PaymentProvider;
  orderId: string;
  paymentSessionId?: string;
  checkoutUrl?: string;
  amount: number;
  currency: PaymentCurrency;
}

/**
 * Message contract for BullMQ PAYMENT_QUEUE.
 * Produced by webhook workers (Cashfree / Dodo), consumed by queue-consumer.
 */
export interface PaymentQueueMessage {
  provider: PaymentProvider;
  eventType: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  currency: string;
  status: "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED";
  userId: string;
  paymentMethod?: string;
  paymentTime?: string;
  rawPayload?: Record<string, unknown>;
  enqueuedAt: string;
}

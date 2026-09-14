// apps/web/src/lib/payments/cashfree-client.ts
// Direct, zero-dependency Cashfree PG API client for Next.js 15.

import { createLogger } from "@AutoDM/shared";

const log = createLogger("Payments.Cashfree");

function getCashfreeConfig() {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  const isProduction = process.env.CASHFREE_ENV?.toUpperCase() === "PRODUCTION";
  const baseUrl = isProduction
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";
  const apiVersion = process.env.CASHFREE_API_VERSION || "2023-08-01";

  return { appId, secretKey, isProduction, baseUrl, apiVersion };
}

export interface CreateCashfreeOrderParams {
  orderId: string;
  orderAmount: number;
  orderCurrency?: string;
  customerId: string;
  customerEmail: string;
  customerPhone?: string;
  customerName?: string;
  returnUrl: string;
  notifyUrl?: string;
  orderNote?: string;
  orderExpiryMinutes?: number;
}

export interface CashfreeOrderResponse {
  orderId: string;
  paymentSessionId: string;
  orderStatus: string;
  orderAmount: number;
  orderCurrency: string;
}

export interface CashfreeOrderEntity {
  order_id: string;
  cf_order_id: string | number;
  order_status: "PAID" | "ACTIVE" | "EXPIRED" | string;
  order_amount: number;
  order_currency: string;
  customer_details?: {
    customer_id?: string;
    customer_name?: string | null;
    customer_email?: string | null;
    customer_phone?: string | null;
  };
  order_meta?: {
    return_url?: string;
    notify_url?: string;
  };
  created_at?: string;
}

export interface CashfreePaymentEntity {
  cf_payment_id: string | number;
  order_id: string;
  payment_amount: number;
  payment_currency: string;
  payment_status: "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED" | "CANCELLED" | "VOID" | string;
  payment_time?: string;
  payment_group?: string;
  payment_method?: Record<string, unknown>;
  error_details?: {
    error_code?: string;
    error_reason?: string;
    error_source?: string;
    error_description?: string;
  };
}

/**
 * Creates a standard Payment Gateway order on Cashfree and returns the payment_session_id.
 */
export async function createCashfreeOrder(params: CreateCashfreeOrderParams): Promise<CashfreeOrderResponse> {
  const { appId, secretKey, baseUrl, apiVersion, isProduction } = getCashfreeConfig();

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server. Please set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in environment.");
  }

  let phone = (params.customerPhone || "").replace(/\D/g, "");
  if (phone.length < 10) phone = "9999999999";
  if (phone.length > 10) phone = phone.slice(-10);

  const expiryMinutes = params.orderExpiryMinutes ?? 40;
  const orderExpiryTime = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();

  const orderPayload = {
    order_id: params.orderId,
    order_amount: params.orderAmount,
    order_currency: params.orderCurrency || "INR",
    customer_details: {
      customer_id: params.customerId,
      customer_email: params.customerEmail,
      customer_phone: phone,
      customer_name: params.customerName || "Drop Autopilot Creator",
    },
    order_meta: {
      return_url: params.returnUrl,
      ...(params.notifyUrl ? { notify_url: params.notifyUrl } : {}),
    },
    order_expiry_time: orderExpiryTime,
    order_note: params.orderNote || "Drop Autopilot Pro Creator Plan",
  };

  log.info("Creating Cashfree Order", {
    orderId: params.orderId,
    amount: params.orderAmount,
    currency: params.orderCurrency || "INR",
    customerId: params.customerId,
    expiryTime: orderExpiryTime,
    environment: isProduction ? "PRODUCTION" : "SANDBOX",
  });

  const response = await fetch(`${baseUrl}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": apiVersion,
    },
    body: JSON.stringify(orderPayload),
  });

  const data = await response.json();

  if (!response.ok || !data.payment_session_id) {
    log.error("Cashfree order creation API error", {
      status: response.status,
      code: data.code || data.error_code,
      message: data.message,
    });
    throw new Error(data.message || data.error || `Cashfree error (${response.status})`);
  }

  return {
    orderId: data.order_id,
    paymentSessionId: data.payment_session_id,
    orderStatus: data.order_status,
    orderAmount: Number(data.order_amount) || params.orderAmount,
    orderCurrency: data.order_currency || params.orderCurrency || "INR",
  };
}

/**
 * Fetches order entity directly from Cashfree PG API (GET /pg/orders/{order_id}).
 * Authoritative check for order_status === 'PAID'.
 */
export async function fetchCashfreeOrder(orderId: string): Promise<CashfreeOrderEntity> {
  const { appId, secretKey, baseUrl, apiVersion } = getCashfreeConfig();

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server.");
  }

  const response = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
    headers: {
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": apiVersion,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    log.error("Cashfree fetch order error", {
      status: response.status,
      orderId,
      code: data.code || data.error_code,
      message: data.message,
    });
    throw new Error(data.message || `Failed to fetch order ${orderId}`);
  }

  return data as CashfreeOrderEntity;
}

/**
 * Fetches payment attempts for an order from Cashfree PG API (GET /pg/orders/{order_id}/payments).
 */
export async function fetchCashfreeOrderPayments(orderId: string): Promise<CashfreePaymentEntity[]> {
  const { appId, secretKey, baseUrl, apiVersion } = getCashfreeConfig();

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server.");
  }

  const response = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, {
    method: "GET",
    headers: {
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": apiVersion,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    log.error("Cashfree fetch order payments error", {
      status: response.status,
      orderId,
      code: data.code || data.error_code,
      message: data.message,
    });
    throw new Error(data.message || `Failed to fetch payments for order ${orderId}`);
  }

  return Array.isArray(data) ? (data as CashfreePaymentEntity[]) : [];
}

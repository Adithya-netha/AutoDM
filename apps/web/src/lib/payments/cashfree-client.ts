// apps/web/src/lib/payments/cashfree-client.ts
// Direct, zero-dependency Cashfree PG and Payment Links API client for Next.js 15.

import { createLogger } from "@AutoDM/shared";

const log = createLogger("Payments.Cashfree");

const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID;
const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY;
const isProduction = process.env.CASHFREE_ENV?.toUpperCase() === "PRODUCTION";
const CASHFREE_BASE_URL = isProduction
  ? "https://api.cashfree.com/pg"
  : "https://sandbox.cashfree.com/pg";
const CASHFREE_API_VERSION = process.env.CASHFREE_API_VERSION || "2023-08-01";

export interface CreateCashfreeLinkParams {
  linkId: string;
  linkAmount: number;
  linkCurrency?: string;
  customerId: string;
  customerEmail: string;
  customerPhone?: string;
  customerName?: string;
  returnUrl: string;
  notifyUrl?: string;
  purpose?: string;
}

/**
 * Creates a secure, hosted payment link with Cashfree and returns the direct checkout link_url.
 * Zero external JavaScript SDKs required on client side!
 */
export async function createCashfreePaymentLink(params: CreateCashfreeLinkParams) {
  const appId = CASHFREE_APP_ID || process.env.CASHFREE_APP_ID;
  const secretKey = CASHFREE_SECRET_KEY || process.env.CASHFREE_SECRET_KEY;

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server. Please set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in .env.");
  }

  // Format customer phone (Cashfree requires a 10-digit phone number)
  let phone = (params.customerPhone || "").replace(/\D/g, "");
  if (phone.length < 10) {
    phone = "9999999999";
  }
  if (phone.length > 10) {
    phone = phone.slice(-10);
  }

  const linkPayload = {
    link_id: params.linkId,
    link_amount: params.linkAmount,
    link_currency: params.linkCurrency || "INR",
    link_purpose: params.purpose || "Drop Autopilot Pro Plan",
    customer_details: {
      customer_id: params.customerId,
      customer_email: params.customerEmail,
      customer_phone: phone,
      customer_name: params.customerName || "Drop Autopilot Creator",
    },
    link_meta: {
      return_url: params.returnUrl,
      ...(params.notifyUrl ? { notify_url: params.notifyUrl } : {}),
      upi_intent: false,
    },
    link_auto_reminders: false,
  };

  log.info("Creating Cashfree Payment Link", {
    url: `${CASHFREE_BASE_URL}/links`,
    linkId: params.linkId,
    amount: params.linkAmount,
    currency: params.linkCurrency || "INR",
    customerId: params.customerId,
    environment: isProduction ? "PRODUCTION" : "SANDBOX",
  });

  const response = await fetch(`${CASHFREE_BASE_URL}/links`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": CASHFREE_API_VERSION,
    },
    body: JSON.stringify(linkPayload),
  });

  const data = await response.json();

  if (!response.ok || !data.link_url) {
    log.error("Cashfree create payment link error", { status: response.status, data });
    throw new Error(data.message || data.error || `Cashfree error (${response.status}): ${JSON.stringify(data)}`);
  }

  return {
    linkId: data.link_id || data.cf_link_id || params.linkId,
    linkUrl: data.link_url,
    linkStatus: data.link_status,
  };
}

/**
 * Creates a payment order on Cashfree and returns the payment_session_id.
 */
export async function createCashfreeOrder(params: {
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
}) {
  const appId = CASHFREE_APP_ID || process.env.CASHFREE_APP_ID;
  const secretKey = CASHFREE_SECRET_KEY || process.env.CASHFREE_SECRET_KEY;

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server.");
  }

  let phone = (params.customerPhone || "").replace(/\D/g, "");
  if (phone.length < 10) phone = "9999999999";
  if (phone.length > 10) phone = phone.slice(-10);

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
    order_note: params.orderNote || "Drop Autopilot Pro Creator Plan",
  };

  const response = await fetch(`${CASHFREE_BASE_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": CASHFREE_API_VERSION,
    },
    body: JSON.stringify(orderPayload),
  });

  const data = await response.json();

  if (!response.ok || !data.payment_session_id) {
    log.error("Cashfree order creation API error", { status: response.status, data });
    throw new Error(data.message || data.error || `Cashfree error (${response.status})`);
  }

  return {
    orderId: data.order_id,
    paymentSessionId: data.payment_session_id,
    orderStatus: data.order_status,
  };
}

/**
 * Fetches order payment status directly from Cashfree PG API for validation.
 */
export async function fetchCashfreeOrder(orderId: string) {
  const appId = CASHFREE_APP_ID || process.env.CASHFREE_APP_ID;
  const secretKey = CASHFREE_SECRET_KEY || process.env.CASHFREE_SECRET_KEY;

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server.");
  }

  const response = await fetch(`${CASHFREE_BASE_URL}/orders/${encodeURIComponent(orderId)}/payments`, {
    method: "GET",
    headers: {
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": CASHFREE_API_VERSION,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    log.error("Cashfree fetch order payments error", { status: response.status, data });
    throw new Error(data.message || "Failed to fetch payments for order");
  }

  return data;
}

/**
 * Fetches payment link details from Cashfree to verify fulfillment on return.
 */
export async function fetchCashfreePaymentLink(linkId: string) {
  const appId = CASHFREE_APP_ID || process.env.CASHFREE_APP_ID;
  const secretKey = CASHFREE_SECRET_KEY || process.env.CASHFREE_SECRET_KEY;

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials missing on server.");
  }

  const response = await fetch(`${CASHFREE_BASE_URL}/links/${encodeURIComponent(linkId)}`, {
    method: "GET",
    headers: {
      "x-client-id": appId,
      "x-client-secret": secretKey,
      "x-api-version": CASHFREE_API_VERSION,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    log.error("Cashfree fetch payment link error", { status: response.status, data });
    throw new Error(data.message || "Failed to fetch payment link");
  }

  return data;
}


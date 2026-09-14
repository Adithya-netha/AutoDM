// apps/web/src/app/api/payments/create-order/route.ts
// Secure server route for creating payment orders.
// Calculates pricing and gateway selection strictly on the backend.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger, type BillingInterval } from "@AutoDM/shared";
import { cookies, headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createCashfreeOrder } from "../../../../lib/payments/cashfree-client";
import { resolveRegionalPricing } from "../../../../lib/payments/geo";
import { getSafeCanonicalOrigin } from "@/lib/safe-url";

const log = createLogger("Payments.API.CreateOrder");

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const reqHeaders = await headers();
    const supabase = createNextServerClient(cookieStore);

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in to upgrade." }, { status: 401 });
    }

    // 2. Parse client input (billingCycle) — NEVER trust client-provided prices
    let body: { billingCycle?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Empty body is acceptable
    }

    const billingCycle: BillingInterval = body.billingCycle === "yearly" ? "yearly" : "monthly";

    // 3. Resolve regional pricing and provider strictly on the server from process.env and geo headers
    const regionalPlan = resolveRegionalPricing(reqHeaders, cookieStore, billingCycle);

    if (!regionalPlan.amount || regionalPlan.amount <= 0) {
      log.error("Plan pricing is not configured in environment", {
        country: regionalPlan.isIndia ? "IN" : "GLOBAL",
        currency: regionalPlan.currency,
      });
      return NextResponse.json(
        { error: "Plan pricing is not configured. Please set PRO_PRICE_INR / PRO_PRICE_USD in environment configuration." },
        { status: 500 }
      );
    }

    const appUrl = getSafeCanonicalOrigin(request);
    const webhookWorkerUrl = process.env.WEBHOOK_WORKER_URL || process.env.BACKEND_WEBHOOK_URL;

    log.info("Processing order creation request", {
      userId: user.id,
      email: user.email,
      country: regionalPlan.isIndia ? "IN" : "GLOBAL",
      provider: regionalPlan.provider,
      billingCycle,
      amount: regionalPlan.amount,
      currency: regionalPlan.currency,
    });

    // 4. Handle India / Cashfree Standard PG Order
    if (regionalPlan.isIndia || regionalPlan.provider === "cashfree") {
      if (!user.email) {
        return NextResponse.json({ error: "An email address is required to create a payment order." }, { status: 400 });
      }
      const cycleSuffix = billingCycle === "yearly" ? "yr" : "mo";
      const orderId = `cf_${cycleSuffix}_${user.id.slice(0, 8)}_${Date.now()}`;
      // Cashfree appends ?order_id=... automatically upon redirect
      const returnUrl = `${appUrl}/dashboard?payment=success`;
      const notifyUrl = webhookWorkerUrl ? `${webhookWorkerUrl}/api/webhooks/cashfree` : undefined;

      const orderResult = await createCashfreeOrder({
        orderId,
        orderAmount: regionalPlan.amount,
        orderCurrency: regionalPlan.currency,
        customerId: user.id,
        customerEmail: user.email,
        customerName: user.user_metadata?.full_name || user.email?.split("@")[0] || "Drop Autopilot Creator",
        returnUrl,
        notifyUrl,
        orderNote: `Drop Autopilot Pro ${billingCycle === "yearly" ? `Yearly (${regionalPlan.discountPercent}% OFF)` : "Monthly"} (${regionalPlan.displayPrice})`,
        orderExpiryMinutes: 40,
      });

      return NextResponse.json({
        success: true,
        provider: "cashfree" as const,
        billingCycle,
        orderId: orderResult.orderId,
        paymentSessionId: orderResult.paymentSessionId,
        amount: regionalPlan.amount,
        currency: regionalPlan.currency,
        symbol: regionalPlan.symbol,
        mode: process.env.CASHFREE_ENV?.toUpperCase() === "PRODUCTION" ? "production" : "sandbox",
      });
    }

    // 5. Handle International / Dodo Payments Gateway (Phase 2 Ready)
    return NextResponse.json(
      {
        success: false,
        error: "Drop Autopilot is coming soon for global creators! We are not accepting international payments at this moment. Stay tuned!",
        provider: "dodo" as const,
        billingCycle,
        amount: regionalPlan.amount,
        currency: regionalPlan.currency,
        symbol: regionalPlan.symbol,
      },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to initialize payment session.";
    const stack = error instanceof Error ? error.stack : undefined;
    log.error("Order creation failed", { error: message, stack });
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

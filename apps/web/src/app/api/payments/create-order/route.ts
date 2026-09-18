// apps/web/src/app/api/payments/create-order/route.ts
// Secure server route for creating payment orders.
// Calculates pricing and gateway selection strictly on the backend.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger, type BillingInterval, type PlanKey } from "@AutoDM/shared";
import { cookies, headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createCashfreeOrder } from "../../../../lib/payments/cashfree-client";
import { resolveRegionalPricing } from "../../../../lib/payments/geo";
import { getSafeCanonicalOrigin } from "@/lib/safe-url";
import { getDynamicPlanConfigs } from "@/lib/admin";
import { checkUserActionRateLimit } from "@/lib/rate-limit";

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

    // 2. Parse client input (billingCycle, planId) — NEVER trust client-provided prices
    let body: { billingCycle?: string; planId?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Empty body is acceptable
    }

    const billingCycle: BillingInterval = body.billingCycle === "yearly" ? "yearly" : "monthly";
    const planId: PlanKey = body.planId === "max" ? "max" : "pro";

    // 2b. Fail-open abuse guard (generous: 20/min) so order spam costs at
    // most a Redis INCR instead of Auth + Redis + Cashfree API per hit.
    // checkUserActionRateLimit fails open when Redis is down, so legit
    // checkout can never be blocked by limiter outages.
    const orderLimit = await checkUserActionRateLimit(user.id, "create_order", 20, 60);
    if (!orderLimit.allowed) {
      return NextResponse.json({ error: orderLimit.error || "Too many requests. Please try again in a minute." }, { status: 429 });
    }

    // 3. Resolve dynamic plan config from DB/Redis with fallback
    const planConfigs = await getDynamicPlanConfigs();
    const targetConfig = planConfigs.find((p) => p.id === planId) || null;

    // 4. Resolve regional pricing strictly on the server
    const regionalPlan = resolveRegionalPricing(reqHeaders, cookieStore, billingCycle, planId, targetConfig);

    if (!regionalPlan.amount || regionalPlan.amount <= 0) {
      log.error("Plan pricing is not configured", {
        country: regionalPlan.isIndia ? "IN" : "GLOBAL",
        currency: regionalPlan.currency,
        planId,
      });
      return NextResponse.json(
        { error: `Plan pricing is not configured for ${planId}. Please configure it in the Admin Dashboard.` },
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
      planId,
      billingCycle,
      amount: regionalPlan.amount,
      currency: regionalPlan.currency,
    });

    // 5. Handle India / Cashfree Standard PG Order
    if (regionalPlan.isIndia || regionalPlan.provider === "cashfree") {
      if (!user.email) {
        return NextResponse.json({ error: "An email address is required to create a payment order." }, { status: 400 });
      }
      const cycleSuffix = billingCycle === "yearly" ? "yr" : "mo";
      const orderId = `cf_${planId}_${cycleSuffix}_${user.id.slice(0, 8)}_${Date.now()}`;
      // Cashfree appends ?order_id=... automatically upon redirect
      const returnUrl = `${appUrl}/dashboard?payment=success`;
      const notifyUrl = webhookWorkerUrl ? `${webhookWorkerUrl}/api/webhooks/cashfree` : undefined;

      const planName = targetConfig?.name || (planId === "max" ? "Max" : "Pro");
      const orderResult = await createCashfreeOrder({
        orderId,
        orderAmount: regionalPlan.amount,
        orderCurrency: regionalPlan.currency,
        customerId: user.id,
        customerEmail: user.email,
        customerName: user.user_metadata?.full_name || user.email?.split("@")[0] || "Drop Autopilot Creator",
        returnUrl,
        notifyUrl,
        orderNote: `Drop Autopilot ${planName} ${billingCycle === "yearly" ? `Yearly (${regionalPlan.discountPercent}% OFF)` : "Monthly"} (${regionalPlan.displayPrice})`,
        orderExpiryMinutes: 40,
      });

      return NextResponse.json({
        success: true,
        provider: "cashfree" as const,
        planId,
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

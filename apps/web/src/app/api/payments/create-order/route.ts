// apps/web/src/app/api/payments/create-order/route.ts
// Secure server route for creating payment orders.
// Calculates pricing and gateway selection strictly on the backend.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger, type BillingInterval } from "@AutoDM/shared";
import { cookies, headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createCashfreePaymentLink } from "../../../../lib/payments/cashfree-client";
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

    // 2. Parse client input (billingCycle and optional phone) — NEVER trust client-provided prices
    let body: { phone?: string; billingCycle?: string } = {};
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

    // 4. Handle India / Cashfree Hosted Payment Link
    if (regionalPlan.isIndia || regionalPlan.provider === "cashfree") {
      if (!user.email) {
        return NextResponse.json({ error: "An email address is required to create a payment link." }, { status: 400 });
      }
      const cycleSuffix = billingCycle === "yearly" ? "yr" : "mo";
      const linkId = `cf_${cycleSuffix}_${user.id.slice(0, 8)}_${Date.now()}`;
      const returnUrl = `${appUrl}/dashboard?payment=success&link_id={link_id}`;
      const notifyUrl = webhookWorkerUrl ? `${webhookWorkerUrl}/api/webhooks/cashfree` : undefined;

      const linkResult = await createCashfreePaymentLink({
        linkId,
        linkAmount: regionalPlan.amount,
        linkCurrency: regionalPlan.currency,
        customerId: user.id,
        customerEmail: user.email,
        customerPhone: body.phone,
        customerName: user.user_metadata?.full_name || user.email?.split("@")[0] || "Drop Autopilot Creator",
        returnUrl,
        notifyUrl,
        purpose: `Drop Autopilot Pro ${billingCycle === "yearly" ? `Yearly (${regionalPlan.discountPercent}% OFF)` : "Monthly"} (${regionalPlan.displayPrice})`,
      });

      return NextResponse.json({
        success: true,
        provider: "cashfree" as const,
        billingCycle,
        paymentUrl: linkResult.linkUrl,
        linkId: linkResult.linkId,
        amount: regionalPlan.amount,
        currency: regionalPlan.currency,
        symbol: regionalPlan.symbol,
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

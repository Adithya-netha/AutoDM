// apps/web/src/app/api/payments/create-order/route.ts
// Secure server route for creating payment orders.
// Calculates pricing and gateway selection strictly on the backend.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger } from "@AutoDM/shared";
import { cookies, headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createCashfreePaymentLink } from "../../../../lib/payments/cashfree-client";
import { resolveRegionalPricing } from "../../../../lib/payments/geo";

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

    // 2. Parse client input (e.g. optional phone number)
    let body: { phone?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Empty body is acceptable
    }

    // 3. Resolve regional pricing and provider on the server (Zero hardcoded / untrusted client price)
    const regionalPlan = resolveRegionalPricing(reqHeaders, cookieStore);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const webhookWorkerUrl = process.env.WEBHOOK_WORKER_URL || process.env.BACKEND_WEBHOOK_URL;

    log.info("Processing order creation request", {
      userId: user.id,
      email: user.email,
      country: regionalPlan.isIndia ? "IN" : "GLOBAL",
      provider: regionalPlan.provider,
      amount: regionalPlan.amount,
      currency: regionalPlan.currency,
    });

    // 4. Handle India / Cashfree Hosted Payment Link
    if (regionalPlan.isIndia || regionalPlan.provider === "cashfree") {
      const linkId = `cf_lnk_${user.id.slice(0, 8)}_${Date.now()}`;
      const returnUrl = `${appUrl}/dashboard?payment=success&link_id={link_id}`;
      const notifyUrl = webhookWorkerUrl ? `${webhookWorkerUrl}/api/webhooks/cashfree` : undefined;

      const linkResult = await createCashfreePaymentLink({
        linkId,
        linkAmount: regionalPlan.amount,
        linkCurrency: regionalPlan.currency,
        customerId: user.id,
        customerEmail: user.email || "creator@autodm.com",
        customerPhone: body.phone,
        customerName: user.user_metadata?.full_name || user.email?.split("@")[0] || "AutoDM Creator",
        returnUrl,
        notifyUrl,
        purpose: `AutoDM Pro Plan (${regionalPlan.displayPrice})`,
      });

      return NextResponse.json({
        success: true,
        provider: "cashfree" as const,
        paymentUrl: linkResult.linkUrl,
        linkId: linkResult.linkId,
        amount: regionalPlan.amount,
        currency: regionalPlan.currency,
        symbol: regionalPlan.symbol,
      });
    }

    // 5. Handle International / Dodo Payments Gateway (Phase 2 Ready)
    return NextResponse.json({
      success: true,
      provider: "dodo" as const,
      message: "International payments via Dodo Payments will open shortly. Please contact support or pay via UPI/INR.",
      amount: regionalPlan.amount,
      currency: regionalPlan.currency,
      symbol: regionalPlan.symbol,
    });
  } catch (error: any) {
    log.error("Order creation failed", { error: error.message, stack: error.stack });
    return NextResponse.json(
      { error: error?.response?.data?.message || error.message || "Failed to initialize payment session." },
      { status: 500 }
    );
  }
}

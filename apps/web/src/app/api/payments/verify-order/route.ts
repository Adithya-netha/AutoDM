// apps/web/src/app/api/payments/verify-order/route.ts
// Fallback order verification route called by dashboard on return.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger } from "@AutoDM/shared";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { fetchCashfreeOrder, fetchCashfreePaymentLink } from "../../../../lib/payments/cashfree-client";

const log = createLogger("Payments.API.VerifyOrder");

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("order_id")?.trim();
    const linkId = searchParams.get("link_id")?.trim();

    if (!orderId && !linkId) {
      return NextResponse.json({ error: "Missing order_id or link_id query parameter" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Ownership verification: Prevent IDOR / querying arbitrary orders.
    // Order/link IDs are server-generated as `cf_{mo|yr}_{8charPrefix}_{ts}`
    // (see create-order). Require an EXACT prefix match — never substring
    // `includes()`, which an attacker could satisfy with a crafted ID.
    const targetId = (linkId || orderId) as string;
    const expectedPrefix = user.id.slice(0, 8);
    const ownedPattern = new RegExp(`^cf_(mo|yr)_${expectedPrefix}_\\d+$`);
    if (!ownedPattern.test(targetId)) {
      log.warn("Unauthorized order verification attempt", { targetId, userId: user.id });
      return NextResponse.json({ error: "Forbidden: Order does not belong to the current user" }, { status: 403 });
    }

    // 3. Fetch status from Cashfree
    let isSuccess = false;
    let paymentId: string | null = null;
    let amount = 0;
    let currency = "INR";

    if (linkId) {
      log.info("Verifying Cashfree payment link status", { linkId, userId: user.id });
      const linkData = await fetchCashfreePaymentLink(linkId);
      // Exact customer binding: Cashfree echoes the customer_id we set at
      // creation (user.id). A mismatch means the link belongs to someone else.
      const linkCustomerId = linkData?.customer_details?.customer_id;
      if (linkCustomerId && linkCustomerId !== user.id) {
        log.warn("Cashfree link customer mismatch", { linkId, userId: user.id });
        return NextResponse.json({ error: "Forbidden: Order does not belong to the current user" }, { status: 403 });
      }
      isSuccess = linkData?.link_status === "PAID";
      amount = Number(linkData?.link_amount_paid || linkData?.link_amount || 0);
      currency = linkData?.link_currency || "INR";

      if (Array.isArray(linkData?.payments)) {
        const successfulPayment = linkData.payments.find(
          (p: { payment_status?: string }) => p.payment_status === "SUCCESS"
        );
        if (successfulPayment?.cf_payment_id) {
          paymentId = String(successfulPayment.cf_payment_id);
        }
      }
    } else if (orderId) {
      log.info("Verifying Cashfree order status", { orderId, userId: user.id });
      const payments = await fetchCashfreeOrder(orderId);
      const successfulPayment = Array.isArray(payments) && payments.find(
        (p: { payment_status?: string }) => p.payment_status === "SUCCESS"
      );
      isSuccess = Boolean(successfulPayment);
      if (successfulPayment && typeof successfulPayment === "object") {
        if ("cf_payment_id" in successfulPayment) {
          paymentId = String((successfulPayment as { cf_payment_id: string | number }).cf_payment_id);
        }
        if ("payment_amount" in successfulPayment) {
          amount = Number((successfulPayment as { payment_amount: number | string }).payment_amount) || 0;
        }
        if ("payment_currency" in successfulPayment) {
          currency = String((successfulPayment as { payment_currency: string }).payment_currency) || "INR";
        }
      }
    }

    // 4. Return sanitized status without exposing raw internal/banking payloads
    return NextResponse.json({
      success: true,
      targetId,
      orderId: orderId || null,
      linkId: linkId || null,
      paymentId,
      isSuccess,
      status: isSuccess ? "SUCCESS" : "PENDING",
      amount,
      currency,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to verify order";
    log.error("Order verification failed", { error: message });
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

// apps/web/src/app/api/payments/verify-order/route.ts
// Fallback order verification route called by dashboard on return.

import { createNextServerClient } from "@AutoDM/db";
import { createLogger } from "@AutoDM/shared";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { fetchCashfreeOrder } from "../../../../lib/payments/cashfree-client";

const log = createLogger("Payments.API.VerifyOrder");

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("order_id")?.trim();

    if (!orderId) {
      return NextResponse.json({ error: "Missing order_id query parameter" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Ownership verification: Prevent IDOR / querying arbitrary orders
    const userPrefix = user.id.slice(0, 8);
    if (!orderId.includes(userPrefix)) {
      log.warn("Unauthorized order verification attempt", { orderId, userId: user.id });
      return NextResponse.json({ error: "Forbidden: Order does not belong to the current user" }, { status: 403 });
    }

    // 3. Fetch payments for this order from Cashfree
    log.info("Verifying Cashfree order status", { orderId, userId: user.id });
    const payments = await fetchCashfreeOrder(orderId);

    // Check if any payment for this order succeeded
    const isSuccess = Array.isArray(payments) && payments.some(
      (p: any) => p.payment_status === "SUCCESS"
    );

    // 4. Return sanitized status without exposing raw internal/banking payloads
    return NextResponse.json({
      success: true,
      orderId,
      isSuccess,
      status: isSuccess ? "SUCCESS" : "PENDING",
    });
  } catch (error: any) {
    log.error("Order verification failed", { error: error.message });
    return NextResponse.json(
      { error: error?.message || "Failed to verify order" },
      { status: 500 }
    );
  }
}

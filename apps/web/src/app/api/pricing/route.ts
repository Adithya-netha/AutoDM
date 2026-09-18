// apps/web/src/app/api/pricing/route.ts
// Public, unauthenticated regional pricing resolver for the cached landing page.
//
// The landing (/) is ISR-cached with default IN/INR bundles. This endpoint lets
// the client-side pricing island converge to the visitor's correct regional
// pricing (same server resolver + live plan configs as checkout).
//
// SECURITY: display-only. Billing currency/amount is always re-resolved
// server-side in /api/payments/create-order — a spoofed display value here can
// never change what a customer is charged.

import { headers, cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const reqHeaders = await headers();
    const cookieStore = await cookies();

    const { resolveFullRegionalPricingBundle } = await import("@/lib/payments/geo");
    const { getDynamicPlanConfigs } = await import("@/lib/admin");

    const planConfigs = await getDynamicPlanConfigs();
    const proConfig = planConfigs.find((c) => c.id === "pro") || null;
    const maxConfig = planConfigs.find((c) => c.id === "max") || null;

    // Same resolver + config source as dashboard and create-order.
    const pro = resolveFullRegionalPricingBundle(reqHeaders, cookieStore, "pro", proConfig);
    const max = resolveFullRegionalPricingBundle(reqHeaders, cookieStore, "max", maxConfig);

    return NextResponse.json(
      {
        currency: pro.currency,
        isIndia: pro.isIndia,
        bundles: { pro, max },
        version: 1,
      },
      {
        status: 200,
        headers: {
          // Short private cache: cheap to revalidate, never shared across users.
          "Cache-Control": "private, max-age=60",
        },
      }
    );
  } catch {
    // Fail soft — the landing keeps its ISR defaults (correct INR for the
    // domestic majority) instead of breaking the pricing section.
    return NextResponse.json(
      { error: "pricing_unavailable", version: 1 },
      {
        status: 200,
        headers: { "Cache-Control": "private, max-age=30" },
      }
    );
  }
}

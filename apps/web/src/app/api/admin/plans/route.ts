// apps/web/src/app/api/admin/plans/route.ts
// REST endpoint fallback for updating plan configurations without Server Action hash mismatch.

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { isUserAdmin, invalidatePlanConfigsCache } from '@/lib/admin';
import { sanitizeUserFacingError } from '@/lib/error-utils';
import type { PlanKey } from '@AutoDM/shared';

function validatePlanConfigUpdates(updates: {
  max_campaigns: number | null;
  max_sends_per_month: number | null;
  max_ig_accounts?: number | null;
  has_branding?: boolean;
  branding_text?: string | null;
  price_inr: number;
  price_usd: number;
  discount_percent: number;
}): string | null {
  const isNullOrBoundedInt = (v: number | null | undefined, min: number, max: number) =>
    v === null || v === undefined || (Number.isInteger(v) && v >= min && v <= max);
  if (!isNullOrBoundedInt(updates.max_campaigns, 1, 10000)) {
    return 'max_campaigns must be empty (unlimited) or an integer 1–10000.';
  }
  if (!isNullOrBoundedInt(updates.max_sends_per_month, 1, 10000000)) {
    return 'max_sends_per_month must be empty (unlimited) or an integer 1–10000000.';
  }
  if (!isNullOrBoundedInt(updates.max_ig_accounts, 1, 100)) {
    return 'max_ig_accounts must be empty (unlimited) or an integer 1–100.';
  }
  if (updates.has_branding !== undefined && typeof updates.has_branding !== 'boolean') {
    return 'has_branding must be a boolean.';
  }
  if (updates.branding_text !== undefined && updates.branding_text !== null) {
    if (typeof updates.branding_text !== 'string' || updates.branding_text.length > 100) {
      return 'branding_text must be a string up to 100 characters.';
    }
  }
  if (!Number.isFinite(updates.price_inr) || updates.price_inr < 0 || updates.price_inr > 9999999) {
    return 'price_inr must be a number 0–9999999.';
  }
  if (!Number.isFinite(updates.price_usd) || updates.price_usd < 0 || updates.price_usd > 999999) {
    return 'price_usd must be a number 0–999999.';
  }
  if (!Number.isFinite(updates.discount_percent) || updates.discount_percent < 0 || updates.discount_percent > 90) {
    return 'discount_percent must be a number 0–90.';
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user || !isUserAdmin(user.email)) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 401 });
    }

    const body = await req.json();
    const { planId, updates } = body as {
      planId: PlanKey;
      updates: {
        max_campaigns: number | null;
        max_sends_per_month: number | null;
        max_ig_accounts?: number | null;
        has_branding?: boolean;
        branding_text?: string | null;
        price_inr: number;
        price_usd: number;
        discount_percent: number;
      };
    };

    if (!planId || !updates) {
      return NextResponse.json({ error: 'Missing planId or updates' }, { status: 400 });
    }

    const validationError = validatePlanConfigUpdates(updates);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const updateData: {
      max_campaigns: number | null;
      max_sends_per_month: number | null;
      max_ig_accounts?: number | null;
      has_branding?: boolean;
      branding_text?: string | null;
      price_inr: number;
      price_usd: number;
      discount_percent: number;
      updated_at: string;
    } = {
      max_campaigns: updates.max_campaigns,
      max_sends_per_month: updates.max_sends_per_month,
      price_inr: updates.price_inr,
      price_usd: updates.price_usd,
      discount_percent: updates.discount_percent,
      updated_at: new Date().toISOString(),
    };
    if (updates.max_ig_accounts !== undefined) {
      updateData.max_ig_accounts = updates.max_ig_accounts;
    }
    if (updates.has_branding !== undefined) {
      updateData.has_branding = updates.has_branding;
    }
    if (updates.branding_text !== undefined) {
      updateData.branding_text = updates.branding_text ? updates.branding_text.trim() : null;
    }

    const serviceClient = createServiceClient();
    const { error } = await serviceClient
      .from('plan_configs')
      .update(updateData)
      .eq('id', planId);

    if (error) {
      return NextResponse.json(
        { error: sanitizeUserFacingError(error.message, 'Failed to update plan.') },
        { status: 500 }
      );
    }

    await invalidatePlanConfigsCache();
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: sanitizeUserFacingError(err, 'Failed to update plan.') },
      { status: 500 }
    );
  }
}

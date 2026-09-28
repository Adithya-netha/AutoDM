// apps/web/src/actions/admin.ts
'use server';

import { createServiceClient, createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { isUserAdmin, invalidatePlanConfigsCache, invalidateSystemSettingsCache } from '@/lib/admin';
import { sanitizeUserFacingError } from '@/lib/error-utils';
import type { PlanKey } from '@AutoDM/shared';

async function assertAdminCaller() {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || !isUserAdmin(user.email)) {
    throw new Error('Unauthorized: Admin access required.');
  }

  return user;
}

// H3: range guards so a compromised admin session or CSRF cannot corrupt
// pricing (negative/zero paid prices) or throttle operation (0 = total block,
// huge = Meta ban). Returns an error string, or null when valid.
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

function validateSystemSettingsUpdates(updates: {
  throttle_account_per_hour: number;
  commenter_window_seconds: number;
  graph_api_timeout_ms: number;
}): string | null {
  if (!Number.isInteger(updates.throttle_account_per_hour) || updates.throttle_account_per_hour < 1 || updates.throttle_account_per_hour > 750) {
    return 'throttle_account_per_hour must be an integer 1–750 (Meta hard cap).';
  }
  if (!Number.isInteger(updates.commenter_window_seconds) || updates.commenter_window_seconds < 3600 || updates.commenter_window_seconds > 2592000) {
    return 'commenter_window_seconds must be an integer 3600–2592000 (1h–30d).';
  }
  if (!Number.isInteger(updates.graph_api_timeout_ms) || updates.graph_api_timeout_ms < 1000 || updates.graph_api_timeout_ms > 60000) {
    return 'graph_api_timeout_ms must be an integer 1000–60000 (below the 60s job lock).';
  }
  return null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function savePlanConfigAction(
  planId: PlanKey,
  updates: {
    max_campaigns: number | null;
    max_sends_per_month: number | null;
    max_ig_accounts?: number | null;
    has_branding?: boolean;
    branding_text?: string | null;
    price_inr: number;
    price_usd: number;
    discount_percent: number;
  }
) {
  try {
    await assertAdminCaller();

    const validationError = validatePlanConfigUpdates(updates);
    if (validationError) {
      return { success: false, error: validationError };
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

    const supabase = createServiceClient();
    const { error } = await supabase
      .from('plan_configs')
      .update(updateData)
      .eq('id', planId);

    if (error) {
      console.error('Failed to update plan configs:', error);
      return { success: false, error: sanitizeUserFacingError(error.message, 'Failed to update plan configuration.') };
    }

    await invalidatePlanConfigsCache();
    revalidatePath('/admin');
    revalidatePath('/admin/plans');
    revalidatePath('/dashboard');
    revalidatePath('/');

    return { success: true };
  } catch (err: unknown) {
    console.error('savePlanConfigAction exception:', err);
    return { success: false, error: sanitizeUserFacingError(err, 'Failed to update plan configuration.') };
  }
}

export async function saveSystemSettingsAction(updates: {
  throttle_account_per_hour: number;
  commenter_window_seconds: number;
  graph_api_timeout_ms: number;
}) {
  try {
    await assertAdminCaller();

    const validationError = validateSystemSettingsUpdates(updates);
    if (validationError) {
      return { success: false, error: validationError };
    }

    const supabase = createServiceClient();

    const promises = [
      supabase.from('system_settings').upsert({
        key: 'throttle_account_per_hour',
        value: updates.throttle_account_per_hour,
        updated_at: new Date().toISOString(),
      }),
      supabase.from('system_settings').upsert({
        key: 'commenter_window_seconds',
        value: updates.commenter_window_seconds,
        updated_at: new Date().toISOString(),
      }),
      supabase.from('system_settings').upsert({
        key: 'graph_api_timeout_ms',
        value: updates.graph_api_timeout_ms,
        updated_at: new Date().toISOString(),
      }),
    ];

    const results = await Promise.all(promises);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error('Failed to save system settings:', failed.error);
      return { success: false, error: sanitizeUserFacingError(failed.error.message, 'Failed to update system settings.') };
    }

    await invalidateSystemSettingsCache();
    revalidatePath('/admin/throttles');

    return { success: true };
  } catch (err: unknown) {
    console.error('saveSystemSettingsAction exception:', err);
    return { success: false, error: sanitizeUserFacingError(err, 'Failed to update system settings.') };
  }
}

export async function overrideUserPlanAction(targetUserId: string, plan: PlanKey) {
  try {
    await assertAdminCaller();

    if (!UUID_PATTERN.test(targetUserId)) {
      return { success: false, error: 'Invalid user ID format.' };
    }
    if (plan !== 'free' && plan !== 'pro' && plan !== 'max' && plan !== 'enterprise') {
      return { success: false, error: 'Invalid plan. Must be free, pro, max, or enterprise.' };
    }

    const supabase = createServiceClient();
    const { error } = await supabase
      .from('subscriptions')
      .upsert({
        user_id: targetUserId,
        plan,
        status: 'active',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });

    if (error) {
      console.error('Failed to override user plan:', error);
      return { success: false, error: sanitizeUserFacingError(error.message, 'Failed to update user plan.') };
    }

    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: unknown) {
    console.error('overrideUserPlanAction exception:', err);
    return { success: false, error: sanitizeUserFacingError(err, 'Failed to update user plan.') };
  }
}

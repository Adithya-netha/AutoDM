'use server';

import { createNextServerClient, type LeadRow } from '@AutoDM/db';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { sanitizeUserFacingError } from '@/lib/error-utils';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LeadWithCampaign extends LeadRow {
  campaigns?: {
    id: string;
    name: string;
    trigger_keyword: string;
    trigger_post_thumbnail_url: string | null;
    match_all_comments?: boolean | null;
  } | null;
  instagram_accounts?: {
    id: string;
    username: string | null;
  } | null;
}

export interface GetLeadsResult {
  leads?: LeadWithCampaign[];
  totalCount?: number;
  error?: string;
}

/**
 * Fetches captured leads for the authenticated user with optional campaign filtering and search.
 */
export async function getLeads(options?: {
  campaignId?: string;
  igAccountId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<GetLeadsResult> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized. Please sign in.' };
    }

    const limit = Math.min(Math.max(1, options?.limit ?? 50), 200);
    const offset = Math.max(0, options?.offset ?? 0);

    let query = supabase
      .from('leads')
      .select('*, campaigns(id, name, trigger_keyword, trigger_post_thumbnail_url, match_all_comments), instagram_accounts(id, username)', { count: 'exact' })
      .eq('user_id', user.id)
      .order('captured_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (options?.igAccountId && options.igAccountId !== 'all') {
      if (UUID_REGEX.test(options.igAccountId)) {
        query = query.eq('ig_account_id', options.igAccountId);
      }
    }

    if (options?.campaignId && options.campaignId !== 'all') {
      if (UUID_REGEX.test(options.campaignId)) {
        query = query.eq('campaign_id', options.campaignId);
      }
    }

    if (options?.search && options.search.trim()) {
      // Sanitize search term to prevent PostgREST syntax manipulation or invalid character crashes
      const sanitized = options.search.replace(/[,()":]/g, '').trim();
      if (sanitized) {
        query = query.or(`email.ilike.%${sanitized}%,phone.ilike.%${sanitized}%,first_name.ilike.%${sanitized}%,ig_username.ilike.%${sanitized}%`);
      }
    }

    const { data, count, error } = await query;

    if (error) {
      console.error('Failed to query leads:', error);
      return { error: 'Failed to retrieve leads from database.' };
    }

    return {
      leads: (data as unknown as LeadWithCampaign[]) || [],
      totalCount: count ?? 0,
    };
  } catch (err: unknown) {
    console.error('getLeads unexpected exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to retrieve leads.') };
  }
}

/**
 * Aggregates high-level lead capture metrics for the user dashboard.
 */
export async function getLeadStats(campaignId?: string, igAccountId?: string): Promise<{
  totalLeads: number;
  todayLeads: number;
  error?: string;
}> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { totalLeads: 0, todayLeads: 0, error: 'Unauthorized' };
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    let totalQuery = supabase.from('leads').select('id', { count: 'exact', head: true }).eq('user_id', user.id);
    let todayQuery = supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('captured_at', todayStart.toISOString());

    if (igAccountId && igAccountId !== 'all') {
      if (UUID_REGEX.test(igAccountId)) {
        totalQuery = totalQuery.eq('ig_account_id', igAccountId);
        todayQuery = todayQuery.eq('ig_account_id', igAccountId);
      }
    }

    if (campaignId && campaignId !== 'all') {
      if (UUID_REGEX.test(campaignId)) {
        totalQuery = totalQuery.eq('campaign_id', campaignId);
        todayQuery = todayQuery.eq('campaign_id', campaignId);
      }
    }

    const [totalRes, todayRes] = await Promise.all([totalQuery, todayQuery]);

    return {
      totalLeads: totalRes.count ?? 0,
      todayLeads: todayRes.count ?? 0,
    };
  } catch (err: unknown) {
    console.error('getLeadStats unexpected exception:', err);
    return { totalLeads: 0, todayLeads: 0, error: sanitizeUserFacingError(err, 'Failed to retrieve stats.') };
  }
}

/**
 * Deletes a single captured lead row.
 */
export async function deleteLead(leadId: string): Promise<{ success?: boolean; error?: string }> {
  try {
    if (!leadId || !UUID_REGEX.test(leadId)) {
      return { error: 'Invalid lead ID.' };
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Unauthorized' };
    }

    const { error } = await supabase
      .from('leads')
      .delete()
      .eq('id', leadId)
      .eq('user_id', user.id);

    if (error) {
      console.error('Failed to delete lead:', error);
      return { error: 'Failed to delete lead record.' };
    }

    revalidatePath('/dashboard/leads');
    return { success: true };
  } catch (err: unknown) {
    console.error('deleteLead unexpected exception:', err);
    return { error: sanitizeUserFacingError(err, 'Failed to delete lead record.') };
  }
}

// apps/web/src/lib/admin.ts
// Secure Admin utilities, analytics aggregators, and Redis cache-aside plan config loaders.

import { createServiceClient } from '@AutoDM/db';
import { getWebRedis, ensureConnected } from './redis';
import type { PlanConfigRecord, PlanKey } from '@AutoDM/shared';

const DEFAULT_PLAN_CONFIGS: PlanConfigRecord[] = [
  {
    id: 'free',
    name: 'Free',
    max_campaigns: 5,
    max_sends_per_month: 1500,
    max_ig_accounts: 1,
    has_branding: true,
    branding_text: '⚡ Sent via Drop Autopilot',
    price_inr: 0,
    price_usd: 0,
    discount_percent: 0,
    features: [
      '1 connected Instagram account',
      '5 active campaigns',
      '1,500 combined DMs / month',
      'Follow-to-Unlock Gate (auto-verify followers)',
      'Conversational Lead Capture (Email & Phone in DM)',
      'Built-in Leads Hub + 1-Click CSV Export',
      'Instagram Story Automation (Replies & Mentions)',
      'Post & Reel Comment-to-DM (Keywords or Any Comment)',
    ],
    is_active: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    max_campaigns: null,
    max_sends_per_month: null,
    max_ig_accounts: 3,
    has_branding: true,
    branding_text: '⚡ Sent via Drop Autopilot',
    price_inr: 99,
    price_usd: 5,
    discount_percent: 20,
    features: [
      'Connect up to 3 Instagram accounts',
      'Unlimited active campaigns',
      'Unlimited combined DMs / month',
      'All features unlocked with zero caps',
      'Follow-to-Unlock Gate (grow real followers)',
      'Conversational Lead Capture (Email & Phone)',
      'Built-in Leads Hub + 1-Click CSV Export',
      'Instagram Story & Post Automations',
      'Priority Meta delivery queue',
      'Priority creator support',
    ],
    is_active: true,
  },
  {
    id: 'max',
    name: 'Max',
    max_campaigns: null,
    max_sends_per_month: null,
    max_ig_accounts: 10,
    has_branding: false,
    branding_text: '',
    price_inr: 199,
    price_usd: 9,
    discount_percent: 20,
    features: [
      'Connect up to 10 Instagram accounts',
      'Unlimited active campaigns & DMs',
      'Everything in Pro with zero limits',
      '100% White-label (zero AutoDM branding)',
      'Dedicated Ultra-fast Meta delivery queue',
      'VIP Priority Support',
    ],
    is_active: true,
  },
];

export interface SystemSettingsRecord {
  throttle_account_per_hour: number;
  commenter_window_seconds: number;
  graph_api_timeout_ms: number;
}

const DEFAULT_SYSTEM_SETTINGS: SystemSettingsRecord = {
  throttle_account_per_hour: 600,
  commenter_window_seconds: 86400,
  graph_api_timeout_ms: 25000,
};

/**
 * Checks whether an email is authorized as an administrator.
 */
export function isUserAdmin(email?: string | null): boolean {
  if (!email) return false;
  const rawAdmins = process.env.ADMIN_EMAILS || '';
  const adminList = rawAdmins
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // If no admin emails are configured in development, allow local admin testing
  if (adminList.length === 0 && process.env.NODE_ENV !== 'production') {
    return true;
  }

  return adminList.includes(email.trim().toLowerCase());
}

/**
 * Retrieves dynamic plan configurations with Redis Cache-Aside.
 */
export async function getDynamicPlanConfigs(): Promise<PlanConfigRecord[]> {
  const redis = getWebRedis();
  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get('cache:plan_configs');
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fall through to database
    }
  }

  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from('plan_configs')
      .select('*')
      .eq('is_active', true)
      .order('price_inr', { ascending: true });

    if (!error && data && data.length > 0) {
      const records: PlanConfigRecord[] = data.map((d) => ({
        id: d.id as PlanKey,
        name: d.name,
        max_campaigns: d.max_campaigns,
        max_sends_per_month: d.max_sends_per_month,
        max_ig_accounts: d.max_ig_accounts !== undefined ? d.max_ig_accounts : (d.id === 'max' ? 10 : d.id === 'pro' ? 3 : 1),
        price_inr: Number(d.price_inr),
        price_usd: Number(d.price_usd),
        discount_percent: Number(d.discount_percent || 20),
        features: Array.isArray(d.features) ? (d.features as string[]) : [],
        is_active: d.is_active,
      }));

      if (redis) {
        await redis.set('cache:plan_configs', JSON.stringify(records), 'EX', 3600);
      }
      return records;
    }
  } catch {
    // Fall through to defaults
  }

  return DEFAULT_PLAN_CONFIGS;
}

export const getPlanConfigs = getDynamicPlanConfigs;

/**
 * Invalidates the Redis plan_configs cache.
 */
export async function invalidatePlanConfigsCache(): Promise<void> {
  const redis = getWebRedis();
  if (!redis) return;
  try {
    await ensureConnected(redis);
    await redis.del('cache:plan_configs');
    await redis.del('cache:admin_stats');
  } catch {
    // Ignore Redis errors
  }
}

/**
 * Retrieves dynamic system operational settings with Redis Cache-Aside.
 */
export async function getDynamicSystemSettings(): Promise<SystemSettingsRecord> {
  const redis = getWebRedis();
  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get('cache:system_settings');
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fall through to database
    }
  }

  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase.from('system_settings').select('*');

    if (!error && data && data.length > 0) {
      const settings = { ...DEFAULT_SYSTEM_SETTINGS };
      for (const row of data) {
        if (row.key === 'throttle_account_per_hour' && typeof row.value === 'number') {
          settings.throttle_account_per_hour = row.value;
        } else if (row.key === 'commenter_window_seconds' && typeof row.value === 'number') {
          settings.commenter_window_seconds = row.value;
        } else if (row.key === 'graph_api_timeout_ms' && typeof row.value === 'number') {
          settings.graph_api_timeout_ms = row.value;
        }
      }

      if (redis) {
        await redis.set('cache:system_settings', JSON.stringify(settings), 'EX', 3600);
      }
      return settings;
    }
  } catch {
    // Fall through to defaults
  }

  return DEFAULT_SYSTEM_SETTINGS;
}

/**
 * Invalidates the Redis system_settings cache.
 */
export async function invalidateSystemSettingsCache(): Promise<void> {
  const redis = getWebRedis();
  if (!redis) return;
  try {
    await ensureConnected(redis);
    await redis.del('cache:system_settings');
  } catch {
    // Ignore Redis errors
  }
}

export interface AdminDashboardStats {
  totalUsers: number;
  activeCampaigns: number;
  pausedCampaigns: number;
  totalCampaigns: number;
  totalDmsMonth: number;
  planBreakdown: {
    free: number;
    pro: number;
    max: number;
  };
  mrrInr: number;
  recentTransactions: Array<{
    id: string;
    user_id: string;
    amount: number;
    currency: string;
    status: string;
    provider: string;
    created_at: string;
  }>;
}

/**
 * Aggregates core system metrics with a 30s Redis cache to eliminate database load.
 */
export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const redis = getWebRedis();
  const cacheKey = 'cache:admin_stats';

  if (redis) {
    try {
      await ensureConnected(redis);
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fall through
    }
  }

  const supabase = createServiceClient();
  const planConfigs = await getDynamicPlanConfigs();
  const proPrice = planConfigs.find((p) => p.id === 'pro')?.price_inr ?? 125;
  const maxPrice = planConfigs.find((p) => p.id === 'max')?.price_inr ?? 325;

  const [
    usersRes,
    activeCampRes,
    pausedCampRes,
    proSubRes,
    maxSubRes,
    dmsCountRes,
    transactionsRes,
  ] = await Promise.all([
    supabase.from('users').select('*', { count: 'exact', head: true }),
    supabase.from('campaigns').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('campaigns').select('*', { count: 'exact', head: true }).eq('status', 'paused'),
    supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('plan', 'pro').eq('status', 'active'),
    supabase.from('subscriptions').select('*', { count: 'exact', head: true }).or('plan.eq.max,plan.eq.enterprise').eq('status', 'active'),
    // Opt-1: aggregate in Postgres instead of loading every row into Node.
    supabase.rpc('sum_monthly_dms'),
    supabase.from('payment_transactions').select('*').order('created_at', { ascending: false }).limit(10),
  ]);

  const totalUsers = usersRes.count || 0;
  const activeCampaigns = activeCampRes.count || 0;
  const pausedCampaigns = pausedCampRes.count || 0;
  const totalCampaigns = activeCampaigns + pausedCampaigns;

  const proUsers = proSubRes.count || 0;
  const maxUsers = maxSubRes.count || 0;
  const freeUsers = Math.max(0, totalUsers - proUsers - maxUsers);

  // Summed in Postgres via sum_monthly_dms (bigint) — falls back to 0.
  const totalDmsMonth = typeof dmsCountRes.data === 'number' ? dmsCountRes.data : 0;

  // Live MRR calculation
  const mrrInr = proUsers * proPrice + maxUsers * maxPrice;

  const recentTransactions = (transactionsRes.data || []).map((t) => ({
    id: t.id,
    user_id: t.user_id,
    amount: Number(t.amount) || 0,
    currency: t.currency || 'INR',
    status: t.status || 'success',
    provider: t.provider || 'cashfree',
    created_at: t.created_at,
  }));

  const stats: AdminDashboardStats = {
    totalUsers,
    activeCampaigns,
    pausedCampaigns,
    totalCampaigns,
    totalDmsMonth,
    planBreakdown: {
      free: freeUsers,
      pro: proUsers,
      max: maxUsers,
    },
    mrrInr,
    recentTransactions,
  };

  if (redis) {
    try {
      await redis.set(cacheKey, JSON.stringify(stats), 'EX', 30);
    } catch {
      // Ignore
    }
  }

  return stats;
}

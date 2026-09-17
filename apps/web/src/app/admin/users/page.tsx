// apps/web/src/app/admin/users/page.tsx
import { createServiceClient } from '@AutoDM/db';
import UsersManagerClient, { type AdminUserRow } from './UsersManagerClient';
import type { PlanKey } from '@AutoDM/shared';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const supabase = createServiceClient();

  // Opt-1: fetch the page of users first, then scope every related query
  // to those IDs — previously ALL subscriptions/campaigns/accounts loaded.
  const usersRes = await supabase
    .from('users')
    .select('id, email, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  const userIds = (usersRes.data || []).map((u) => u.id);

  const [subsRes, campaignsRes, igAccountsRes] = userIds.length > 0
    ? await Promise.all([
        supabase.from('subscriptions').select('user_id, plan, status, dms_sent_this_month').in('user_id', userIds),
        supabase.from('campaigns').select('user_id').in('user_id', userIds),
        supabase.from('instagram_accounts').select('user_id, connection_status').in('user_id', userIds),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }] as const;

  const subsMap = new Map((subsRes.data || []).map((s) => [s.user_id, s]));
  const campaignsCountMap = new Map<string, number>();
  for (const c of campaignsRes.data || []) {
    campaignsCountMap.set(c.user_id, (campaignsCountMap.get(c.user_id) || 0) + 1);
  }

  const igConnectedSet = new Set(
    (igAccountsRes.data || [])
      .filter((a) => a.connection_status === 'connected')
      .map((a) => a.user_id)
  );

  const adminUsers: AdminUserRow[] = (usersRes.data || []).map((u) => {
    const sub = subsMap.get(u.id);
    const planKey = (sub?.plan === 'max' ? 'max' : sub?.plan === 'pro' ? 'pro' : 'free') as PlanKey;

    return {
      id: u.id,
      email: u.email || '',
      created_at: u.created_at,
      plan: planKey,
      status: sub?.status || 'inactive',
      dms_sent_this_month: sub?.dms_sent_this_month || 0,
      campaigns_count: campaignsCountMap.get(u.id) || 0,
      ig_connected: igConnectedSet.has(u.id),
    };
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
            Creators & Subscriptions
          </h1>
          <p className="text-xs sm:text-sm text-surface-500 mt-1">
            Browse registered creators, track campaign and DM usage, and manually grant or override subscription tiers.
          </p>
        </div>
      </div>

      <UsersManagerClient initialUsers={adminUsers} />
    </div>
  );
}

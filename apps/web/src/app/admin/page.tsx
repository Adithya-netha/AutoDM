// apps/web/src/app/admin/page.tsx
import Link from 'next/link';
import { getAdminDashboardStats, getDynamicPlanConfigs } from '@/lib/admin';
import { AdminPageHeader, AdminEmptyState, TxnStatusBadge } from './components/AdminChrome';
import {
  TrendingUpIcon,
  UsersIcon,
  LayersIcon,
  SendIcon,
  SparklesIcon,
  SlidersIcon,
  ArrowRightIcon,
} from '@/components/icons';

export const dynamic = 'force-dynamic';

const fmtCap = (v: number | null) => (v === null ? '∞' : v.toLocaleString());

export default async function AdminOverviewPage() {
  const [stats, planConfigs] = await Promise.all([
    getAdminDashboardStats(),
    getDynamicPlanConfigs(),
  ]);

  const capFor = (id: string) => planConfigs.find((c) => c.id === id)?.max_campaigns ?? null;
  const freeCap = fmtCap(capFor('free'));
  const proCap = fmtCap(capFor('pro'));
  const maxCap = fmtCap(capFor('max'));

  // Plan distribution shares (render only non-zero segments so widths sum to 100%)
  const distTotal = Math.max(
    1,
    stats.planBreakdown.free + stats.planBreakdown.pro + stats.planBreakdown.max
  );
  const freeShare = (stats.planBreakdown.free / distTotal) * 100;
  const proShare = (stats.planBreakdown.pro / distTotal) * 100;
  const maxShare = (stats.planBreakdown.max / distTotal) * 100;

  // Rounded labels for the legend
  const totalUsersSafe = Math.max(1, stats.totalUsers);
  const freePct = Math.round((stats.planBreakdown.free / totalUsersSafe) * 100);
  const proPct = Math.round((stats.planBreakdown.pro / totalUsersSafe) * 100);
  const maxPct = Math.round((stats.planBreakdown.max / totalUsersSafe) * 100);

  const totalCampaignsSafe = Math.max(1, stats.totalCampaigns);
  const activeCampPct = Math.round((stats.activeCampaigns / totalCampaignsSafe) * 100);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <AdminPageHeader
        title="Overview"
        description="Real-time analytics, financial metrics, and platform operations."
        badge={
          <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold px-2 py-0.5 uppercase">
            Live Production
          </span>
        }
        actions={
          <>
            <Link
              href="/admin/plans"
              className="btn-brand px-4 py-2 text-xs font-bold shadow-brand-sm flex items-center gap-2"
            >
              <SparklesIcon className="w-3.5 h-3.5" />
              <span>Manage Plans</span>
            </Link>
            <Link
              href="/admin/throttles"
              className="btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-2"
            >
              <SlidersIcon className="w-3.5 h-3.5" />
              <span>Throttles</span>
            </Link>
          </>
        }
      />

      {/* ── Core Metric Cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: MRR */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Est. Monthly Revenue (MRR)
            </span>
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <TrendingUpIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono tracking-tight">
              ₹{stats.mrrInr.toLocaleString('en-IN')}
            </div>
            <p className="text-xs text-surface-500 mt-1 flex items-center gap-1.5">
              <span className="font-bold text-emerald-600">
                {stats.planBreakdown.pro + stats.planBreakdown.max}
              </span>{' '}
              active paid subscribers
            </p>
          </div>
        </div>

        {/* Card 2: Total Users */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Registered Users
            </span>
            <div className="w-9 h-9 rounded-xl bg-surface-100 text-surface-600 flex items-center justify-center">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono tracking-tight">
              {stats.totalUsers.toLocaleString()}
            </div>
            <p className="text-xs text-surface-500 mt-1 flex items-center gap-1.5">
              <span className="font-semibold text-surface-700">{stats.planBreakdown.free}</span> on Free ·{' '}
              <span className="font-semibold text-brand-600">{stats.planBreakdown.pro}</span> Pro ·{' '}
              <span className="font-semibold text-violet-700">{stats.planBreakdown.max}</span> Max
            </p>
          </div>
        </div>

        {/* Card 3: Campaigns */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Active Automations
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
              <LayersIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono tracking-tight">
              {stats.activeCampaigns.toLocaleString()}
            </div>
            <p className="text-xs text-surface-500 mt-1">
              {stats.pausedCampaigns.toLocaleString()} paused · {stats.totalCampaigns} total created
            </p>
          </div>
        </div>

        {/* Card 4: DMs Sent This Month */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              DMs Delivered This Month
            </span>
            <div className="w-9 h-9 rounded-xl bg-pink-50 text-accent-pink flex items-center justify-center">
              <SendIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono tracking-tight">
              {stats.totalDmsMonth.toLocaleString()}
            </div>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Meta Private Replies Active
            </p>
          </div>
        </div>
      </div>

      {/* ── Visual Analytics Grid ───────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Visual Chart 1: Plan Distribution */}
        <div className="glass-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-surface-900">User Plan Distribution</h2>
              <p className="text-xs text-surface-400 mt-0.5">Tier breakdown of registered accounts</p>
            </div>
            <span className="text-xs font-mono font-bold text-surface-500">{stats.totalUsers} total</span>
          </div>

          {/* Segmented pill distribution — every chunk fully rounded, no sharp joints */}
          <div className="space-y-2">
            <div className="h-6 w-full bg-surface-100/70 rounded-full flex gap-1 p-1" role="img" aria-label={`Free ${freePct} percent, Pro ${proPct} percent, Max ${maxPct} percent`}>
              {stats.planBreakdown.free > 0 && (
                <div
                  style={{ width: `${freeShare}%` }}
                  className="rounded-full bg-surface-400 transition-all duration-500 h-full"
                  title={`Free: ${stats.planBreakdown.free} (${freePct}%)`}
                />
              )}
              {stats.planBreakdown.pro > 0 && (
                <div
                  style={{ width: `${proShare}%` }}
                  className="rounded-full bg-brand-500 transition-all duration-500 h-full"
                  title={`Pro: ${stats.planBreakdown.pro} (${proPct}%)`}
                />
              )}
              {stats.planBreakdown.max > 0 && (
                <div
                  style={{ width: `${maxShare}%` }}
                  className="rounded-full bg-violet-700 transition-all duration-500 h-full"
                  title={`Max: ${stats.planBreakdown.max} (${maxPct}%)`}
                />
              )}
            </div>
          </div>

          {/* Legend Items */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-surface-50 border border-surface-200/60">
              <div className="flex items-center gap-1.5 text-xs text-surface-500 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-surface-400" />
                <span>Free ({freeCap} aut.)</span>
              </div>
              <div className="text-lg font-extrabold text-surface-900 mt-1 font-mono">
                {stats.planBreakdown.free}
                <span className="text-xs font-normal text-surface-400 ml-1">({freePct}%)</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-brand-50/50 border border-brand-200/60">
              <div className="flex items-center gap-1.5 text-xs text-brand-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
                <span>Pro ({proCap} aut.)</span>
              </div>
              <div className="text-lg font-extrabold text-surface-900 mt-1 font-mono">
                {stats.planBreakdown.pro}
                <span className="text-xs font-normal text-surface-400 ml-1">({proPct}%)</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-violet-50/50 border border-violet-200/60">
              <div className="flex items-center gap-1.5 text-xs text-violet-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-700" />
                <span>Max ({maxCap} aut.)</span>
              </div>
              <div className="text-lg font-extrabold text-surface-900 mt-1 font-mono">
                {stats.planBreakdown.max}
                <span className="text-xs font-normal text-surface-400 ml-1">({maxPct}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Visual Chart 2: Campaign Health & Engagement */}
        <div className="glass-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-surface-900">Campaign Execution Health</h2>
              <p className="text-xs text-surface-400 mt-0.5">Automations actively listening to comments</p>
            </div>
            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
              {activeCampPct}% Active
            </span>
          </div>

          <div className="space-y-4 pt-1">
            <div>
              <div className="flex justify-between text-xs font-semibold text-surface-600 mb-1.5">
                <span>Active Automations ({stats.activeCampaigns})</span>
                <span className="text-emerald-600">{activeCampPct}%</span>
              </div>
              <div className="w-full bg-surface-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${activeCampPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-surface-600 mb-1.5">
                <span>Paused Automations ({stats.pausedCampaigns})</span>
                <span className="text-surface-400">{100 - activeCampPct}%</span>
              </div>
              <div className="w-full bg-surface-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-surface-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${100 - activeCampPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-surface-100 flex items-center justify-between text-xs text-surface-500">
            <span>Fast Meta Comment Webhook Dispatcher</span>
            <span className="font-semibold text-surface-700">&lt; 1.5s Response Target</span>
          </div>
        </div>
      </div>

      {/* ── Recent Transactions Audit Preview ───────────────────────── */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-surface-900">Recent Payment Transactions</h2>
            <p className="text-xs text-surface-400 mt-0.5">Live Cashfree and Dodo subscription ledger</p>
          </div>
          <Link
            href="/admin/audit"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
          >
            <span>View all audit logs</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats.recentTransactions.length === 0 ? (
          <AdminEmptyState>No payment transactions recorded yet.</AdminEmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-100 -mx-4 sm:mx-0">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-surface-100 bg-surface-50/50 text-surface-400 uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-2.5 px-3">Transaction ID</th>
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100 text-surface-700">
                {stats.recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-surface-50/60 transition-colors">
                    <td className="py-3 px-3 font-mono text-[11px] text-surface-900 truncate max-w-[140px]">
                      {tx.id}
                    </td>
                    <td className="py-3 px-3">
                      <span className="badge bg-surface-100 text-surface-700 border border-surface-200 text-[10px] font-semibold uppercase">
                        {tx.provider}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-surface-900">
                      ₹{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <TxnStatusBadge status={tx.status} />
                    </td>
                    <td className="py-3 px-3 text-surface-400 font-mono text-[11px]">
                      {new Date(tx.created_at).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

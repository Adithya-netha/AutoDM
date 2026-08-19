/* eslint-disable @typescript-eslint/no-explicit-any */
import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, isProActive, PLANS } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import InstagramConnection from './components/InstagramConnection';
import CampaignList, { type CampaignWithStats } from './components/CampaignList';
import { SparklesIcon, SendIcon, LayersIcon, ZapIcon, PlusIcon, XIcon, CheckCircle2Icon } from '../../components/icons';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { upgrade?: string };
}) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }
  // Fetch all dashboard data concurrently
  const [accountRes, subRes, campaignsRes] = await Promise.all([
    (supabase as any)
      .from('instagram_accounts')
      .select('id, ig_business_account_id, connection_status, token_expires_at')
      .eq('user_id', user.id)
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    (supabase as any).from('subscriptions').select('*').eq('user_id', user.id).maybeSingle(),
    (supabase as any)
      .from('campaigns')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const account = accountRes.data;
  if (accountRes.error) {
    console.error('DASHBOARD FETCH ERROR (account):', accountRes.error);
  }
  const initialStatus = (account?.connection_status as any) || 'disconnected';
  const expiresAt = account?.token_expires_at || null;
  const isIgConnected = initialStatus === 'connected';

  const subscription = subRes.data;
  const effectivePlan = getEffectivePlan(subscription);
  const isPro = isProActive(subscription);

  const campaigns = (campaignsRes.data || []) as Array<{
    id: string;
    trigger_post_id: string;
    trigger_post_permalink: string | null;
    trigger_post_thumbnail_url: string | null;
    trigger_keyword: string;
    reply_message: string;
    reply_link: string | null;
    status: string;
    created_at: string;
  }>;
  const monthlySendsCount = subscription?.dms_sent_this_month || 0;

  const campaignsWithStats: CampaignWithStats[] = campaigns.map((c) => ({
    id: c.id,
    trigger_post_id: c.trigger_post_id,
    trigger_post_permalink: c.trigger_post_permalink,
    trigger_post_thumbnail_url: c.trigger_post_thumbnail_url,
    trigger_keyword: c.trigger_keyword,
    reply_message: c.reply_message,
    reply_link: c.reply_link,
    status: c.status,
    created_at: c.created_at,
    sent_count: (c as any).dms_sent_count || 0,
  }));

  const canCreateMore = isPro || campaigns.length < effectivePlan.maxCampaigns;

  return (
    <div className="space-y-8">
      {/* Top Greeting & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Creator Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Automate Instagram comments into private DMs, links, and conversions.
          </p>
        </div>

        {isIgConnected && (
          <div>
            {canCreateMore ? (
              <Link
                href="/dashboard/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-xl shadow-rose-500/20 hover:scale-[1.02] transition-all"
              >
                <PlusIcon className="w-4 h-4" />
                Create Campaign
              </Link>
            ) : (
              <Link
                href="/dashboard?upgrade=pro"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 shadow-lg shadow-amber-500/10 transition-all"
              >
                <SparklesIcon className="w-4 h-4" />
                Upgrade to Pro (Unlimited)
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Quotas & Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {/* Card 1: Subscription Tier */}
        <div className="rounded-2xl p-5 bg-slate-900/80 border border-slate-800 shadow-lg backdrop-blur-xl flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Current Plan
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <ZapIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white flex items-center gap-2">
              {effectivePlan.name} Plan
              {isPro && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  PRO
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isPro
                ? '$9/mo • Unlimited campaigns & sends'
                : '1 active campaign • 100 DMs/mo'}
            </p>
          </div>
        </div>

        {/* Card 2: Active Campaigns Usage */}
        <div className="rounded-2xl p-5 bg-slate-900/80 border border-slate-800 shadow-lg backdrop-blur-xl flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Active Campaigns
            </span>
            <div className="w-8 h-8 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/20 flex items-center justify-center text-fuchsia-400">
              <LayersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white">
              {campaigns.length}{' '}
              <span className="text-sm font-normal text-slate-500">
                / {isPro ? 'Unlimited' : effectivePlan.maxCampaigns}
              </span>
            </div>
            {/* Progress bar on free */}
            {!isPro && (
              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    campaigns.length >= effectivePlan.maxCampaigns
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-fuchsia-500 to-rose-500'
                  }`}
                  style={{
                    width: `${Math.min((campaigns.length / effectivePlan.maxCampaigns) * 100, 100)}%`,
                  }}
                />
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1">
              {canCreateMore
                ? `${effectivePlan.maxCampaigns === Infinity ? 'Unlimited' : effectivePlan.maxCampaigns - campaigns.length} campaign slots available`
                : 'Campaign limit reached on Free tier'}
            </p>
          </div>
        </div>

        {/* Card 3: Monthly Sent DMs */}
        <div className="rounded-2xl p-5 bg-slate-900/80 border border-slate-800 shadow-lg backdrop-blur-xl flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              DMs Sent This Month
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <SendIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white">
              {monthlySendsCount}{' '}
              <span className="text-sm font-normal text-slate-500">
                / {isPro ? 'Unlimited' : PLANS.free.maxSendsPerMonth}
              </span>
            </div>
            {/* Progress bar on free */}
            {!isPro && (
              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    monthlySendsCount >= PLANS.free.maxSendsPerMonth
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-rose-500 to-amber-500'
                  }`}
                  style={{
                    width: `${Math.min((monthlySendsCount / PLANS.free.maxSendsPerMonth) * 100, 100)}%`,
                  }}
                />
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1">
              {isPro
                ? 'Unlimited throttled DMs'
                : `${Math.max(0, PLANS.free.maxSendsPerMonth - monthlySendsCount)} DMs remaining this month`}
            </p>
          </div>
        </div>
      </div>

      {/* Upgrade Banner for Free Users */}
      {!isPro && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-fuchsia-950/60 via-purple-950/60 to-rose-950/60 border border-fuchsia-500/30 p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white">
                Scale Your Reach with AutoDM Pro
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              Get unlimited campaigns on all your reels, unlimited monthly automated DMs, and priority rate limit queueing for just <strong className="text-white">$9/month</strong>.
            </p>
          </div>
          <Link
            href="/dashboard?upgrade=pro"
            className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-slate-950 bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 hover:from-amber-200 hover:to-amber-300 shadow-lg shadow-amber-500/20 hover:scale-105 transition-all"
          >
            <ZapIcon className="w-4 h-4 fill-slate-950 text-slate-950" />
            Upgrade to Pro ($9/mo)
          </Link>
        </div>
      )}

      {/* Instagram Connection Status Card */}
      <InstagramConnection initialStatus={initialStatus} expiresAt={expiresAt} />

      {/* Campaigns Management List */}
      <CampaignList
        initialCampaigns={campaignsWithStats}
        isPro={isPro}
        canCreateMore={canCreateMore}
        isIgConnected={isIgConnected}
      />

      {/* Pro Plan Upgrade Modal */}
      {searchParams?.upgrade === 'pro' && !isPro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 p-8 shadow-2xl space-y-6 relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute -top-20 -right-20 w-48 h-48 bg-gradient-to-br from-amber-500/20 via-rose-500/20 to-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 flex items-center justify-center text-slate-950 shadow-xl shadow-amber-500/20">
                <SparklesIcon className="w-6 h-6 text-slate-950" />
              </div>
              <Link
                href="/dashboard"
                className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 transition-colors"
                title="Close"
              >
                <XIcon className="w-5 h-5" />
              </Link>
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <ZapIcon className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                AutoDM Pro Creator
              </div>
              <h2 className="text-2xl font-black text-white">Upgrade to Pro ($9/mo)</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Supercharge your Instagram engagement with unlimited comment automation on all your reels, posts, and product launches.
              </p>
            </div>

            {/* Feature List */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs">
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Unlimited Active Campaigns</strong> (Free tier is limited to 1)</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Unlimited Automated DMs</strong> (Free tier is limited to 100/mo)</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Priority Queue Dispatch</strong> & Advanced Meta Rate Limit Safety</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Automated Post & Reel Resolution</strong> with Instant Link Delivery</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-xl font-semibold text-sm text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 transition-colors"
              >
                Maybe Later
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-slate-950 bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 hover:from-amber-200 hover:to-amber-300 shadow-xl shadow-amber-500/25 hover:scale-105 transition-all"
              >
                <ZapIcon className="w-4 h-4 fill-slate-950 text-slate-950" />
                Continue ($9/mo)
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

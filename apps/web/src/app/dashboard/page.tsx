/* eslint-disable @typescript-eslint/no-explicit-any */
import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, isProActive, PLANS } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import InstagramConnection from './components/InstagramConnection';
import CampaignList, { type CampaignWithStats } from './components/CampaignList';
import { getDashboardUser, getDashboardSubscription, getDashboardIgAccount } from '../../lib/dashboard-queries';
import {
  SparklesIcon,
  SendIcon,
  LayersIcon,
  ZapIcon,
  PlusIcon,
  XIcon,
  CheckCircle2Icon,
} from '../../components/icons';

const MAX_CAMPAIGNS_PER_LOAD = 100;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { upgrade?: string };
}) {
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  const [account, subscription, campaignsRes] = await Promise.all([
    getDashboardIgAccount(user.id),
    getDashboardSubscription(user.id),
    (async () => {
      const cookieStore = await cookies();
      const supabase = createNextServerClient(cookieStore);
      return (supabase as any)
        .from('campaigns')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(MAX_CAMPAIGNS_PER_LOAD);
    })(),
  ]);

  const initialStatus = (account?.connection_status as any) || 'disconnected';
  const expiresAt = account?.token_expires_at || null;
  const isIgConnected = initialStatus === 'connected';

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
      {/* Top Greeting & Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-transparent bg-clip-text bg-ig-gradient flex items-center gap-3">
            <span>Creator Studio</span>
            <span className="w-2.5 h-2.5 rounded-full bg-ig-pink animate-pulse mt-1" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-2">
            Automate Instagram comments into private DMs, links, and leads on 100% autopilot.
          </p>
        </div>

        {isIgConnected && (
          <div>
            {canCreateMore ? (
              <Link
                href="/dashboard/new"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-90 transition-all hover:scale-105 shadow-[0_0_15px_rgba(225,48,108,0.3)]"
              >
                <PlusIcon className="w-5 h-5" />
                <span>Create Campaign</span>
              </Link>
            ) : (
              <Link
                href="/dashboard?upgrade=pro"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-sm text-white bg-white/5 border border-white/10 hover:bg-white/10 backdrop-blur-md transition-all hover:scale-105"
              >
                <SparklesIcon className="w-5 h-5 text-ig-pink" />
                <span>Upgrade for Unlimited Campaigns</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Quotas & Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {/* Card 1: Subscription Tier */}
        <div className="rounded-3xl p-7 bg-white/5 border border-white/10 backdrop-blur-xl shadow-xl flex flex-col justify-between space-y-5 hover:bg-white/10 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">
              Current Plan
            </span>
            <div className="w-10 h-10 rounded-xl bg-ig-yellow/20 border border-ig-yellow/30 flex items-center justify-center text-ig-yellow shadow-sm">
              <ZapIcon className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <span>{effectivePlan.name} Plan</span>
              {isPro && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  PRO
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isPro
                ? '$9/month • Unlimited automations'
                : '1 active campaign • 100 DMs/month'}
            </p>
          </div>
        </div>

        {/* Card 2: Active Campaigns Usage */}
        <div className="rounded-3xl p-7 bg-white/5 border border-white/10 backdrop-blur-xl shadow-xl flex flex-col justify-between space-y-5 hover:bg-white/10 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">
              Active Campaigns
            </span>
            <div className="w-10 h-10 rounded-xl bg-ig-purple/20 border border-ig-purple/30 flex items-center justify-center text-ig-purple shadow-sm">
              <LayersIcon className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {campaigns.length}{' '}
              <span className="text-sm font-normal text-slate-500 font-sans">
                / {isPro ? 'Unlimited' : effectivePlan.maxCampaigns}
              </span>
            </div>
            {!isPro && (
              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    campaigns.length >= effectivePlan.maxCampaigns
                      ? 'bg-ig-orange shadow-[0_0_10px_rgba(247,119,55,0.8)]'
                      : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]'
                  }`}
                  style={{
                    width: `${Math.min((campaigns.length / effectivePlan.maxCampaigns) * 100, 100)}%`,
                  }}
                />
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1.5">
              {canCreateMore
                ? `${isPro ? 'Unlimited slots available' : `${effectivePlan.maxCampaigns - campaigns.length} slot remaining`}`
                : 'Free tier limit reached'}
            </p>
          </div>
        </div>

        {/* Card 3: Monthly DMs Delivered */}
        <div className="rounded-3xl p-7 bg-white/5 border border-white/10 backdrop-blur-xl shadow-xl flex flex-col justify-between space-y-5 hover:bg-white/10 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">
              DMs Sent This Month
            </span>
            <div className="w-10 h-10 rounded-xl bg-ig-pink/20 border border-ig-pink/30 flex items-center justify-center text-ig-pink shadow-sm">
              <SendIcon className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {monthlySendsCount}{' '}
              <span className="text-sm font-normal text-slate-500 font-sans">
                / {isPro ? 'Unlimited' : PLANS.free.maxSendsPerMonth}
              </span>
            </div>
            {!isPro && (
              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    monthlySendsCount >= PLANS.free.maxSendsPerMonth
                      ? 'bg-ig-pink shadow-[0_0_10px_rgba(225,48,108,0.8)]'
                      : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]'
                  }`}
                  style={{
                    width: `${Math.min((monthlySendsCount / PLANS.free.maxSendsPerMonth) * 100, 100)}%`,
                  }}
                />
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1.5">
              {isPro
                ? 'Unlimited automated sends'
                : `${Math.max(0, PLANS.free.maxSendsPerMonth - monthlySendsCount)} sends remaining this month`}
            </p>
          </div>
        </div>
      </div>

      {/* Upgrade Banner for Free Creators */}
      {!isPro && (
        <div className="relative overflow-hidden rounded-3xl bg-white/5 border border-white/10 p-7 sm:p-9 shadow-2xl backdrop-blur-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 hover:border-white/20 transition-all">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-ig-purple rounded-full blur-[80px] opacity-20 pointer-events-none" />
          <div className="space-y-2 max-w-xl relative z-10">
            <div className="flex items-center gap-3">
              <SparklesIcon className="w-6 h-6 text-ig-yellow" />
              <h3 className="text-base font-bold text-white">
                Unlock AutoDM Pro for Unlimited Campaigns & DMs
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Never worry about monthly send limits or campaign caps. Automate all your reels, posts, and product launches for just <strong className="text-white">$9/month</strong>.
            </p>
          </div>
          <Link
            href="/dashboard?upgrade=pro"
            className="shrink-0 relative z-10 inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-90 transition-all hover:scale-105 shadow-[0_0_15px_rgba(131,58,180,0.4)]"
          >
            <ZapIcon className="w-5 h-5 fill-white text-white" />
            <span>Upgrade to Pro ($9/mo)</span>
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

      {/* Pro Upgrade Modal */}
      {searchParams?.upgrade === 'pro' && !isPro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900/90 border border-white/10 p-8 shadow-[0_0_50px_rgba(131,58,180,0.3)] space-y-6 relative overflow-hidden text-left backdrop-blur-2xl">
            <div className="flex items-start justify-between">
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-lg">
                <SparklesIcon className="w-7 h-7 text-white" />
              </div>
              <Link
                href="/dashboard"
                className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 transition-colors"
                title="Close"
              >
                <XIcon className="w-5 h-5" />
              </Link>
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-ig-yellow/20 text-ig-yellow border border-ig-yellow/30 shadow-sm">
                <ZapIcon className="w-3.5 h-3.5 fill-ig-yellow text-ig-yellow" />
                AutoDM Pro Creator
              </div>
              <h2 className="text-3xl font-black text-white tracking-tight">Upgrade to Pro ($9/mo)</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Supercharge your Instagram conversions with unlimited comment automations across all your content.
              </p>
            </div>

            {/* Features Checklist */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs">
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Unlimited Active Campaigns</strong> on all posts & reels</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Unlimited Automated DMs</strong></span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Priority Queue Dispatch</strong> (&lt; 2s delivery)</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Instant Link Delivery</strong> with full Meta safety compliance</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/10">
              <Link
                href="/dashboard"
                className="px-6 py-3 rounded-xl font-bold text-sm text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 transition-colors border border-white/5"
              >
                Maybe Later
              </Link>
              <Link
                href="/dashboard"
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-90 transition-all hover:scale-[1.02] shadow-[0_0_15px_rgba(131,58,180,0.4)]"
              >
                <ZapIcon className="w-4 h-4 fill-white text-white" />
                <span>Continue to Checkout</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

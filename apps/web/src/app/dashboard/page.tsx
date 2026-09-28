import { getEffectivePlan, isProActive, createLogger } from '@AutoDM/shared';
import { createServiceClient, fulfillProSubscription } from '@AutoDM/db';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { headers, cookies } from 'next/headers';
import InstagramConnection, { type ConnectionStatus } from './components/InstagramConnection';
import CampaignList, { type CampaignWithStats } from './components/CampaignList';
import UpgradeButton from '@/components/payments/UpgradeButton';
import CheckoutModal from '@/components/payments/CheckoutModal';
import { getWebRedis, ensureConnected } from '@/lib/redis';
import { resolveFullRegionalPricingBundle } from '@/lib/payments/geo';
import { fetchCashfreeOrder, fetchCashfreeOrderPayments } from '@/lib/payments/cashfree-client';
import { getInstagramProfile } from '@/lib/ig-media';
import { getDynamicPlanConfigs, isUserAdmin } from '@/lib/admin';
import {
  getDashboardUser,
  getDashboardSubscription,
  getDashboardIgAccount,
  getDashboardIgAccounts,
  getDashboardCampaigns,
} from '@/lib/dashboard-queries';
import {
  SparklesIcon,
  SendIcon,
  LayersIcon,
  ZapIcon,
  PlusIcon,
  ShieldIcon,
} from '@/components/icons';

const MAX_CAMPAIGNS_PER_LOAD = 100;

const log = createLogger("Dashboard.PaymentReturn");

function toConnectionStatus(value: string | null | undefined): ConnectionStatus {
  switch (value) {
    case 'connected':
    case 'needs_reconnect':
    case 'expired':
      return value;
    default:
      return 'disconnected';
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ upgrade?: string; payment?: string; order_id?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Instant fallback payment verification upon return from Cashfree (Secure & Idempotent)
  if (resolvedSearchParams?.payment === 'success' || resolvedSearchParams?.order_id) {
    const orderId = resolvedSearchParams.order_id?.trim();

    // Reject missing or unreplaced template tokens (e.g. literal "{order_id}")
    if (orderId && !orderId.includes('{')) {
      let shouldRedirect = false;
      try {
        const expectedPrefix = user.id.slice(0, 8);
        const ownedPattern = new RegExp(`^cf_(?:(pro|max)_)?(mo|yr)_${expectedPrefix}_\\d+$`);

        if (ownedPattern.test(orderId)) {
          const orderData = await fetchCashfreeOrder(orderId);
          const isPaid = orderData?.order_status === 'PAID';
          const customerMatches = orderData?.customer_details?.customer_id === user.id;

          if (isPaid && customerMatches && (Number(orderData?.order_amount) || 0) > 0) {
            let paymentId = String(orderData.cf_order_id || orderId);
            let paymentMethod = 'cashfree';
            const amount = Number(orderData.order_amount) || 0;
            const currency = orderData.order_currency || 'INR';
            const isYearly = /_yr_/.test(orderId);
            const plan = orderId.includes('_max_') ? 'max' : 'pro';

            try {
              const payments = await fetchCashfreeOrderPayments(orderId);
              const successPayment = payments.find((p) => p.payment_status === 'SUCCESS');
              if (successPayment) {
                paymentId = String(successPayment.cf_payment_id || paymentId);
                paymentMethod = String(successPayment.payment_group || paymentMethod);
              }
            } catch {
              // Fallback to order-level identifiers
            }

            const supabaseAdmin = createServiceClient();
            await fulfillProSubscription({
              supabase: supabaseAdmin,
              userId: user.id,
              orderId,
              paymentId,
              provider: 'cashfree',
              amount,
              currency,
              isYearly,
              paymentMethod,
              plan,
            });

            // Invalidate Redis subscription cache so the upgraded status is reflected immediately
            try {
              const redis = getWebRedis();
              if (redis) {
                await ensureConnected(redis);
                await redis.del(`cache:subscription:${user.id}`);
              }
            } catch {
              // Redis cache will naturally expire via TTL
            }

            // Trigger clean redirect to remove ?order_id from URL and reload fresh layout
            shouldRedirect = true;
          }
        }
      } catch (verifyErr) {
        log.error('Instant payment activation error', { err: verifyErr, userId: user.id, orderId });
      }

      if (shouldRedirect) {
        redirect('/dashboard?payment=success');
      }
    }
  }

  const reqHeaders = await headers();
  const cookieStore = await cookies();

  const [account, subscription, campaigns, igProfile, planConfigs, allAccounts] = await Promise.all([
    getDashboardIgAccount(user.id),
    getDashboardSubscription(user.id),
    getDashboardCampaigns(user.id, MAX_CAMPAIGNS_PER_LOAD),
    getInstagramProfile(user.id),
    getDynamicPlanConfigs(),
    getDashboardIgAccounts(user.id),
  ]);

  const proConfig = planConfigs.find((c) => c.id === 'pro') || null;
  const maxConfig = planConfigs.find((c) => c.id === 'max') || null;

  const pricingBundle = resolveFullRegionalPricingBundle(reqHeaders, cookieStore, 'pro', proConfig);
  const maxPricingBundle = resolveFullRegionalPricingBundle(reqHeaders, cookieStore, 'max', maxConfig);
  const regionalPlan = pricingBundle.monthly;

  const PRO_PRICE_MONTHLY = pricingBundle.monthly.displayPrice;
  const PRO_PRICE_YEARLY_MONTHLY = pricingBundle.yearly.displayPrice;
  const PRO_PRICE_YEARLY_SHORT = pricingBundle.yearly.shortPrice;

  const initialStatus = toConnectionStatus(account?.connection_status);
  const expiresAt = account?.token_expires_at || null;
  const isIgConnected = initialStatus === 'connected';

  const isPro = isProActive(subscription);
  const userPlanKey = subscription?.plan === 'max'
    ? 'max'
    : subscription?.plan === 'enterprise'
    ? 'enterprise'
    : isPro
    ? 'pro'
    : 'free';

  const matchingConfig = planConfigs.find((c) => c.id === userPlanKey) || null;
  const effectivePlan = getEffectivePlan(subscription, matchingConfig);
  const isMax = subscription?.plan === 'max' && isPro;

  const campaignsWithStats: CampaignWithStats[] = campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    trigger_type: (c as { trigger_type?: 'post' | 'story' | 'all_stories' | 'story_mention' }).trigger_type,
    trigger_post_id: c.trigger_post_id,
    trigger_post_permalink: c.trigger_post_permalink,
    trigger_post_thumbnail_url: c.trigger_post_thumbnail_url,
    trigger_keyword: c.trigger_keyword,
    match_all_comments: Boolean(c.match_all_comments),
    reply_message: c.reply_message,
    reply_link: c.reply_link,
    status: c.status,
    created_at: c.created_at,
    sent_count: c.dms_sent_count ?? 0,
    leads_count: c.leads_count ?? 0,
    lead_capture_enabled: Boolean(c.lead_capture_enabled),
    // updated_at bumps on every stats sync (each DM batch) + status changes,
    // so it doubles as reviewer-visible "last delivery activity".
    updated_at: c.updated_at ?? c.created_at,
  }));

  const monthlySendsCount = subscription?.dms_sent_this_month || 0;
  const canCreateMore = isMax || effectivePlan.maxCampaigns === null || campaigns.length < effectivePlan.maxCampaigns;

  return (
    <div className="space-y-7 animate-fade-in">

      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
              Creator Studio
            </h1>
            {isPro ? (
              <span className={`badge ${isMax ? 'bg-violet-600' : 'bg-brand-600'} text-white text-[10px] font-bold tracking-wider uppercase`}>
                {effectivePlan.id === 'max' ? 'MAX' : effectivePlan.id === 'enterprise' ? 'ENTERPRISE' : 'PRO'}
              </span>
            ) : (
              <span className="badge bg-surface-100 text-surface-600 border border-surface-200 text-[10px] font-semibold">
                Starter
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-surface-500 mt-1">
            Automate Instagram comments into direct messages, links, and customer sales.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isUserAdmin(user.email) && (
            <Link
              href="/admin"
              className="btn-secondary px-3.5 py-2 text-xs font-bold border-brand-200 text-brand-700 bg-brand-50/70 hover:bg-brand-100/70 flex items-center gap-1.5 transition-all shadow-xs whitespace-nowrap"
            >
              <ShieldIcon className="w-3.5 h-3.5 text-brand-600" />
              <span>Admin Mission Control</span>
            </Link>
          )}

          {isIgConnected && (
            <div>
              {canCreateMore ? (
                <Link
                  href="/dashboard/new"
                  className="btn-brand px-5 py-2.5 text-xs sm:text-sm font-bold shadow-brand-md"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>New Automation</span>
                </Link>
              ) : (
                <UpgradeButton
                  variant="outline"
                  pricingBundle={pricingBundle}
                  maxPricingBundle={maxPricingBundle}
                  displayPrice={PRO_PRICE_YEARLY_MONTHLY}
                  shortPrice={PRO_PRICE_YEARLY_SHORT}
                  isIndia={regionalPlan.isIndia}
                  currency={regionalPlan.currency}
                  symbol={regionalPlan.symbol}
                  amount={pricingBundle.yearly.amount}
                  label="Upgrade for More Automations"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Stat Cards ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">

        {/* Card 1: Plan */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">Current Tier</span>
            <div className={`w-9 h-9 rounded-xl ${isMax ? 'bg-violet-50 text-violet-600' : 'bg-brand-50 text-brand-600'} flex items-center justify-center shadow-xs`}>
              <ZapIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900">{effectivePlan.name}</div>
            <p className="text-xs text-surface-500 mt-1">
              {isMax
                ? 'Unlimited Automations & DMs · Active'
                : effectivePlan.id === 'enterprise'
                ? 'Custom Enterprise Quotas · Active'
                : isPro
                ? `${PRO_PRICE_MONTHLY} · Unlimited Automations & DMs`
                : `${effectivePlan.maxCampaigns ? `${effectivePlan.maxCampaigns} Automations` : 'Unlimited Automations'} · ${effectivePlan.maxSendsPerMonth ? `${effectivePlan.maxSendsPerMonth.toLocaleString()} DMs/mo` : 'Unlimited DMs'}`}
            </p>
          </div>
        </div>

        {/* Card 2: Automations */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">Active Automations</span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center text-accent-violet shadow-xs">
              <LayersIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {campaigns.length}
              <span className="text-sm font-normal text-surface-400 font-sans ml-1">
                / {effectivePlan.maxCampaigns === null ? 'Unlimited' : effectivePlan.maxCampaigns.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-surface-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  effectivePlan.maxCampaigns !== null && campaigns.length >= effectivePlan.maxCampaigns
                    ? 'bg-rose-500'
                    : 'bg-brand-500'
                }`}
                style={{
                  width:
                    effectivePlan.maxCampaigns === null
                      ? '15%'
                      : `${Math.min((campaigns.length / effectivePlan.maxCampaigns) * 100, 100)}%`,
                }}
              />
            </div>
            <p className="text-xs text-surface-500 mt-2">
              {effectivePlan.maxCampaigns === null
                ? 'Unlimited active automations'
                : canCreateMore
                ? `${(effectivePlan.maxCampaigns - campaigns.length).toLocaleString()} slot${effectivePlan.maxCampaigns - campaigns.length === 1 ? '' : 's'} remaining`
                : `${effectivePlan.name} limit reached`}
            </p>
          </div>
        </div>

        {/* Card 3: DMs */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">DMs This Month</span>
            <div className="w-9 h-9 rounded-xl bg-pink-50 flex items-center justify-center text-accent-pink shadow-xs">
              <SendIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {monthlySendsCount.toLocaleString()}
              <span className="text-sm font-normal text-surface-400 font-sans ml-1">
                / {effectivePlan.maxSendsPerMonth === null ? 'Unlimited' : effectivePlan.maxSendsPerMonth.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-surface-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  effectivePlan.maxSendsPerMonth !== null && monthlySendsCount >= effectivePlan.maxSendsPerMonth
                    ? 'bg-rose-500'
                    : isPro
                    ? 'bg-brand-500'
                    : 'bg-accent-pink'
                }`}
                style={{
                  width:
                    effectivePlan.maxSendsPerMonth === null
                      ? '10%'
                      : `${Math.min((monthlySendsCount / effectivePlan.maxSendsPerMonth) * 100, 100)}%`,
                }}
              />
            </div>
            <p className="text-xs text-surface-500 mt-2">
              {effectivePlan.maxSendsPerMonth === null
                ? 'Unlimited direct message sends'
                : `${Math.max(0, effectivePlan.maxSendsPerMonth - monthlySendsCount).toLocaleString()} sends remaining this month`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Upgrade Banner ──────────────────────────────────────── */}
      {!isMax && (
        <div className="glass-card p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-l-2 border-l-brand-500">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center text-white">
                <SparklesIcon className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-surface-900 flex items-center gap-2 flex-wrap">
                <span>{isPro ? 'Upgrade to Drop Autopilot Max — Unlimited Everything' : 'Unlock Drop Autopilot Pro or Max — Scale Automations'}</span>
                <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold whitespace-nowrap">
                  SAVE {pricingBundle.discountPercent}% YEARLY
                </span>
              </h3>
            </div>
            <p className="text-xs text-surface-600 leading-relaxed">
              {isPro
                ? 'Remove all automation caps and monthly DM quotas. Automate every single post and reel with Max.'
                : `Scale your comment sales 24/7 on autopilot starting at just ${pricingBundle.yearly.displayPrice} with annual billing (or ${pricingBundle.monthly.displayPrice} billed monthly).`}
            </p>
          </div>
          <div className="shrink-0">
            <UpgradeButton
              variant="gradient"
              pricingBundle={pricingBundle}
              maxPricingBundle={maxPricingBundle}
              initialPlan={isPro ? 'max' : 'pro'}
              displayPrice={isPro ? maxPricingBundle.yearly.displayPrice : PRO_PRICE_YEARLY_MONTHLY}
              shortPrice={isPro ? maxPricingBundle.yearly.shortPrice : PRO_PRICE_YEARLY_SHORT}
              isIndia={regionalPlan.isIndia}
              currency={regionalPlan.currency}
              symbol={regionalPlan.symbol}
              amount={isPro ? maxPricingBundle.yearly.amount : pricingBundle.yearly.amount}
              label={isPro ? 'Upgrade to Max' : 'Upgrade Plan'}
            />
          </div>
        </div>
      )}

      {/* ── Instagram Connection ────────────────────────────────── */}
      <InstagramConnection
        initialStatus={initialStatus}
        expiresAt={expiresAt}
        profile={igProfile}
        accounts={allAccounts.map((a) => ({
          id: a.id,
          username: a.username,
          connection_status: a.connection_status,
          token_expires_at: a.token_expires_at,
        }))}
        activeAccountId={account?.id}
        maxIgAccounts={effectivePlan.maxIgAccounts}
        planName={effectivePlan.name}
      />

      {/* ── Automations List ─────────────────────────────────────── */}
      <CampaignList
        initialCampaigns={campaignsWithStats}
        canCreateMore={canCreateMore}
        isIgConnected={isIgConnected}
      />

      {/* ── Query-param Checkout Modal ──────────────────────────── */}
      {resolvedSearchParams?.upgrade && !isMax && (
        <CheckoutModal
          isOpen={true}
          pricingBundle={pricingBundle}
          maxPricingBundle={maxPricingBundle}
          initialPlan={resolvedSearchParams.upgrade === 'max' ? 'max' : 'pro'}
          displayPrice={PRO_PRICE_YEARLY_MONTHLY}
          shortPrice={PRO_PRICE_YEARLY_SHORT}
          isIndia={regionalPlan.isIndia}
          currency={regionalPlan.currency}
          symbol={regionalPlan.symbol}
          amount={pricingBundle.yearly.amount}
        />
      )}
    </div>
  );
}

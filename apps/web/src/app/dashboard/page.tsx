import { getEffectivePlan, isProActive, PLANS, createLogger } from '@AutoDM/shared';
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
import { fetchCashfreePaymentLink, fetchCashfreeOrder } from '@/lib/payments/cashfree-client';
import { getInstagramProfile } from '@/lib/ig-media';
import {
  getDashboardUser,
  getDashboardSubscription,
  getDashboardIgAccount,
  getDashboardCampaigns,
} from '@/lib/dashboard-queries';
import {
  SparklesIcon,
  SendIcon,
  LayersIcon,
  ZapIcon,
  PlusIcon,
} from '@/components/icons';

const MAX_CAMPAIGNS_PER_LOAD = 100;
const FREE_PLAN_SUMMARY = `${PLANS.free.maxCampaigns} active campaign • ${PLANS.free.maxSendsPerMonth} DMs/month`;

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
  searchParams?: Promise<{ upgrade?: string; payment?: string; link_id?: string; order_id?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Instant fallback payment verification upon return from Cashfree (Secure & Idempotent)
  if (resolvedSearchParams?.payment === 'success' || resolvedSearchParams?.link_id || resolvedSearchParams?.order_id) {
    const linkId = resolvedSearchParams.link_id;
    const orderId = resolvedSearchParams.order_id;
    const targetId = linkId || orderId;

    // Reject unreplaced template tokens (e.g. literal "{link_id}")
    if (targetId && !targetId.includes('{')) {
      let shouldRedirect = false;
      try {
        let isPaid = false;
        let amount = 0;
        let currency = 'INR';
        let verifiedCustomerId: string | null = null;
        let verifiedPaymentId = targetId;

        if (linkId) {
          const linkData = await fetchCashfreePaymentLink(linkId);
          if (linkData?.link_status === 'PAID') {
            // Exact binding: only fulfill when Cashfree confirms OUR user.id.
            verifiedCustomerId = linkData?.customer_details?.customer_id || null;
            if (verifiedCustomerId && verifiedCustomerId !== user.id) {
              verifiedCustomerId = null;
              isPaid = false;
            } else {
              isPaid = true;
              amount = Number(linkData.link_amount_paid || linkData.link_amount || 0);
              currency = linkData.link_currency || 'INR';
            }
          }
        } else if (orderId) {
          const payments = await fetchCashfreeOrder(orderId);
          if (Array.isArray(payments)) {
            const successPayment = payments.find(
              (p: { payment_status?: string; cf_payment_id?: string | number; payment_amount?: number | string; payment_currency?: string }) =>
                p.payment_status === 'SUCCESS'
            );
            if (successPayment) {
              isPaid = true;
              verifiedPaymentId = String(successPayment.cf_payment_id || targetId);
              amount = Number(successPayment.payment_amount) || 0;
              currency = successPayment.payment_currency || 'INR';
              // Order IDs are `cf_{mo|yr}_{prefix}_{ts}` — exact prefix match only.
              if (orderId && new RegExp(`^cf_(mo|yr)_${user.id.slice(0, 8)}_\\d+$`).test(orderId)) {
                verifiedCustomerId = user.id;
              }
            }
          }
        }

        // CRITICAL IDOR & OWNERSHIP PROTECTION:
        // Target ID prefix must strictly match our user ID prefix AND
        // if Cashfree returns customer_id, it must match user.id exactly.
        const expectedPrefix = user.id.slice(0, 8);
        const idMatches =
          (linkId && new RegExp(`^cf_(mo|yr)_${expectedPrefix}_\\d+$`).test(linkId)) ||
          (orderId && new RegExp(`^cf_(mo|yr)_${expectedPrefix}_\\d+$`).test(orderId));
        const customerMatches = verifiedCustomerId ? verifiedCustomerId === user.id : true;
        const isOwner = Boolean(idMatches) && customerMatches;

        // Billing cycle is authoritative from order ID prefix set by our server at checkout
        const isYearly = /^cf_yr_/.test(targetId);

        if (isPaid && isOwner) {
          const supabaseAdmin = createServiceClient();
          await fulfillProSubscription({
            supabase: supabaseAdmin,
            userId: user.id,
            orderId: targetId,
            paymentId: verifiedPaymentId,
            provider: 'cashfree',
            amount,
            currency,
            isYearly,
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

          // Trigger a clean redirect so the layout and page re-render with the updated Pro subscription immediately
          shouldRedirect = true;
        }
      } catch (verifyErr) {
        log.error('Instant payment activation error', { err: verifyErr, userId: user.id });
      }

      if (shouldRedirect) {
        redirect('/dashboard?payment=success');
      }
    }
  }

  const reqHeaders = await headers();
  const cookieStore = await cookies();
  const pricingBundle = resolveFullRegionalPricingBundle(reqHeaders, cookieStore);
  const regionalPlan = pricingBundle.monthly;

  const PRO_PRICE_MONTHLY = pricingBundle.monthly.displayPrice;
  const PRO_PRICE_YEARLY_MONTHLY = pricingBundle.yearly.displayPrice;
  const PRO_PRICE_YEARLY_SHORT = pricingBundle.yearly.shortPrice;

  const [account, subscription, campaigns, igProfile] = await Promise.all([
    getDashboardIgAccount(user.id),
    getDashboardSubscription(user.id),
    getDashboardCampaigns(user.id, MAX_CAMPAIGNS_PER_LOAD),
    getInstagramProfile(user.id),
  ]);

  const initialStatus = toConnectionStatus(account?.connection_status);
  const expiresAt = account?.token_expires_at || null;
  const isIgConnected = initialStatus === 'connected';

  const effectivePlan = getEffectivePlan(subscription);
  const isPro = isProActive(subscription);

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
    sent_count: c.dms_sent_count ?? 0,
    // updated_at bumps on every stats sync (each DM batch) + status changes,
    // so it doubles as reviewer-visible "last delivery activity".
    updated_at: c.updated_at ?? c.created_at,
  }));

  const monthlySendsCount = subscription?.dms_sent_this_month || 0;
  const canCreateMore = isPro || campaigns.length < effectivePlan.maxCampaigns;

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
              <span className="badge bg-brand-600 text-white text-[10px] font-bold tracking-wider uppercase">
                {effectivePlan.id === 'enterprise' ? 'ENTERPRISE' : 'PRO'}
              </span>
            ) : (
              <span className="badge bg-surface-100 text-surface-600 border border-surface-200 text-[10px] font-semibold">
                Free Plan
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-surface-500 mt-1">
            Automate Instagram comments into direct messages, links, and customer sales.
          </p>
        </div>

        {isIgConnected && (
          <div>
            {canCreateMore ? (
              <Link
                href="/dashboard/new"
                className="btn-brand px-5 py-2.5 text-xs sm:text-sm font-bold shadow-brand-md"
              >
                <PlusIcon className="w-4 h-4" />
                <span>New Campaign</span>
              </Link>
            ) : (
              <UpgradeButton
                variant="outline"
                pricingBundle={pricingBundle}
                displayPrice={PRO_PRICE_YEARLY_MONTHLY}
                shortPrice={PRO_PRICE_YEARLY_SHORT}
                isIndia={regionalPlan.isIndia}
                currency={regionalPlan.currency}
                symbol={regionalPlan.symbol}
                amount={pricingBundle.yearly.amount}
                label="Upgrade for Unlimited Campaigns"
              />
            )}
          </div>
        )}
      </div>

      {/* ── Stat Cards ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">

        {/* Card 1: Plan */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">Current Tier</span>
            <div className="w-9 h-9 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600 shadow-xs">
              <ZapIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900">{effectivePlan.name}</div>
            <p className="text-xs text-surface-500 mt-1">
              {isPro
                ? effectivePlan.id === 'enterprise'
                  ? 'Custom Enterprise Quotas · Active'
                  : `${PRO_PRICE_MONTHLY} · High-scale automations`
                : FREE_PLAN_SUMMARY}
            </p>
          </div>
        </div>

        {/* Card 2: Campaigns */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">Active Campaigns</span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center text-accent-violet shadow-xs">
              <LayersIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {campaigns.length}
              <span className="text-sm font-normal text-surface-400 font-sans ml-1">
                / {effectivePlan.maxCampaigns.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-surface-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  campaigns.length >= effectivePlan.maxCampaigns
                    ? 'bg-rose-500'
                    : 'bg-brand-500'
                }`}
                style={{ width: `${Math.min((campaigns.length / effectivePlan.maxCampaigns) * 100, 100)}%` }}
              />
            </div>
            <p className="text-xs text-surface-500 mt-2">
              {canCreateMore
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
                / {effectivePlan.maxSendsPerMonth.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-surface-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  monthlySendsCount >= effectivePlan.maxSendsPerMonth
                    ? 'bg-rose-500'
                    : isPro
                    ? 'bg-brand-500'
                    : 'bg-accent-pink'
                }`}
                style={{ width: `${Math.min((monthlySendsCount / effectivePlan.maxSendsPerMonth) * 100, 100)}%` }}
              />
            </div>
            <p className="text-xs text-surface-500 mt-2">
              {`${Math.max(0, effectivePlan.maxSendsPerMonth - monthlySendsCount).toLocaleString()} sends remaining this month`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Upgrade Banner ──────────────────────────────────────── */}
      {!isPro && (
        <div className="glass-card p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-l-2 border-l-brand-500">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center text-white">
                <SparklesIcon className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-surface-900 flex items-center gap-2">
                <span>Unlock Drop Autopilot Pro — Unlimited Automations</span>
                <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                  SAVE {pricingBundle.discountPercent}% YEARLY
                </span>
              </h3>
            </div>
            <p className="text-xs text-surface-600 leading-relaxed">
              Never worry about monthly limits or campaign caps. Scale your sales 24/7 on autopilot for just{' '}
              <strong className="text-emerald-700">{pricingBundle.yearly.displayPrice}</strong> with annual billing (or{' '}
              <strong className="text-surface-900">{pricingBundle.monthly.displayPrice}</strong> billed monthly).
            </p>
          </div>
          <div className="shrink-0">
            <UpgradeButton
              variant="gradient"
              pricingBundle={pricingBundle}
              displayPrice={PRO_PRICE_YEARLY_MONTHLY}
              shortPrice={PRO_PRICE_YEARLY_SHORT}
              isIndia={regionalPlan.isIndia}
              currency={regionalPlan.currency}
              symbol={regionalPlan.symbol}
              amount={pricingBundle.yearly.amount}
            />
          </div>
        </div>
      )}

      {/* ── Instagram Connection ────────────────────────────────── */}
      <InstagramConnection
        initialStatus={initialStatus}
        expiresAt={expiresAt}
        profile={igProfile}
      />

      {/* ── Campaigns List ──────────────────────────────────────── */}
      <CampaignList
        initialCampaigns={campaignsWithStats}
        canCreateMore={canCreateMore}
        isIgConnected={isIgConnected}
      />

      {/* ── Query-param Checkout Modal ──────────────────────────── */}
      {resolvedSearchParams?.upgrade === 'pro' && !isPro && (
        <CheckoutModal
          isOpen={true}
          pricingBundle={pricingBundle}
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

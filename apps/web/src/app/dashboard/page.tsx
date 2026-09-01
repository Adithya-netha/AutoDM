import { getEffectivePlan, isProActive, PLANS } from '@AutoDM/shared';
import { createServiceClient } from '@AutoDM/db';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { headers, cookies } from 'next/headers';
import InstagramConnection, { type ConnectionStatus } from './components/InstagramConnection';
import CampaignList, { type CampaignWithStats } from './components/CampaignList';
import UpgradeButton from '../../components/payments/UpgradeButton';
import CheckoutModal from '../../components/payments/CheckoutModal';
import { getWebRedis, ensureConnected } from '../../lib/redis';
import { resolveRegionalPricing } from '../../lib/payments/geo';
import { fetchCashfreePaymentLink, fetchCashfreeOrder } from '../../lib/payments/cashfree-client';
import {
  getDashboardUser,
  getDashboardSubscription,
  getDashboardIgAccount,
  getDashboardCampaigns,
} from '../../lib/dashboard-queries';
import {
  SparklesIcon,
  SendIcon,
  LayersIcon,
  ZapIcon,
  PlusIcon,
} from '../../components/icons';

const MAX_CAMPAIGNS_PER_LOAD = 100;
const FREE_PLAN_SUMMARY = `${PLANS.free.maxCampaigns} active campaign • ${PLANS.free.maxSendsPerMonth} DMs/month`;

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
        let amount: number = PLANS.pro.priceInrMonthly;
        let currency = 'INR';
        let verifiedCustomerId: string | null = null;
        let verifiedPaymentId = targetId;

        if (linkId) {
          const linkData = await fetchCashfreePaymentLink(linkId);
          if (linkData?.link_status === 'PAID') {
            verifiedCustomerId = linkData?.customer_details?.customer_id || null;
            isPaid = true;
            amount = linkData.link_amount_paid || linkData.link_amount || PLANS.pro.priceInrMonthly;
            currency = linkData.link_currency || 'INR';
          }
        } else if (orderId) {
          const payments = await fetchCashfreeOrder(orderId);
          if (Array.isArray(payments)) {
            const successPayment = payments.find((p: any) => p.payment_status === 'SUCCESS');
            if (successPayment) {
              isPaid = true;
              verifiedPaymentId = String(successPayment.cf_payment_id || targetId);
              amount = Number(successPayment.payment_amount) || PLANS.pro.priceInrMonthly;
              currency = successPayment.payment_currency || 'INR';
              if (orderId.includes(user.id.slice(0, 8))) {
                verifiedCustomerId = user.id;
              }
            }
          }
        }

        // CRITICAL IDOR PROTECTION: Ensure the payment strictly belongs to the authenticated user
        const isOwner =
          verifiedCustomerId === user.id ||
          (linkId && linkId.includes(user.id.slice(0, 8))) ||
          (orderId && orderId.includes(user.id.slice(0, 8)));

        if (isPaid && isOwner) {
          const supabaseAdmin = createServiceClient();

          // Idempotency: Check if this payment/order was already fulfilled (prevents renewal duplication on refresh)
          const { data: existingTx } = await supabaseAdmin
            .from('payment_transactions')
            .select('id')
            .eq('order_id', targetId)
            .maybeSingle();

          if (!existingTx) {
            const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

            // Record webhook event to coordinate with background queue worker
            await supabaseAdmin.from('webhook_events').insert({
              external_id: verifiedPaymentId,
              source: 'cashfree',
              received_at: new Date().toISOString(),
              processed_at: new Date().toISOString(),
            });

            await supabaseAdmin
              .from('subscriptions')
              .upsert({
                user_id: user.id,
                plan: 'pro',
                status: 'active',
                payment_provider: 'cashfree',
                provider_order_id: targetId,
                provider_payment_id: verifiedPaymentId,
                renews_at: renewsAt,
                last_payment_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id' });

            // Record transaction receipt
            await supabaseAdmin.from('payment_transactions').insert({
              user_id: user.id,
              provider: 'cashfree',
              payment_id: verifiedPaymentId,
              order_id: targetId,
              amount,
              currency,
              status: 'success',
            });

            // Evict Redis subscription cache for immediate effect across sending workers
            const redis = getWebRedis();
            if (redis) {
              await ensureConnected(redis);
              await redis.del(`cache:subscription:${user.id}`);
            }
          }

          // Trigger a clean redirect so the layout and page re-render with the updated Pro subscription immediately
          shouldRedirect = true;
        }
      } catch (verifyErr) {
        console.error('Instant payment activation error:', verifyErr);
      }

      if (shouldRedirect) {
        redirect('/dashboard?payment=success');
      }
    }
  }

  const reqHeaders = await headers();
  const cookieStore = await cookies();
  const regionalPlan = resolveRegionalPricing(reqHeaders, cookieStore);

  const PRO_PRICE_MONTHLY = regionalPlan.displayPrice;
  const PRO_PRICE_SHORT = regionalPlan.shortPrice;

  const [account, subscription, campaigns] = await Promise.all([
    getDashboardIgAccount(user.id),
    getDashboardSubscription(user.id),
    getDashboardCampaigns(user.id, MAX_CAMPAIGNS_PER_LOAD),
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
  }));

  const monthlySendsCount = subscription?.dms_sent_this_month || 0;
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
              <UpgradeButton
                variant="outline"
                displayPrice={PRO_PRICE_MONTHLY}
                shortPrice={PRO_PRICE_SHORT}
                isIndia={regionalPlan.isIndia}
                currency={regionalPlan.currency}
                symbol={regionalPlan.symbol}
                amount={regionalPlan.amount}
                label="Upgrade for Unlimited Campaigns"
              />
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
                ? `${PRO_PRICE_MONTHLY} • Unlimited automations`
                : FREE_PLAN_SUMMARY}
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
              Never worry about monthly send limits or campaign caps. Automate all your reels, posts, and product launches for just <strong className="text-white">{PRO_PRICE_MONTHLY}</strong>.
            </p>
          </div>
          <UpgradeButton
            variant="gradient"
            displayPrice={PRO_PRICE_MONTHLY}
            shortPrice={PRO_PRICE_SHORT}
            isIndia={regionalPlan.isIndia}
            currency={regionalPlan.currency}
            symbol={regionalPlan.symbol}
            amount={regionalPlan.amount}
          />
        </div>
      )}

      {/* Instagram Connection Status Card */}
      <InstagramConnection initialStatus={initialStatus} expiresAt={expiresAt} />

      {/* Campaigns Management List */}
      <CampaignList
        initialCampaigns={campaignsWithStats}
        canCreateMore={canCreateMore}
        isIgConnected={isIgConnected}
      />

      {/* Query-param triggered Checkout Modal */}
      {resolvedSearchParams?.upgrade === 'pro' && !isPro && (
        <CheckoutModal
          isOpen={true}
          displayPrice={PRO_PRICE_MONTHLY}
          shortPrice={PRO_PRICE_SHORT}
          isIndia={regionalPlan.isIndia}
          currency={regionalPlan.currency}
          symbol={regionalPlan.symbol}
          amount={regionalPlan.amount}
        />
      )}
    </div>
  );
}

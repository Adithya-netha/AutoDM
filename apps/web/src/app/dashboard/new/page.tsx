import { getEffectivePlan, isProActive, type MediaItem, createLogger } from '@AutoDM/shared';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import CampaignBuilder from './components/CampaignBuilder';
import { fetchRecentMedia } from '@/lib/ig-media';
import { getDynamicPlanConfigs } from '@/lib/admin';
import {
  getDashboardUser,
  getDashboardSubscription,
  getDashboardIgAccount,
  getDashboardIgAccounts,
  getDashboardCampaignCount,
  getDashboardCampaigns,
} from '@/lib/dashboard-queries';
import {
  ArrowRightIcon,
  SparklesIcon,
  InstagramIcon,
  AlertTriangleIcon,
} from '@/components/icons';

import { resolveRegionalPricing } from '@/lib/payments/geo';
import { cookies, headers } from 'next/headers';

const INITIAL_MEDIA_LIMIT = 24;

const log = createLogger('Dashboard.NewCampaign');

export default async function NewCampaignPage() {
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  const reqHeaders = await headers();
  const cookieStore = await cookies();
  const regionalPlan = resolveRegionalPricing(reqHeaders, cookieStore);

  const [subscription, igAccount, currentCount, planConfigs, userCampaigns, allAccounts] = await Promise.all([
    getDashboardSubscription(user.id),
    getDashboardIgAccount(user.id),
    getDashboardCampaignCount(user.id),
    getDynamicPlanConfigs(),
    getDashboardCampaigns(user.id, 200),
    getDashboardIgAccounts(user.id),
  ]);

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

  if (!igAccount || igAccount.connection_status !== 'connected') {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-6 animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-surface-100 border border-surface-200 flex items-center justify-center mx-auto shadow-xs text-surface-500">
          <InstagramIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-surface-900">Instagram Account Required</h1>
          <p className="text-xs sm:text-sm text-surface-500 leading-relaxed">
            Please connect your Instagram Professional (Creator or Business) account before creating DM automations.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="btn-brand px-6 py-2.5 text-xs sm:text-sm font-bold mx-auto shadow-brand-md"
        >
          <span>Connect Instagram on Dashboard</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const isUnlimited = effectivePlan.maxCampaigns === null;
  const isLimitReached = !isUnlimited && currentCount >= (effectivePlan.maxCampaigns ?? 0);

  if (isLimitReached) {
    const isFree = !isPro;
    const upgradeTarget = isFree ? "pro" : "max";
    const upgradeLabel = isFree ? `Upgrade to Pro · ${regionalPlan.shortPrice}` : "Upgrade to Max (Unlimited)";

    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-6 animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600 shadow-xs">
          <AlertTriangleIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-surface-900">Automation Limit Reached</h1>
          <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">
            The <strong>{effectivePlan.name} plan</strong> includes <strong>{effectivePlan.maxCampaigns} automation{effectivePlan.maxCampaigns === 1 ? '' : 's'}</strong>. You currently have {currentCount} automation{currentCount === 1 ? '' : 's'}.
          </p>
          <p className="text-xs text-surface-500">
            {isFree
              ? "Upgrade to Pro for 12 automations and 100,005 monthly DMs, or Max for unlimited automations."
              : "Upgrade to Max for unlimited automations across all your posts, reels, and product drops."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 px-4 sm:px-0">
          <Link
            href="/dashboard"
            className="btn-secondary px-5 py-2.5 text-xs font-bold text-center"
          >
            Back to Dashboard
          </Link>
          <Link
            href={`/dashboard?upgrade=${upgradeTarget}`}
            className="btn-brand px-5 py-2.5 text-xs font-bold shadow-brand-md text-center"
          >
            <SparklesIcon className="w-4 h-4" />
            <span>{upgradeLabel}</span>
          </Link>
        </div>
      </div>
    );
  }

  let initialMedia: MediaItem[] = [];
  try {
    const mediaResult = await fetchRecentMedia(user.id, INITIAL_MEDIA_LIMIT);
    if (mediaResult.media) {
      initialMedia = mediaResult.media;
    }
  } catch (err) {
    log.warn('Server-side media pre-fetch skipped, client will load', { err });
  }

  const existingCampaignsByPostId: Record<string, { id: string; name: string }> = {};
  for (const c of userCampaigns || []) {
    existingCampaignsByPostId[c.trigger_post_id] = { id: c.id, name: c.name };
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-surface-200/80">
        <div>
          <div className="flex items-center gap-2 text-xs text-surface-400 mb-1">
            <Link href="/dashboard" className="hover:text-brand-600 transition-colors">
              Studio
            </Link>
            <span>/</span>
            <span className="text-surface-700 font-semibold">New Automation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">Create Comment Automation</h1>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-xs font-semibold text-emerald-700 w-fit shadow-xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          Meta Graph API Connected
        </div>
      </div>

      <CampaignBuilder
        initialMedia={initialMedia}
        existingCampaignsByPostId={existingCampaignsByPostId}
        accounts={allAccounts.map((a) => ({ id: a.id, username: a.username }))}
        activeAccountId={igAccount.id}
      />
    </div>
  );
}

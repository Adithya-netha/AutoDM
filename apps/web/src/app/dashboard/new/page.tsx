import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, isProActive, type MediaItem } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import CampaignBuilder from './components/CampaignBuilder';
import { fetchRecentMedia } from '../../../lib/ig-media';
import {
  ArrowRightIcon,
  SparklesIcon,
  InstagramIcon,
  AlertTriangleIcon,
} from '../../../components/icons';

export default async function NewCampaignPage() {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [subRes, campaignsCountRes, igAccountRes] = await Promise.all([
    (supabase as any).from('subscriptions').select('plan, status').eq('user_id', user.id).maybeSingle(),
    (supabase as any).from('campaigns').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    (supabase as any)
      .from('instagram_accounts')
      .select('id, ig_business_account_id, connection_status')
      .eq('user_id', user.id)
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const effectivePlan = getEffectivePlan(subRes.data);
  const isPro = isProActive(subRes.data);
  const currentCount = campaignsCountRes.count || 0;
  const igAccount = igAccountRes.data as { id: string; ig_business_account_id: string; connection_status: string } | null;

  if (!igAccount || igAccount.connection_status !== 'connected') {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#111] border border-[#222] flex items-center justify-center text-white mx-auto">
          <InstagramIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-white">Instagram Account Required</h1>
          <p className="text-sm text-slate-400">
            Please connect your Instagram Professional (Creator or Business) account before creating DM campaigns.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-sm text-black bg-white hover:bg-slate-200 transition-colors"
        >
          <span>Connect Instagram on Dashboard</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (!isPro && currentCount >= effectivePlan.maxCampaigns) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#111] border border-[#333] flex items-center justify-center text-amber-400 mx-auto">
          <AlertTriangleIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-white">Campaign Limit Reached</h1>
          <p className="text-sm text-slate-300">
            The <strong>Free plan</strong> includes <strong>1 active campaign</strong>. You currently have {currentCount} active campaign.
          </p>
          <p className="text-xs text-slate-400">
            Upgrade to AutoDM Pro to unlock unlimited campaigns for all your posts, reels, and product launches.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="px-5 py-2.5 rounded-xl font-medium text-xs text-slate-300 hover:text-white bg-[#111] border border-[#222] transition-colors"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/dashboard?upgrade=pro"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-xs text-black bg-white hover:bg-slate-200 transition-colors"
          >
            <SparklesIcon className="w-4 h-4 text-slate-950" />
            <span>Upgrade to Pro ($9/mo)</span>
          </Link>
        </div>
      </div>
    );
  }

  let initialMedia: MediaItem[] = [];
  try {
    const mediaResult = await fetchRecentMedia(user.id, 24);
    if (mediaResult.media) {
      initialMedia = mediaResult.media;
    }
  } catch (err) {
    console.error('Server-side media pre-fetch note:', err);
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-850 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-200">New Campaign</span>
          </div>
          <h1 className="text-2xl font-semibold text-white">Create Comment Automation</h1>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Meta Graph API Connected</span>
        </div>
      </div>

      <CampaignBuilder initialMedia={initialMedia} igAccountId={igAccount.id} />
    </div>
  );
}

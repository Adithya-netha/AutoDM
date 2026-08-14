import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { getEffectivePlan, isProActive, createInstagramClient, type MediaItem } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import CampaignBuilder from './components/CampaignBuilder';
import { ArrowRightIcon, SparklesIcon, InstagramIcon, AlertTriangleIcon } from '../../../components/icons';

export default async function NewCampaignPage() {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch IG account, subscription, and existing campaigns count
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

  // 1. Check if Instagram is connected
  if (!igAccount || igAccount.connection_status !== 'connected') {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white mx-auto shadow-xl shadow-rose-500/20">
          <InstagramIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-white">Instagram Account Required</h1>
          <p className="text-sm text-slate-400">
            You must connect an active Instagram Professional (Business or Creator) account before you can create DM campaigns.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-xl shadow-rose-500/20 transition-all"
        >
          <span>Connect Instagram on Dashboard</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  // 2. Check if Free tier creator has reached the 1 campaign limit
  if (!isPro && currentCount >= effectivePlan.maxCampaigns) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto shadow-xl shadow-amber-500/10">
          <AlertTriangleIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-white">Campaign Limit Reached</h1>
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
            className="px-5 py-2.5 rounded-xl font-semibold text-sm text-slate-300 hover:text-white bg-slate-900 border border-slate-800 transition-colors"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/dashboard?upgrade=pro"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-slate-950 bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 shadow-xl shadow-amber-500/20 transition-all"
          >
            <SparklesIcon className="w-4 h-4 text-slate-950" />
            Upgrade to Pro ($9/mo)
          </Link>
        </div>
      </div>
    );
  }

  // Pre-load recent media server-side for ultra-fast loading
  let initialMedia: MediaItem[] = [];
  try {
    const serviceClient = createServiceClient();
    const { data: fullAccount } = await (serviceClient as any)
      .from('instagram_accounts')
      .select('access_token, ig_business_account_id')
      .eq('id', igAccount.id)
      .single();

    if (fullAccount?.access_token) {
      const igClient = createInstagramClient({
        META_APP_ID: process.env.META_APP_ID!,
        META_APP_SECRET: process.env.META_APP_SECRET!,
        INSTAGRAM_API_VERSION: process.env.INSTAGRAM_API_VERSION || 'v26.0',
      });
      initialMedia = await igClient.listRecentMedia(fullAccount.access_token, fullAccount.ig_business_account_id, 24);
    }
  } catch (err) {
    console.error('Server-side media pre-fetch note:', err);
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header & Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-850 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-200">New Campaign</span>
          </div>
          <h1 className="text-2xl font-black text-white">Create DM Automation</h1>
        </div>

        <span className="text-xs text-slate-400 font-medium">
          Step-by-step setup in under 60 seconds
        </span>
      </div>

      <CampaignBuilder initialMedia={initialMedia} igAccountId={igAccount.id} />
    </div>
  );
}

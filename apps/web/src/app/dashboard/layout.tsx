import { createNextServerClient } from '@AutoDM/db';
import { getEffectivePlan, isProActive } from '@AutoDM/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Navbar from '../../components/Navbar';
import ToastHandler from '../../components/ToastHandler';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch subscription & IG account status
  const [subRes, igRes] = await Promise.all([
    (supabase as any).from('subscriptions').select('plan, status').eq('user_id', user.id).maybeSingle(),
    (supabase as any).from('instagram_accounts').select('connection_status').eq('user_id', user.id).order('connected_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const effectivePlan = getEffectivePlan(subRes.data);
  const isPro = isProActive(subRes.data);
  const isIgConnected = igRes.data?.connection_status === 'connected';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-rose-500/30 selection:text-rose-200">
      <Navbar
        userEmail={user.email}
        planName={effectivePlan.name}
        isPro={isPro}
        isIgConnected={isIgConnected}
      />
      <ToastHandler />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}

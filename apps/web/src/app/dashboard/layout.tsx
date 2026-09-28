import { isProActive, getEffectivePlan } from '@AutoDM/shared';
import { redirect } from 'next/navigation';
import DashboardNavbar from '@/components/dashboard/DashboardNavbar';
import ToastHandler from '@/components/ToastHandler';
import {
  getDashboardUser,
  getDashboardSubscription,
  getDashboardIgAccount,
  getDashboardIgAccounts,
} from '@/lib/dashboard-queries';
import { getPlanConfigs } from '@/lib/admin';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  // Deduplicated per request — child pages reuse these results via React cache()
  const [subscription, igAccount, allAccounts, configs] = await Promise.all([
    getDashboardSubscription(user.id),
    getDashboardIgAccount(user.id),
    getDashboardIgAccounts(user.id),
    getPlanConfigs(),
  ]);

  const effectivePlan = getEffectivePlan(
    subscription,
    configs.find((c) => c.id === (subscription?.plan || 'free'))
  );
  const isPro = isProActive(subscription);
  const isIgConnected = igAccount?.connection_status === 'connected';

  return (
    <div className="min-h-screen text-surface-900 flex flex-col antialiased" style={{ backgroundColor: '#FAF7F2' }}>
      <DashboardNavbar
        userEmail={user.email}
        isPro={isPro}
        isIgConnected={isIgConnected}
        accounts={allAccounts.map((a) => ({
          id: a.id,
          username: a.username,
          connection_status: a.connection_status,
        }))}
        activeAccountId={igAccount?.id}
        maxIgAccounts={effectivePlan.maxIgAccounts}
        planName={effectivePlan.name}
      />
      <ToastHandler />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}

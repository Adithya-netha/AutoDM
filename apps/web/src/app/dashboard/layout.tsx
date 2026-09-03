import { isProActive } from '@AutoDM/shared';
import { redirect } from 'next/navigation';
import DashboardNavbar from '@/components/dashboard/DashboardNavbar';
import ToastHandler from '@/components/ToastHandler';
import { getDashboardUser, getDashboardSubscription, getDashboardIgAccount } from '@/lib/dashboard-queries';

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
  const [subscription, igAccount] = await Promise.all([
    getDashboardSubscription(user.id),
    getDashboardIgAccount(user.id),
  ]);

  const isPro = isProActive(subscription);
  const isIgConnected = igAccount?.connection_status === 'connected';

  return (
    <div className="min-h-screen text-surface-900 flex flex-col antialiased" style={{backgroundColor: '#FAF7F2'}}>
      <DashboardNavbar
        userEmail={user.email}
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

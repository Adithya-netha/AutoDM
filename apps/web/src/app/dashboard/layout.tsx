import { isProActive } from '@AutoDM/shared';
import { redirect } from 'next/navigation';
import Navbar from '../../components/Navbar';
import ToastHandler from '../../components/ToastHandler';
import { getDashboardUser, getDashboardSubscription, getDashboardIgAccount } from '../../lib/dashboard-queries';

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
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col antialiased selection:bg-rose-500/30 selection:text-rose-200 relative z-0">
      {/* Optional: Add a subtle overlay to the dashboard if needed, but transparent is fine to show global glow */}
      <Navbar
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

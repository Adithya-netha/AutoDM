// apps/web/src/app/admin/layout.tsx
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createNextServerClient } from '@AutoDM/db';
import { isUserAdmin } from '@/lib/admin';
import AdminSidebarNav from './components/AdminSidebarNav';
import { SparklesIcon, ArrowLeftIcon, ShieldIcon } from '@/components/icons';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/admin');
  }

  if (!isUserAdmin(user.email)) {
    redirect('/dashboard?error=admin_required');
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] flex flex-col md:flex-row text-surface-900 selection:bg-brand-500 selection:text-white">
      {/* ── Left Sidebar ─────────────────────────────────────────────── */}
      <aside className="w-full md:w-64 bg-white border-r border-surface-200/80 flex flex-col shrink-0 md:sticky md:top-0 md:h-screen shadow-xs z-30">
        {/* Brand Header */}
        <div className="p-5 border-b border-surface-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-surface-900 flex items-center justify-center text-white shadow-md">
              <ShieldIcon className="w-5 h-5 text-brand-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-surface-900 tracking-tight">AutoDM</span>
                <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-[9px] font-extrabold px-1.5 py-0.5">
                  ADMIN
                </span>
              </div>
              <p className="text-[11px] text-surface-400 font-medium">Control Mission</p>
            </div>
          </div>
        </div>

        {/* Navigation Categories */}
        <div className="p-3 flex-1 overflow-y-auto space-y-1">
          <AdminSidebarNav />
        </div>

        {/* Sidebar Footer & App Switcher */}
        <div className="p-4 border-t border-surface-100 bg-surface-50/50 space-y-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-xs font-semibold text-surface-600 hover:text-surface-900 hover:bg-white p-2.5 rounded-xl border border-transparent hover:border-surface-200 transition-all shadow-2xs"
          >
            <ArrowLeftIcon className="w-4 h-4 text-surface-400" />
            <span>Back to Creator Studio</span>
          </Link>

          <div className="flex items-center justify-between pt-1 px-1">
            <div className="truncate">
              <p className="text-[11px] font-bold text-surface-800 truncate">{user.email}</p>
              <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Authorized Admin
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main Content Area ────────────────────────────────────────── */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}

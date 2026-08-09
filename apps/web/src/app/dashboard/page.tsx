import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import InstagramConnection from './components/InstagramConnection';

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect('/login');
  }

  // Fetch the user's connected Instagram account
  // Note: RLS ensures users can only read their own instagram_accounts
  const { data: account } = await supabase
    .from('instagram_accounts')
    .select('connection_status, token_expires_at')
    .eq('user_id', user.id)
    .maybeSingle();

  // Determine initial status based on DB
  const initialStatus = ((account as any)?.connection_status as any) || 'disconnected';
  const expiresAt = (account as any)?.token_expires_at || null;

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Dashboard
          </h1>
          <form action="/auth/signout" method="POST">
            <button 
              type="submit"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Sign out
            </button>
          </form>
        </div>

        <InstagramConnection 
          initialStatus={initialStatus} 
          expiresAt={expiresAt} 
        />
        
        {/* Placeholder for Campaign List (Phase 6) */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6 border border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Campaigns
          </h2>
          <p className="text-gray-500 dark:text-gray-400">
            You will be able to create campaigns here after connecting your Instagram account.
          </p>
        </div>
      </div>
    </main>
  );
}

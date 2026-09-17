// apps/web/src/app/admin/throttles/page.tsx
import { getDynamicSystemSettings } from '@/lib/admin';
import ThrottlesEditorClient from './ThrottlesEditorClient';

export const dynamic = 'force-dynamic';

export default async function AdminThrottlesPage() {
  const systemSettings = await getDynamicSystemSettings();

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
            System & Throttles Manager
          </h1>
          <p className="text-xs sm:text-sm text-surface-500 mt-1">
            Real-time Meta Graph API rate limit buffers and anti-spam windows. Updates take effect immediately on active queue workers.
          </p>
        </div>
      </div>

      <ThrottlesEditorClient initialSettings={systemSettings} />
    </div>
  );
}

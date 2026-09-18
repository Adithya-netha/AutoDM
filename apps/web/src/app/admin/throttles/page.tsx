// apps/web/src/app/admin/throttles/page.tsx
import { getDynamicSystemSettings } from '@/lib/admin';
import { AdminPageHeader } from '../components/AdminChrome';
import ThrottlesEditorClient from './ThrottlesEditorClient';

export const dynamic = 'force-dynamic';

export default async function AdminThrottlesPage() {
  const systemSettings = await getDynamicSystemSettings();

  return (
    <div className="space-y-8 animate-fade-in">
      <AdminPageHeader
        title="System & Throttles"
        description="Real-time Meta Graph API rate limit buffers and anti-spam windows. Updates take effect immediately on active queue workers."
      />

      <ThrottlesEditorClient initialSettings={systemSettings} />
    </div>
  );
}

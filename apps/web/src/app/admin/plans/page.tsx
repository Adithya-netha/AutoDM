// apps/web/src/app/admin/plans/page.tsx
import { getDynamicPlanConfigs } from '@/lib/admin';
import { AdminPageHeader } from '../components/AdminChrome';
import PlanEditorClient from './PlanEditorClient';

export const dynamic = 'force-dynamic';

export default async function AdminPlansPage() {
  const planConfigs = await getDynamicPlanConfigs();

  return (
    <div className="space-y-8 animate-fade-in">
      <AdminPageHeader
        title="Plans & Pricing"
        description="Dynamically adjust campaign caps, monthly DMs limits, and pricing. Updates apply in <1ms without container restarts."
      />

      <PlanEditorClient initialConfigs={planConfigs} />
    </div>
  );
}

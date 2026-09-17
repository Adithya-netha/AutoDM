// apps/web/src/app/admin/plans/page.tsx
import { getDynamicPlanConfigs } from '@/lib/admin';
import PlanEditorClient from './PlanEditorClient';

export const dynamic = 'force-dynamic';

export default async function AdminPlansPage() {
  const planConfigs = await getDynamicPlanConfigs();

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
            Plans & Pricing Manager
          </h1>
          <p className="text-xs sm:text-sm text-surface-500 mt-1">
            Dynamically adjust campaign caps, monthly DMs limits, and pricing. Updates apply in &lt;1ms without container restarts.
          </p>
        </div>
      </div>

      <PlanEditorClient initialConfigs={planConfigs} />
    </div>
  );
}

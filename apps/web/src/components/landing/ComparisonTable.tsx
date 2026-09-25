import { CheckCircle2Icon, AlertTriangleIcon, XIcon } from '@/components/icons';
import type { CompareCell, CompareRow } from '@/lib/comparison';

function CompareValue({ cell }: { cell: CompareCell }) {
  const Icon =
    cell.tone === 'yes' ? CheckCircle2Icon : cell.tone === 'partial' ? AlertTriangleIcon : XIcon;
  const iconClass =
    cell.tone === 'yes'
      ? 'text-emerald-600'
      : cell.tone === 'partial'
        ? 'text-amber-500'
        : 'text-rose-500';
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} aria-hidden />
      <span>{cell.text}</span>
    </span>
  );
}

export default function ComparisonTable({ rows }: { rows: CompareRow[] }) {
  return (
    <div className="space-y-2">
      <div className="flex sm:hidden items-center justify-between text-[11px] font-medium text-surface-500 px-1">
        <span>Comparison Matrix</span>
        <span>← Swipe horizontally to compare →</span>
      </div>
      <div className="overflow-x-auto rounded-none sm:rounded-2xl border-y sm:border border-surface-200 bg-white shadow-card -mx-4 sm:mx-0">
        <table className="w-full min-w-[620px] text-sm text-left">
          <thead>
            <tr className="border-b border-surface-200 bg-surface-50">
              <th className="px-4 sm:px-5 py-3.5 sm:py-4 font-bold text-surface-900 text-xs uppercase tracking-wider whitespace-nowrap sticky left-0 bg-surface-50 z-10 border-r border-surface-200/80">
                Feature
              </th>
              <th className="px-4 sm:px-5 py-3.5 sm:py-4 font-bold text-brand-700 text-xs uppercase tracking-wider bg-brand-50/50 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2Icon className="w-3.5 h-3.5 text-brand-600" aria-hidden />
                  Drop Autopilot
                </span>
              </th>
              <th className="px-4 sm:px-5 py-3.5 sm:py-4 font-bold text-surface-600 text-xs uppercase tracking-wider whitespace-nowrap">
                ManyChat
              </th>
              <th className="px-4 sm:px-5 py-3.5 sm:py-4 font-bold text-surface-600 text-xs uppercase tracking-wider whitespace-nowrap">
                Other tools
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-100">
            {rows.map((row) => (
              <tr key={row.feature} className="hover:bg-surface-50/50 transition-colors">
                <td className="px-4 sm:px-5 py-3 font-semibold text-surface-900 sticky left-0 bg-white z-10 border-r border-surface-200/80 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                  {row.feature}
                </td>
                <td className="px-4 sm:px-5 py-3 text-surface-800 bg-brand-50/30 font-medium">
                  <CompareValue cell={row.drop} />
                </td>
                <td className="px-4 sm:px-5 py-3 text-surface-600">
                  <CompareValue cell={row.many} />
                </td>
                <td className="px-4 sm:px-5 py-3 text-surface-600">
                  <CompareValue cell={row.others} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

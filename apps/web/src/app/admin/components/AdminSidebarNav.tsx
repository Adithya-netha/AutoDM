// apps/web/src/app/admin/components/AdminSidebarNav.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChartIcon,
  SparklesIcon,
  SlidersIcon,
  UsersIcon,
  CreditCardIcon,
} from '@/components/icons';

const NAV_ITEMS = [
  {
    href: '/admin',
    label: 'Overview',
    description: 'System health & MRR',
    icon: BarChartIcon,
    exact: true,
  },
  {
    href: '/admin/plans',
    label: 'Plans & Pricing',
    description: 'Dynamic tier limits',
    icon: SparklesIcon,
    exact: false,
  },
  {
    href: '/admin/throttles',
    label: 'System & Throttles',
    description: 'Rate limits & timeouts',
    icon: SlidersIcon,
    exact: false,
  },
  {
    href: '/admin/users',
    label: 'Users & Tiers',
    description: 'User registry & grants',
    icon: UsersIcon,
    exact: false,
  },
  {
    href: '/admin/audit',
    label: 'Payment Audit',
    description: 'Transactions & ledger',
    icon: CreditCardIcon,
    exact: false,
  },
];

export default function AdminSidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
              isActive
                ? 'bg-surface-900 text-white shadow-sm'
                : 'text-surface-600 hover:text-surface-900 hover:bg-surface-100/80'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-white/15 text-brand-300'
                  : 'bg-surface-100 text-surface-500 group-hover:text-surface-900 group-hover:bg-surface-200/60'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="leading-tight truncate">{item.label}</div>
              <div
                className={`text-[10px] font-normal truncate mt-0.5 ${
                  isActive ? 'text-surface-300' : 'text-surface-400'
                }`}
              >
                {item.description}
              </div>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}

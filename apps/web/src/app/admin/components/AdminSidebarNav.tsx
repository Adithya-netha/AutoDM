// apps/web/src/app/admin/components/AdminSidebarNav.tsx
'use client';

import { useState } from 'react';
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderItems = (onNavigate?: () => void) => (
    <>
      {NAV_ITEMS.map((item) => {
        const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group min-h-[44px] ${
              isActive
                ? 'bg-brand-600 text-white shadow-brand-sm'
                : 'text-surface-600 hover:text-surface-900 hover:bg-surface-100/80'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-surface-100 text-surface-500 group-hover:text-surface-900 group-hover:bg-surface-200/60'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="leading-tight truncate">{item.label}</div>
              <div
                className={`text-[10px] font-normal truncate mt-0.5 ${
                  isActive ? 'text-white/80' : 'text-surface-400'
                }`}
              >
                {item.description}
              </div>
            </div>
          </Link>
        );
      })}
    </>
  );

  return (
    <>
      {/* Desktop: always-visible vertical nav */}
      <nav aria-label="Admin sections" className="hidden md:block space-y-1">
        {renderItems()}
      </nav>

      {/* Mobile: collapsible — toggle + expandable list keeps content above the fold */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label="Toggle admin navigation"
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-surface-700 bg-surface-50 border border-surface-200 min-h-[44px]"
        >
          <span>Admin sections</span>
          <span
            className={`transition-transform duration-200 ${mobileOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            ▾
          </span>
        </button>
        <div
          className={`overflow-hidden transition-all duration-200 ${
            mobileOpen ? 'max-h-[60vh] overflow-y-auto mt-2' : 'max-h-0'
          }`}
        >
          <nav aria-label="Admin sections mobile" className="space-y-1 pb-1">
            {renderItems(() => setMobileOpen(false))}
          </nav>
        </div>
      </div>
    </>
  );
}

// apps/web/src/app/admin/components/AdminChrome.tsx
// Shared admin primitives — one source of truth for page headers, feedback
// banners, empty states, and status badges so every /admin route shares the
// same brand tokens (rose primary, warm paper, hairline borders).
'use client';

import type { ReactNode } from 'react';
import { XIcon } from '@/components/icons';

/* ── Page header ─────────────────────────────────────────────── */
export function AdminPageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description: string;
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
            {title}
          </h1>
          {badge}
        </div>
        <p className="text-xs sm:text-sm text-surface-500 mt-1">{description}</p>
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

/* ── Dismissible feedback banner ─────────────────────────────── */
export function AdminMessage({
  type,
  text,
  onDismiss,
}: {
  type: 'success' | 'error';
  text: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in ${
        type === 'success'
          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          : 'bg-rose-50 text-rose-800 border border-rose-200'
      }`}
    >
      <span>{text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="text-surface-400 hover:text-surface-600 shrink-0 p-1 rounded-lg"
      >
        <XIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────── */
export function AdminEmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="py-8 text-center text-xs text-surface-400 bg-surface-50/50 rounded-xl border border-dashed border-surface-200">
      {children}
    </div>
  );
}

/* ── Plan tier badge (brand tokens: surface / brand rose / violet-700) ── */
export function PlanBadge({ plan }: { plan: string }) {
  const tone =
    plan === 'max'
      ? 'bg-violet-50 text-violet-700 border border-violet-200'
      : plan === 'pro'
        ? 'bg-brand-50 text-brand-700 border border-brand-200'
        : 'bg-surface-100 text-surface-600 border border-surface-200';
  return (
    <span className={`badge text-[10px] font-extrabold uppercase ${tone}`}>
      {plan}
    </span>
  );
}

/* ── Transaction status badge (variant by outcome, not always green) ── */
export function TxnStatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const tone = s.includes('success') || s.includes('paid') || s === 'active'
    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    : s.includes('pend') || s.includes('process') || s === 'in flight'
      ? 'bg-amber-50 text-amber-700 border border-amber-200'
      : s.includes('fail') || s.includes('refund') || s.includes('cancel') || s.includes('expire')
        ? 'bg-rose-50 text-rose-700 border border-rose-200'
        : 'bg-surface-100 text-surface-600 border border-surface-200';
  return (
    <span className={`badge text-[10px] font-extrabold uppercase ${tone}`}>
      {status}
    </span>
  );
}

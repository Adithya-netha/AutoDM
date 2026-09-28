// apps/web/src/app/admin/users/UsersManagerClient.tsx
'use client';

import { useState } from 'react';
import { overrideUserPlanAction } from '@/actions/admin';
import type { PlanKey } from '@AutoDM/shared';
import { AdminMessage, AdminEmptyState, PlanBadge } from '../components/AdminChrome';
import { SearchIcon, SpinnerIcon } from '@/components/icons';

export interface AdminUserRow {
  id: string;
  email: string;
  created_at: string;
  plan: PlanKey;
  status: string;
  dms_sent_this_month: number;
  campaigns_count: number;
  ig_connected: boolean;
}

interface UsersManagerClientProps {
  initialUsers: AdminUserRow[];
}

export default function UsersManagerClient({ initialUsers }: UsersManagerClientProps) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filteredUsers = users.filter((u) =>
    (u.email || '').toLowerCase().includes(search.toLowerCase().trim())
  );

  const handlePlanChange = async (userId: string, newPlan: PlanKey) => {
    const target = users.find((u) => u.id === userId);
    if (!target || target.plan === newPlan) return;
    // Manual grants bill/override real quotas — require explicit confirmation
    // so a single misclick can't hand out Max.
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Grant ${newPlan.toUpperCase()} to ${target.email || 'this user'}?`)
    ) {
      return;
    }
    setUpdatingId(userId);
    setMessage(null);

    try {
      const res = await overrideUserPlanAction(userId, newPlan);
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, plan: newPlan, status: 'active' } : u))
        );
        setMessage({
          type: 'success',
          text: `Plan updated to ${newPlan.toUpperCase()} for user successfully!`,
        });
      } else {
        setMessage({ type: 'error', text: res.error || 'Failed to update plan.' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating plan.';
      setMessage({ type: 'error', text: msg });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {message && (
        <AdminMessage
          type={message.type}
          text={message.text}
          onDismiss={() => setMessage(null)}
        />
      )}

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <label htmlFor="admin-user-search" className="sr-only">
            Search creator by email
          </label>
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
          <input
            id="admin-user-search"
            type="text"
            placeholder="Search creator by email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input text-xs py-2 pl-9"
          />
        </div>
        <div className="text-xs text-surface-500 font-medium">
          Showing <strong>{filteredUsers.length}</strong> of <strong>{users.length}</strong> creators
          {users.length >= 100 && <span className="text-surface-400"> (latest 100)</span>}
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="py-12 px-4">
            <AdminEmptyState>
              {search ? (
                <>No creators found matching &quot;{search}&quot;.</>
              ) : (
                <>No creators registered yet.</>
              )}
            </AdminEmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-100 -mx-4 sm:mx-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-surface-100 bg-surface-50/50 text-surface-400 uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Creator</th>
                  <th className="py-3 px-4">Plan & Status</th>
                  <th className="py-3 px-4">Instagram</th>
                  <th className="py-3 px-4">Campaigns</th>
                  <th className="py-3 px-4">DMs This Month</th>
                  <th className="py-3 px-4 text-right">Manual Plan Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100 text-surface-700">
                {filteredUsers.map((u) => {
                  const isUpdating = updatingId === u.id;

                  return (
                    <tr key={u.id} className="hover:bg-surface-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-surface-900 break-all">{u.email || 'No email provided'}</div>
                        <div className="text-[10px] text-surface-400 font-mono">
                          Joined {new Date(u.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <PlanBadge plan={u.plan} />
                          <span className="text-[10px] text-surface-400 capitalize">({u.status})</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {u.ig_connected ? (
                          <span className="text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Connected
                          </span>
                        ) : (
                          <span className="text-surface-400 text-[11px]">Disconnected</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-surface-800">
                        {u.campaigns_count}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold text-surface-900">
                        {u.dms_sent_this_month.toLocaleString()}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <label htmlFor={`plan-override-${u.id}`} className="sr-only">
                            Override plan for {u.email || u.id}
                          </label>
                          <select
                            id={`plan-override-${u.id}`}
                            disabled={isUpdating}
                            value={u.plan}
                            onChange={(e) => handlePlanChange(u.id, e.target.value as PlanKey)}
                            className="text-[11px] font-semibold bg-white border border-surface-200 rounded-xl px-2 py-1.5 cursor-pointer hover:border-surface-300 focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-600 disabled:opacity-50 transition-all"
                          >
                            <option value="free">Free (Starter)</option>
                            <option value="pro">Pro (High Scale)</option>
                            <option value="max">Max (Unlimited)</option>
                          </select>
                          {isUpdating && <SpinnerIcon className="w-3.5 h-3.5 text-brand-600 ml-1" />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

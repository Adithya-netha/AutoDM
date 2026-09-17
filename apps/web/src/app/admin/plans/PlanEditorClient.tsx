// apps/web/src/app/admin/plans/PlanEditorClient.tsx
'use client';

import { useState } from 'react';
import { savePlanConfigAction } from '@/actions/admin';
import type { PlanConfigRecord, PlanKey } from '@AutoDM/shared';
import { SparklesIcon, CheckIcon } from '@/components/icons';

interface PlanEditorClientProps {
  initialConfigs: PlanConfigRecord[];
}

export default function PlanEditorClient({ initialConfigs }: PlanEditorClientProps) {
  const [configs, setConfigs] = useState<PlanConfigRecord[]>(initialConfigs);
  const [savingKey, setSavingKey] = useState<PlanKey | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleUpdate = (planKey: PlanKey, field: keyof PlanConfigRecord, value: unknown) => {
    setConfigs((prev) =>
      prev.map((c) => (c.id === planKey ? { ...c, [field]: value } : c))
    );
  };

  const handleSave = async (planKey: PlanKey) => {
    const target = configs.find((c) => c.id === planKey);
    if (!target) return;

    setSavingKey(planKey);
    setMessage(null);

    try {
      const res = await savePlanConfigAction(planKey, {
        max_campaigns: target.max_campaigns,
        max_sends_per_month: target.max_sends_per_month,
        price_inr: target.price_inr,
        price_usd: target.price_usd,
        discount_percent: target.discount_percent,
      });

      if (res.success) {
        setMessage({
          type: 'success',
          text: `Plan "${target.name}" updated successfully! Changes are live across the entire system.`,
        });
      } else {
        setMessage({ type: 'error', text: res.error || 'Failed to update plan.' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save changes.';
      setMessage({ type: 'error', text: msg });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between animate-fade-in ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-surface-400 hover:text-surface-600 font-bold ml-3"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {configs.map((plan) => {
          const isSaving = savingKey === plan.id;
          const isMax = plan.id === 'max';
          const isFree = plan.id === 'free';

          return (
            <div
              key={plan.id}
              className={`glass-card p-6 flex flex-col justify-between border-t-4 transition-all ${
                isMax
                  ? 'border-t-violet-500 shadow-md'
                  : plan.id === 'pro'
                  ? 'border-t-brand-500 shadow-md'
                  : 'border-t-surface-300'
              }`}
            >
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-surface-100">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-xs text-white ${
                        isMax
                          ? 'bg-violet-600'
                          : plan.id === 'pro'
                          ? 'bg-brand-600'
                          : 'bg-surface-600'
                      }`}
                    >
                      {plan.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-surface-900 text-sm">{plan.name} Tier</h3>
                      <p className="text-[10px] text-surface-400 uppercase tracking-wider font-semibold">
                        {isFree ? 'Starter' : 'Paid Tier'}
                      </p>
                    </div>
                  </div>
                  <span className="badge bg-surface-100 text-surface-600 border border-surface-200 text-[10px] font-mono">
                    ID: {plan.id}
                  </span>
                </div>

                {/* Form Fields */}
                <div className="space-y-4 text-xs">
                  {/* Active Campaigns Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Max Automations (Campaigns)</label>
                      {isMax && (
                        <button
                          type="button"
                          onClick={() => handleUpdate(plan.id, 'max_campaigns', plan.max_campaigns === null ? 50 : null)}
                          className="text-[10px] font-bold text-violet-600 hover:underline"
                        >
                          {plan.max_campaigns === null ? 'Switch to Number' : 'Set Unlimited'}
                        </button>
                      )}
                    </div>
                    {plan.max_campaigns === null ? (
                      <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-800 font-bold text-center">
                        ∞ Unlimited Automations
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        value={plan.max_campaigns}
                        onChange={(e) => handleUpdate(plan.id, 'max_campaigns', parseInt(e.target.value, 10) || 1)}
                        className="input-field text-xs font-mono font-bold"
                      />
                    )}
                  </div>

                  {/* Monthly DMs Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Combined Monthly DMs</label>
                      {isMax && (
                        <button
                          type="button"
                          onClick={() => handleUpdate(plan.id, 'max_sends_per_month', plan.max_sends_per_month === null ? 500000 : null)}
                          className="text-[10px] font-bold text-violet-600 hover:underline"
                        >
                          {plan.max_sends_per_month === null ? 'Switch to Number' : 'Set Unlimited'}
                        </button>
                      )}
                    </div>
                    {plan.max_sends_per_month === null ? (
                      <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-800 font-bold text-center">
                        ∞ Unlimited Monthly DMs
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        step="100"
                        value={plan.max_sends_per_month}
                        onChange={(e) => handleUpdate(plan.id, 'max_sends_per_month', parseInt(e.target.value, 10) || 1)}
                        className="input-field text-xs font-mono font-bold"
                      />
                    )}
                  </div>

                  {/* Monthly Price (INR) */}
                  <div>
                    <label className="block font-bold text-surface-700 mb-1.5">Monthly Price (INR ₹)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-surface-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        disabled={isFree}
                        value={plan.price_inr}
                        onChange={(e) => handleUpdate(plan.id, 'price_inr', Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className={`input-field pl-7 text-xs font-mono font-bold ${
                          isFree ? 'bg-surface-50 opacity-60 cursor-not-allowed' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Monthly Price (USD $) */}
                  <div>
                    <label className="block font-bold text-surface-700 mb-1.5">Monthly Price (USD $)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-surface-400 font-bold">$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        disabled={isFree}
                        value={plan.price_usd}
                        onChange={(e) => handleUpdate(plan.id, 'price_usd', Math.max(0, parseFloat(e.target.value) || 0))}
                        className={`input-field pl-7 text-xs font-mono font-bold ${
                          isFree ? 'bg-surface-50 opacity-60 cursor-not-allowed' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Annual Discount % */}
                  {!isFree && (
                    <div>
                      <label className="block font-bold text-surface-700 mb-1.5">
                        Annual Billing Discount (%)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="80"
                          value={plan.discount_percent}
                          onChange={(e) => handleUpdate(plan.id, 'discount_percent', Math.max(0, Math.min(80, parseInt(e.target.value, 10) || 0)))}
                          className="input-field text-xs font-mono font-bold pr-7"
                        />
                        <span className="absolute right-3 top-2.5 text-surface-400 font-bold">%</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action */}
              <div className="pt-6 border-t border-surface-100 mt-6">
                <button
                  type="button"
                  onClick={() => handleSave(plan.id)}
                  disabled={isSaving}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2 ${
                    isMax
                      ? 'bg-violet-600 hover:bg-violet-700 text-white'
                      : plan.id === 'pro'
                      ? 'btn-brand'
                      : 'btn-secondary'
                  } disabled:opacity-50`}
                >
                  {isSaving ? (
                    <span className="animate-spin text-sm">↻</span>
                  ) : (
                    <CheckIcon className="w-4 h-4" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Save Plan Changes'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// apps/web/src/app/admin/plans/PlanEditorClient.tsx
'use client';

import { useState } from 'react';
import { savePlanConfigAction } from '@/actions/admin';
import type { PlanConfigRecord, PlanKey } from '@AutoDM/shared';
import { AdminMessage } from '../components/AdminChrome';
import { CheckIcon, SpinnerIcon } from '@/components/icons';

interface PlanEditorClientProps {
  initialConfigs: PlanConfigRecord[];
}

interface EditablePlanConfig {
  id: PlanKey;
  name: string;
  max_campaigns: number | string | null;
  max_sends_per_month: number | string | null;
  max_ig_accounts?: number | string | null;
  has_branding?: boolean;
  branding_text?: string | null;
  price_inr: number | string;
  price_usd: number | string;
  discount_percent: number | string;
  features?: string[] | null;
  is_active?: boolean;
}

export default function PlanEditorClient({ initialConfigs }: PlanEditorClientProps) {
  const [configs, setConfigs] = useState<EditablePlanConfig[]>(initialConfigs);
  const [savingKey, setSavingKey] = useState<PlanKey | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleUpdate = (planKey: PlanKey, field: keyof EditablePlanConfig, value: unknown) => {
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
      const maxCampaigns =
        target.max_campaigns === null || target.max_campaigns === ''
          ? null
          : Math.max(1, parseInt(String(target.max_campaigns), 10) || 1);

      const maxSends =
        target.max_sends_per_month === null || target.max_sends_per_month === ''
          ? null
          : Math.max(1, parseInt(String(target.max_sends_per_month), 10) || 1);

      const maxIgAccounts =
        target.max_ig_accounts === null || target.max_ig_accounts === ''
          ? null
          : Math.max(1, parseInt(String(target.max_ig_accounts), 10) || 1);

      const priceInr =
        target.price_inr === '' || target.price_inr === null || target.price_inr === undefined
          ? 0
          : Math.max(0, parseInt(String(target.price_inr), 10) || 0);

      const priceUsd =
        target.price_usd === '' || target.price_usd === null || target.price_usd === undefined
          ? 0
          : Math.max(0, parseFloat(String(target.price_usd)) || 0);

      const discountPercent =
        target.discount_percent === '' || target.discount_percent === null || target.discount_percent === undefined
          ? 20
          : Math.max(0, Math.min(80, parseInt(String(target.discount_percent), 10) || 0));

      const hasBranding = target.has_branding !== undefined ? Boolean(target.has_branding) : target.id !== 'max';
      const brandingText = target.branding_text !== undefined ? target.branding_text : (hasBranding ? '⚡ Sent via Drop Autopilot' : '');

      const payload = {
        max_campaigns: maxCampaigns,
        max_sends_per_month: maxSends,
        max_ig_accounts: maxIgAccounts,
        has_branding: hasBranding,
        branding_text: brandingText,
        price_inr: priceInr,
        price_usd: priceUsd,
        discount_percent: discountPercent,
      };

      let success = false;
      let errorMsg: string | null = null;

      try {
        const res = await savePlanConfigAction(planKey, payload);
        if (res.success) {
          success = true;
        } else {
          errorMsg = res.error || 'Failed to update plan.';
        }
      } catch (actionErr: unknown) {
        // Fallback to REST API route if Server Action has a build-hash mismatch or network error
        try {
          const apiRes = await fetch('/api/admin/plans', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ planId: planKey, updates: payload }),
          });
          const apiData = await apiRes.json();
          if (apiData.success) {
            success = true;
          } else {
            errorMsg = apiData.error || 'Failed to update plan.';
          }
        } catch {
          const rawErr = actionErr instanceof Error ? actionErr.message : String(actionErr);
          if (rawErr.includes('was not found on the server') || rawErr.includes('failed-to-find-server-action')) {
            errorMsg = 'App was updated in the background. Please refresh this page (F5) to complete saving.';
          } else {
            errorMsg = rawErr;
          }
        }
      }

      if (success) {
        // Sync local state with parsed values
        setConfigs((prev) =>
          prev.map((c) =>
            c.id === planKey
              ? {
                  ...c,
                  max_campaigns: maxCampaigns,
                  max_sends_per_month: maxSends,
                  max_ig_accounts: maxIgAccounts,
                  has_branding: hasBranding,
                  branding_text: brandingText,
                  price_inr: priceInr,
                  price_usd: priceUsd,
                  discount_percent: discountPercent,
                }
              : c
          )
        );
        setMessage({
          type: 'success',
          text: `Plan "${target.name}" updated successfully! Changes are live across the entire system.`,
        });
      } else {
        setMessage({ type: 'error', text: errorMsg || 'Failed to update plan.' });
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
        <AdminMessage
          type={message.type}
          text={message.text}
          onDismiss={() => setMessage(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {configs.map((plan) => {
          const isSaving = savingKey === plan.id;
          const isMax = plan.id === 'max';
          const isPro = plan.id === 'pro';
          const isFree = plan.id === 'free';

          const accentColorClass = isMax
            ? 'text-violet-700'
            : isPro
              ? 'text-brand-600'
              : 'text-surface-600';

          const badgeClass = isMax
            ? 'bg-violet-50 border-violet-200 text-violet-800'
            : isPro
              ? 'bg-brand-50 border-brand-200 text-brand-800'
              : 'bg-surface-100 border-surface-200 text-surface-700';

          const defaultCampaigns = isFree ? 5 : isPro ? 12 : 50;
          const defaultSends = isFree ? 1500 : isPro ? 100000 : 500000;
          const defaultIgAccounts = isFree ? 1 : isPro ? 3 : 10;

          return (
            <div
              key={plan.id}
              className={`glass-card p-6 flex flex-col justify-between transition-all ${
                isMax
                  ? 'border-violet-200'
                  : isPro
                    ? 'border-brand-200'
                    : ''
              }`}
            >
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-surface-100">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-xs text-white ${
                        isMax
                          ? 'bg-violet-700'
                          : isPro
                            ? 'bg-brand-600'
                            : 'bg-surface-500'
                      }`}
                    >
                      {plan.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-surface-900 text-sm">{plan.name} Tier</h3>
                      <p className="text-[10px] text-surface-400 uppercase tracking-wider font-semibold">
                        {isFree ? 'Starter' : 'Paid Tier'}
                      </p>
                    </div>
                  </div>
                  <span className="badge bg-surface-100 text-surface-600 border border-surface-200 text-[10px] font-semibold">
                    ID: {plan.id}
                  </span>
                </div>

                {/* Form Fields */}
                <div className="space-y-4 text-xs">
                  {/* Active Campaigns Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Max Automations (Campaigns)</label>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(
                            plan.id,
                            'max_campaigns',
                            plan.max_campaigns === null ? defaultCampaigns : null
                          )
                        }
                        className={`text-[10px] font-bold hover:underline cursor-pointer ${accentColorClass}`}
                      >
                        {plan.max_campaigns === null ? 'Switch to Number' : 'Set Unlimited'}
                      </button>
                    </div>
                    {plan.max_campaigns === null ? (
                      <div className={`p-2.5 rounded-xl border font-bold text-center ${badgeClass}`}>
                        ∞ Unlimited Automations
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        value={plan.max_campaigns}
                        onChange={(e) => handleUpdate(plan.id, 'max_campaigns', e.target.value)}
                        placeholder={`e.g. ${defaultCampaigns}`}
                        className="input-field text-xs font-mono font-bold"
                      />
                    )}
                  </div>

                  {/* Monthly DMs Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Combined Monthly DMs</label>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(
                            plan.id,
                            'max_sends_per_month',
                            plan.max_sends_per_month === null ? defaultSends : null
                          )
                        }
                        className={`text-[10px] font-bold hover:underline cursor-pointer ${accentColorClass}`}
                      >
                        {plan.max_sends_per_month === null ? 'Switch to Number' : 'Set Unlimited'}
                      </button>
                    </div>
                    {plan.max_sends_per_month === null ? (
                      <div className={`p-2.5 rounded-xl border font-bold text-center ${badgeClass}`}>
                        ∞ Unlimited Monthly DMs
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        step="100"
                        value={plan.max_sends_per_month}
                        onChange={(e) => handleUpdate(plan.id, 'max_sends_per_month', e.target.value)}
                        placeholder={`e.g. ${defaultSends}`}
                        className="input-field text-xs font-mono font-bold"
                      />
                    )}
                  </div>

                  {/* Connected Instagram Accounts Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Max Instagram Accounts</label>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(
                            plan.id,
                            'max_ig_accounts',
                            plan.max_ig_accounts === null ? defaultIgAccounts : null
                          )
                        }
                        className={`text-[10px] font-bold hover:underline cursor-pointer ${accentColorClass}`}
                      >
                        {plan.max_ig_accounts === null ? 'Switch to Number' : 'Set Unlimited'}
                      </button>
                    </div>
                    {plan.max_ig_accounts === null ? (
                      <div className={`p-2.5 rounded-xl border font-bold text-center ${badgeClass}`}>
                        ∞ Unlimited Accounts
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={plan.max_ig_accounts ?? defaultIgAccounts}
                        onChange={(e) => handleUpdate(plan.id, 'max_ig_accounts', e.target.value)}
                        placeholder={`e.g. ${defaultIgAccounts}`}
                        className="input-field text-xs font-mono font-bold"
                      />
                    )}
                  </div>

                  {/* Monthly Price (INR) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-surface-700">Monthly Price (INR ₹)</label>
                      {isFree && (
                        <span className="text-[10px] font-normal text-surface-400">Default: ₹0 for Free</span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-surface-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        value={plan.price_inr}
                        onChange={(e) => handleUpdate(plan.id, 'price_inr', e.target.value)}
                        className="input-field pl-7 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  {/* Monthly Price (USD $) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-bold text-surface-700">Monthly Price (USD $)</label>
                      {isFree && (
                        <span className="text-[10px] font-normal text-surface-400">Default: $0 for Free</span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-surface-400 font-bold">$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={plan.price_usd}
                        onChange={(e) => handleUpdate(plan.id, 'price_usd', e.target.value)}
                        className="input-field pl-7 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  {/* Annual Discount % */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-bold text-surface-700">
                        Annual Billing Discount (%)
                      </label>
                      {isFree && (
                        <span className="text-[10px] font-normal text-surface-400">0% for Free</span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="80"
                        value={plan.discount_percent}
                        onChange={(e) => handleUpdate(plan.id, 'discount_percent', e.target.value)}
                        className="input-field text-xs font-mono font-bold pr-7"
                      />
                      <span className="absolute right-3 top-2.5 text-surface-400 font-bold">%</span>
                    </div>
                  </div>

                  {/* DM Branding Configuration */}
                  <div className="pt-4 border-t border-surface-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="font-bold text-surface-700 text-xs flex items-center gap-1.5">
                          <span>DM Branding Footer</span>
                          {(plan.has_branding ?? (plan.id !== 'max')) ? (
                            <span className="badge bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-extrabold px-1.5 py-0.2">
                              Active
                            </span>
                          ) : (
                            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold px-1.5 py-0.2">
                              100% White-Label
                            </span>
                          )}
                        </label>
                        <p className="text-[10px] text-surface-400 mt-0.5">
                          Append brand watermark to outgoing DMs
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(
                            plan.id,
                            'has_branding',
                            !(plan.has_branding ?? (plan.id !== 'max'))
                          )
                        }
                        className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                          (plan.has_branding ?? (plan.id !== 'max'))
                            ? 'bg-surface-100 hover:bg-surface-200 text-surface-700 border-surface-200'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {(plan.has_branding ?? (plan.id !== 'max')) ? 'Disable (White-Label)' : 'Enable Branding'}
                      </button>
                    </div>

                    {(plan.has_branding ?? (plan.id !== 'max')) && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-surface-600">
                            Branding Message
                          </label>
                          <span className="text-[10px] font-mono text-surface-400">
                            {String(plan.branding_text ?? '⚡ Sent via Drop Autopilot').length} / 100
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={100}
                          value={plan.branding_text ?? '⚡ Sent via Drop Autopilot'}
                          onChange={(e) => handleUpdate(plan.id, 'branding_text', e.target.value)}
                          placeholder="e.g. ⚡ Sent via Drop Autopilot"
                          className="input-field text-xs font-medium"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="pt-6 border-t border-surface-100 mt-6">
                <button
                  type="button"
                  onClick={() => handleSave(plan.id)}
                  disabled={isSaving}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                    isMax
                      ? 'bg-violet-700 hover:bg-violet-800 text-white'
                      : isPro
                        ? 'btn-brand'
                        : 'btn-secondary'
                  } disabled:opacity-50`}
                >
                  {isSaving ? (
                    <SpinnerIcon className="w-4 h-4" />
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

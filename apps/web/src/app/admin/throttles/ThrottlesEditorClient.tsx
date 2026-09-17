// apps/web/src/app/admin/throttles/ThrottlesEditorClient.tsx
'use client';

import { useState } from 'react';
import { saveSystemSettingsAction } from '@/actions/admin';
import type { SystemSettingsRecord } from '@/lib/admin';
import { SlidersIcon, AlertTriangleIcon, CheckIcon } from '@/components/icons';

interface ThrottlesEditorClientProps {
  initialSettings: SystemSettingsRecord;
}

export default function ThrottlesEditorClient({ initialSettings }: ThrottlesEditorClientProps) {
  const [settings, setSettings] = useState<SystemSettingsRecord>(initialSettings);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    try {
      const res = await saveSystemSettingsAction({
        throttle_account_per_hour: settings.throttle_account_per_hour,
        commenter_window_seconds: settings.commenter_window_seconds,
        graph_api_timeout_ms: settings.graph_api_timeout_ms,
      });

      if (res.success) {
        setMessage({
          type: 'success',
          text: 'System rate limits and operational throttles updated live! Workers reflect new limits immediately.',
        });
      } else {
        setMessage({ type: 'error', text: res.error || 'Failed to save settings.' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred.';
      setMessage({ type: 'error', text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const isHighHourlyLimit = settings.throttle_account_per_hour > 720;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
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
            type="button"
            onClick={() => setMessage(null)}
            className="text-surface-400 hover:text-surface-600 font-bold ml-3"
          >
            ✕
          </button>
        </div>
      )}

      <div className="glass-card p-6 sm:p-7 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-surface-100">
          <div className="w-10 h-10 rounded-xl bg-surface-100 flex items-center justify-center text-surface-700">
            <SlidersIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-surface-900">Meta & Queue Rate Limit Controls</h2>
            <p className="text-xs text-surface-400 mt-0.5">
              Live sliding-window throttles protecting connected Instagram accounts from API bans.
            </p>
          </div>
        </div>

        <div className="space-y-5 text-xs">
          {/* Field 1: Account Hourly Limit */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-surface-800">
                Instagram Account Hourly Limit (DMs / hr)
              </label>
              <span className="text-[10px] text-surface-400 font-mono">Meta Hard Ceiling: 750/hr</span>
            </div>
            <input
              type="number"
              min="50"
              max="1500"
              value={settings.throttle_account_per_hour}
              onChange={(e) =>
                setSettings({ ...settings, throttle_account_per_hour: parseInt(e.target.value, 10) || 600 })
              }
              className={`input-field font-mono font-bold text-xs ${
                isHighHourlyLimit ? 'border-amber-300 ring-2 ring-amber-100' : ''
              }`}
            />
            {isHighHourlyLimit ? (
              <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1.5 mt-1">
                <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Caution: Values above 720/hr approach Meta&apos;s strict API rate limit cutoff.</span>
              </p>
            ) : (
              <p className="text-[11px] text-surface-500">
                Recommended safe soft cap: <strong>600/hr</strong>. When exceeded, the worker delays messages without failing jobs.
              </p>
            )}
          </div>

          {/* Field 2: Commenter Cooldown */}
          <div className="space-y-1.5">
            <label className="font-bold text-surface-800">
              Per-Commenter Anti-Spam Cooldown Window (Seconds)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="60"
                value={settings.commenter_window_seconds}
                onChange={(e) =>
                  setSettings({ ...settings, commenter_window_seconds: parseInt(e.target.value, 10) || 86400 })
                }
                className="input-field font-mono font-bold text-xs flex-1"
              />
              <button
                type="button"
                onClick={() => setSettings({ ...settings, commenter_window_seconds: 86400 })}
                className="btn-secondary px-3 py-2 text-[11px] font-semibold"
              >
                24 Hours (Default)
              </button>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, commenter_window_seconds: 43200 })}
                className="btn-secondary px-3 py-2 text-[11px] font-semibold"
              >
                12 Hours
              </button>
            </div>
            <p className="text-[11px] text-surface-500">
              Prevents bombarding a follower with duplicate DMs if they comment multiple times on your posts. (
              <strong>{Math.round(settings.commenter_window_seconds / 3600)} hours</strong>)
            </p>
          </div>

          {/* Field 3: HTTP Timeout */}
          <div className="space-y-1.5">
            <label className="font-bold text-surface-800">
              Meta Graph API Per-Request Timeout (Milliseconds)
            </label>
            <input
              type="number"
              min="5000"
              max="55000"
              step="1000"
              value={settings.graph_api_timeout_ms}
              onChange={(e) =>
                setSettings({ ...settings, graph_api_timeout_ms: parseInt(e.target.value, 10) || 25000 })
              }
              className="input-field font-mono font-bold text-xs"
            />
            <p className="text-[11px] text-surface-500">
              Must stay strictly below the BullMQ queue lock duration (60s). Recommended: <strong>25,000ms</strong>.
            </p>
          </div>
        </div>

        <p className="text-[11px] text-surface-400">
          Note: queue worker concurrency (QUEUE_CONCURRENCY) is infrastructure sizing — it lives in the
          VPS <span className="font-mono">.env</span> and applies on container restart, not from this page.
        </p>

        <div className="pt-4 border-t border-surface-100 flex items-center justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="btn-brand px-6 py-2.5 text-xs font-bold shadow-brand-sm flex items-center gap-2"
          >
            {isSaving ? <span className="animate-spin">↻</span> : <CheckIcon className="w-4 h-4" />}
            <span>{isSaving ? 'Applying Live...' : 'Save System Settings'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

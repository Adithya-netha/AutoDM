'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SearchIcon, AlertTriangleIcon, SpinnerIcon } from '@/components/icons';

export function DeletionTrackerInput({ initialCode = '' }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Please enter a confirmation code.');
      return;
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(cleanCode)) {
      setError('Confirmation codes must be valid UUIDs (e.g. 123e4567-e89b-12d3-a456-426614174000).');
      return;
    }

    setError(null);
    setIsChecking(true);
    router.push(`/data-deletion?code=${encodeURIComponent(cleanCode)}`);
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Paste Confirmation Code (UUID)..."
            className="w-full px-4 py-3 bg-white border border-surface-200 rounded-xl text-surface-900 text-sm placeholder-surface-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 font-mono transition-colors shadow-xs"
          />
        </div>
        <button
          type="submit"
          disabled={isChecking}
          className="btn-brand px-6 py-3 text-white text-sm font-semibold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:cursor-wait"
        >
          {isChecking ? (
            <>
              <SpinnerIcon className="w-4 h-4" />
              <span>Checking…</span>
            </>
          ) : (
            <>
              <SearchIcon className="w-4 h-4 text-white/80" />
              <span>Check Status</span>
            </>
          )}
        </button>
      </form>
      {error && (
        <p className="text-xs text-rose-600 mt-2 font-medium flex items-center gap-1.5">
          <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <button
      onClick={handleCopy}
      type="button"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-surface-600 bg-surface-100 hover:bg-surface-200 rounded-md transition-colors cursor-pointer"
      title="Copy confirmation code"
    >
      {copied ? (
        <>
          <svg className="w-3.5 h-3.5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-emerald-700">Copied</span>
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5 text-surface-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10a2 2 0 00-2 2v3a2 2 0 002 2h10a2 2 0 002-2v-3a2 2 0 00-2-2z" />
          </svg>
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

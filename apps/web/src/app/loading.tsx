import React from 'react';
import { SendIcon } from '@/components/icons';

export default function Loading() {
  return (
    <div className="min-h-[60vh] w-full flex flex-col items-center justify-center p-6 space-y-4 animate-fade-in">
      <div className="relative flex items-center justify-center">
        {/* Ambient pulse effect */}
        <div className="absolute w-16 h-16 rounded-2xl bg-brand-500/15 animate-ping" />
        <div className="w-12 h-12 rounded-2xl bg-brand-gradient shadow-brand-md flex items-center justify-center text-white relative z-10">
          <SendIcon className="w-6 h-6 animate-pulse" />
        </div>
      </div>
      <div className="text-center space-y-1">
        <p className="text-sm font-bold text-surface-900">Loading…</p>
        <p className="text-xs text-surface-500">Preparing your automated workspace</p>
      </div>
    </div>
  );
}

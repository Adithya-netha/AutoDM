import React from 'react';

// Marketing-shaped fallback loader (landing + static pages). App routes
// (dashboard, new, admin) and login each have their own route skeleton.
export default function Loading() {
  return (
    <div className="min-h-screen antialiased" style={{ backgroundColor: '#FAF7F2' }} aria-label="Loading page">
      {/* Nav */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="h-8 w-40 rounded-xl bg-surface-200/70 animate-pulse" aria-hidden />
        <div className="hidden md:flex items-center gap-2" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-20 rounded-lg bg-surface-200/70 animate-pulse" />
          ))}
        </div>
        <div className="h-9 w-28 rounded-xl bg-surface-200/70 animate-pulse" aria-hidden />
      </div>

      {/* Hero split */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center pt-14 lg:pt-24" aria-hidden>
        <div className="lg:col-span-6 space-y-5">
          <div className="h-3 w-44 rounded-full bg-surface-200/70 animate-pulse" />
          <div className="space-y-3">
            <div className="h-10 w-full rounded-xl bg-surface-200/70 animate-pulse" />
            <div className="h-10 w-11/12 rounded-xl bg-surface-200/70 animate-pulse" />
            <div className="h-10 w-3/5 rounded-xl bg-surface-200/70 animate-pulse" />
          </div>
          <div className="h-4 w-full max-w-xl rounded-full bg-surface-200/60 animate-pulse" />
          <div className="h-4 w-4/5 max-w-xl rounded-full bg-surface-200/60 animate-pulse" />
          <div className="flex gap-3 pt-1">
            <div className="h-12 w-36 rounded-xl bg-surface-200/70 animate-pulse" />
            <div className="h-12 w-44 rounded-xl bg-surface-200/70 animate-pulse" />
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 w-48 rounded-xl bg-white border border-surface-200 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-6" aria-hidden>
          <div className="rounded-3xl bg-white border border-surface-200 shadow-card overflow-hidden animate-pulse">
            <div className="h-12 border-b border-surface-200 bg-surface-50/60" />
            <div className="grid sm:grid-cols-2">
              <div className="p-5 space-y-3">
                <div className="h-3 w-20 rounded-full bg-surface-200/70" />
                <div className="h-12 w-full rounded-2xl bg-surface-100" />
                <div className="h-3 w-28 rounded-full bg-surface-200/60" />
              </div>
              <div className="p-5 space-y-3 bg-surface-50/60">
                <div className="h-3 w-20 rounded-full bg-surface-200/70" />
                <div className="h-14 w-full rounded-2xl bg-surface-200/60" />
                <div className="h-12 w-full rounded-xl bg-white border border-surface-200" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Capability strip */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-5 mt-14" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-surface-200/70 animate-pulse shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-7 w-20 rounded-lg bg-surface-200/70 animate-pulse" />
              <div className="h-3 w-full rounded-full bg-surface-200/60 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

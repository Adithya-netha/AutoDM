// apps/web/src/components/Skeletons.tsx
// Route-shaped loading skeletons — each mirrors its page's real layout so
// navigation shows structure immediately instead of a generic spinner.
// Pure presentational (no hooks) so route loading.tsx can stay server-side.

function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse bg-surface-200/70 ${className}`} />;
}

function StatCardSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <Skeleton className="h-8 w-28 rounded-lg" />
      {fields > 1 && <Skeleton className="h-3 w-40 rounded-full" />}
      {fields > 2 && <Skeleton className="h-1.5 w-full rounded-full" />}
    </div>
  );
}

/* ── Creator Studio (/dashboard) ───────────────────────────────── */
export function DashboardSkeleton() {
  return (
    <div className="space-y-7 animate-fade-in" aria-label="Loading dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-48 rounded-lg" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <StatCardSkeleton fields={1} />
        <StatCardSkeleton fields={3} />
        <StatCardSkeleton fields={3} />
      </div>

      <div className="glass-card p-6 sm:p-7 flex items-center justify-between gap-6">
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-64 rounded-full" />
          <Skeleton className="h-3 w-full max-w-xl rounded-full" />
        </div>
        <Skeleton className="h-10 w-32 rounded-xl shrink-0" />
      </div>

      <div className="glass-card px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-3 w-56 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-5 w-40 rounded-full" />
          <Skeleton className="h-8 w-56 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-4 w-28 rounded-full" />
              </div>
              <div className="flex gap-3 items-start">
                <Skeleton className="h-14 w-14 rounded-xl shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3 w-20 rounded-full" />
                  <Skeleton className="h-6 w-28 rounded-lg" />
                </div>
              </div>
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── New Automation (/dashboard/new) ───────────────────────────── */
export function NewCampaignSkeleton() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in" aria-label="Loading automation builder">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-surface-200/80">
        <div className="space-y-2">
          <Skeleton className="h-3 w-44 rounded-full" />
          <Skeleton className="h-8 w-64 rounded-lg" />
        </div>
        <Skeleton className="h-7 w-48 rounded-full" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card p-6 space-y-5">
          <Skeleton className="h-4 w-40 rounded-full" />
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} className="aspect-[9/16] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-32 rounded-full" />
            <Skeleton className="h-10 w-48 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-48 rounded-full" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Skeleton className="h-10 w-24 rounded-xl" />
            <Skeleton className="h-10 w-44 rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="glass-card p-6 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between pb-2 border-b border-surface-100">
              <Skeleton className="h-4 w-44 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Admin (/admin/*) ──────────────────────────────────────────── */
export function AdminSkeleton() {
  return (
    <div className="space-y-8 animate-fade-in" aria-label="Loading admin panel">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-40 rounded-lg" />
            <Skeleton className="h-5 w-28 rounded-full" />
          </div>
          <Skeleton className="h-4 w-80 rounded-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-32 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {[0, 1, 2, 3].map((i) => (
          <StatCardSkeleton key={i} fields={2} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[0, 1].map((i) => (
          <div key={i} className="glass-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-44 rounded-full" />
                <Skeleton className="h-3 w-56 rounded-full" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full rounded-full" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[0, 1, 2].map((j) => (
                <Skeleton key={j} className="h-20 rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-52 rounded-full" />
          <Skeleton className="h-4 w-32 rounded-full" />
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Phone demo (/ #demo lazy animation) ─────────────────────── */
export function PhoneDemoSkeleton() {
  return (
    <div
      className="w-full max-w-[320px] sm:w-[336px] h-[600px] sm:h-[668px] mx-auto rounded-[52px] bg-surface-950 border-4 border-[#3a393d] overflow-hidden flex flex-col justify-between animate-pulse shadow-2xl"
      aria-label="Loading demo"
    >
      <div className="flex items-center justify-between px-6 pt-4" aria-hidden>
        <div className="h-2.5 w-10 rounded-full bg-white/20" />
        <div className="h-4 w-20 rounded-full bg-white/20" />
        <div className="h-2.5 w-10 rounded-full bg-white/20" />
      </div>
      <div className="flex-1 px-4 pt-6 space-y-3" aria-hidden>
        <div className="h-24 w-3/4 rounded-2xl bg-white/10" />
        <div className="h-16 w-2/3 rounded-2xl bg-white/10 ml-auto" />
        <div className="h-20 w-3/4 rounded-2xl bg-white/10" />
      </div>
      <div className="p-4" aria-hidden>
        <div className="h-12 w-full rounded-full bg-white/10" />
      </div>
    </div>
  );
}
/* ── Auth card (/login Suspense fallback) ──────────────────────── */
export function AuthSkeleton() {
  return (
    <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4" aria-label="Loading sign in">
      <div className="w-full max-w-md space-y-5 animate-fade-in">
        <div className="flex justify-center">
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
        <div className="bg-white rounded-2xl border border-surface-200 shadow-card p-6 sm:p-8 space-y-4">
          <div className="space-y-2 text-center">
            <Skeleton className="h-6 w-40 rounded-lg mx-auto" />
            <Skeleton className="h-3 w-56 rounded-full mx-auto" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-px flex-1" />
            <Skeleton className="h-3 w-8 rounded-full" />
            <Skeleton className="h-px flex-1" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

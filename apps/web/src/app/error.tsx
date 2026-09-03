'use client';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold text-surface-900">Something went wrong</h2>
      <p className="text-sm text-surface-500 max-w-md">
        An unexpected error occurred. Please try again — if the problem persists, contact support.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="btn-brand px-5 py-2.5 text-sm font-bold"
      >
        Try again
      </button>
    </div>
  );
}

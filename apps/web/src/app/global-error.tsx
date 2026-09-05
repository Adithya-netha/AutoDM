'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unexpected root layout exceptions
    console.error('Unhandled root layout error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF7F2] text-surface-900 font-sans flex flex-col items-center justify-center p-6 antialiased">
        <div className="max-w-md w-full p-8 rounded-3xl bg-white border border-surface-200 shadow-xl text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center font-bold text-xl">
            !
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-surface-900">Application Error</h1>
            <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">
              We encountered an unexpected issue while rendering this page. You can try refreshing or returning to the home page.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D62976] via-[#FA7E1E] to-[#FEDA77] text-white font-bold text-xs shadow-md hover:opacity-95 transition-all cursor-pointer"
            >
              Try Again
            </button>
            <Link
              href="/"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-surface-100 hover:bg-surface-200 text-surface-700 font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center"
            >
              Go to Homepage
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}

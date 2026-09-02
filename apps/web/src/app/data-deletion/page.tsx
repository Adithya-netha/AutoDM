// apps/web/src/app/data-deletion/page.tsx
// Data Deletion status & instructions page — required for Meta App Review & GDPR/CCPA compliance.

import { createServiceClient } from '@AutoDM/db';
import Link from 'next/link';
import { DeletionTrackerInput, CopyCodeButton } from './components/DeletionTrackerInput';
import { SparklesIcon } from '../../components/icons';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

async function getRequestStatus(code: string) {
  if (!UUID_PATTERN.test(code)) return null;
  const supabase = createServiceClient();
  const { data } = await supabase
    .from('data_deletion_requests')
    .select('id, meta_user_id, status, requested_at, processed_at')
    .eq('confirmation_code', code)
    .maybeSingle();
  return data;
}

export default async function DataDeletionPage({
  searchParams,
}: {
  searchParams?: Promise<{ code?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const code = resolvedSearchParams?.code?.trim() ?? '';
  const request = code ? await getRequestStatus(code) : null;
  const isSearchAttempt = Boolean(code);

  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 flex flex-col justify-between antialiased">
      {/* ── Top Navigation Bar ──────────────────────────────────────── */}
      <header className="border-b border-surface-200/80 bg-white/85 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-sm transition-transform group-hover:scale-105 text-white">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-base tracking-tight text-surface-900">AutoDM</span>
          </Link>

          <div className="flex items-center gap-4 text-xs font-semibold text-surface-600">
            <Link href="/privacy" className="hover:text-surface-900 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/dashboard" className="px-3.5 py-1.5 rounded-xl bg-surface-900 text-white hover:bg-surface-800 transition-colors shadow-xs">
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Content Area ───────────────────────────────────────── */}
      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-10 animate-fade-in">

        {/* ── Result Status Card (When ?code= query is provided) ───── */}
        {isSearchAttempt ? (
          request ? (
            <div className="space-y-6">
              <div className="glass-card p-6 sm:p-8 space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">Request Status</span>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        request.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {request.status === 'completed' ? (
                          <>
                            <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                            Data Purge Completed
                          </>
                        ) : (
                          <>
                            <svg className="w-3.5 h-3.5 text-amber-600 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Processing Deletion
                          </>
                        )}
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-surface-900 tracking-tight">
                      Data Deletion Verification
                    </h1>
                  </div>

                  <CopyCodeButton code={code} />
                </div>

                {/* Details Table */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
                    <dt className="text-surface-500 font-medium">Confirmation Code</dt>
                    <dd className="font-mono text-surface-900 break-all select-all font-bold">{code}</dd>
                  </div>

                  <div className="p-3.5 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
                    <dt className="text-surface-500 font-medium">Requested Timestamp</dt>
                    <dd className="font-mono text-surface-900 font-semibold">
                      {new Date(request.requested_at).toUTCString()}
                    </dd>
                  </div>

                  {request.processed_at && (
                    <div className="p-3.5 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
                      <dt className="text-surface-500 font-medium">Processed Timestamp</dt>
                      <dd className="font-mono text-surface-900 font-semibold">
                        {new Date(request.processed_at).toUTCString()}
                      </dd>
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
                    <dt className="text-surface-500 font-medium">Scope of Deletion</dt>
                    <dd className="text-surface-900 font-semibold">Full Account &amp; Meta Token Wipe</dd>
                  </div>
                </dl>

                {/* Checklist of Purged Items */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-xs font-bold text-surface-700 uppercase tracking-wider">
                    Purged Data Categories
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-surface-600">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 font-medium">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Meta Access Tokens Revoked</span>
                    </div>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 font-medium">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Webhook Subscriptions Unlinked</span>
                    </div>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 font-medium">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Automation Campaigns Deleted</span>
                    </div>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 font-medium">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Message Delivery Logs Purged</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-surface-100 flex items-center justify-between text-xs">
                  <Link href="/data-deletion" className="text-surface-500 hover:text-surface-900 transition-colors">
                    ← Check another confirmation code
                  </Link>
                  <Link href="/privacy" className="text-brand-600 font-semibold hover:underline">
                    Read Privacy Policy
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card border-rose-200 p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="space-y-1 min-w-0">
                  <h1 className="text-lg font-bold text-surface-900">No Deletion Request Found</h1>
                  <p className="text-xs text-surface-500 leading-relaxed">
                    No data deletion request was found for confirmation code <span className="font-mono text-surface-900 font-bold">{code}</span>. Please make sure the code was copied correctly.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <DeletionTrackerInput initialCode={code} />
              </div>

              <div className="pt-4 border-t border-surface-100 text-xs text-surface-500 flex justify-between items-center">
                <span>Need assistance? Contact <a href="mailto:privacy@autodm.app" className="text-brand-600 font-semibold hover:underline">privacy@autodm.app</a></span>
                <Link href="/data-deletion" className="text-surface-600 hover:text-surface-900 font-medium">
                  View Instructions
                </Link>
              </div>
            </div>
          )
        ) : null}

        {/* ── Main Instructions & Lookup Section (Always visible or primary when no ?code) ───── */}
        <div className="space-y-8">
          {/* Header */}
          <div className="space-y-3 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-100 border border-surface-200 text-surface-700 text-xs font-semibold">
              <SparklesIcon className="w-3.5 h-3.5 text-brand-600" />
              Meta Platform Terms &amp; GDPR / CCPA Compliance
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
              User Data Deletion Policy &amp; Status
            </h1>
            <p className="text-sm text-surface-500 max-w-2xl leading-relaxed">
              Drop Autopilot respects your privacy and complies strictly with Meta’s Platform Terms, GDPR (Article 17 Right to Erasure), and CCPA regulations. You retain full ownership and control over your Instagram data.
            </p>
          </div>

          {/* Search Box */}
          <div className="glass-card p-6 space-y-3">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-surface-900">Track an Existing Deletion Request</h2>
              <p className="text-xs text-surface-500">
                Enter the confirmation code provided by Meta or Drop Autopilot to verify the real-time status of your data wipe.
              </p>
            </div>
            <DeletionTrackerInput />
          </div>

          {/* Step-by-Step Instructions */}
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-surface-900 tracking-tight">
              How to Request Deletion of Your Data
            </h2>

            {/* Method 1: Instagram App Settings */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold text-xs shadow-xs">
                  1
                </div>
                <div>
                  <h3 className="text-sm font-bold text-surface-900">Via Instagram / Facebook Settings (Recommended)</h3>
                  <p className="text-xs text-surface-500">Trigger automatic data deletion callback from your Meta account.</p>
                </div>
              </div>

              <ol className="space-y-2.5 text-xs text-surface-600 pl-11 list-decimal">
                <li className="leading-relaxed">
                  Open your Instagram app or Facebook account and go to <strong>Settings &amp; Privacy → Accounts Center</strong>.
                </li>
                <li className="leading-relaxed">
                  Navigate to <strong>Your Information and Permissions → Apps and Websites</strong>.
                </li>
                <li className="leading-relaxed">
                  Under the <strong>Active</strong> tab, locate <strong>Drop Autopilot</strong> and tap <strong>Remove</strong>.
                </li>
                <li className="leading-relaxed">
                  Ensure the option to request deletion of all associated user data is selected and confirm.
                </li>
                <li className="leading-relaxed">
                  Meta will automatically send an authenticated deletion callback to our server. You will receive a unique Confirmation Code to track the deletion progress above.
                </li>
              </ol>
            </div>

            {/* Method 2: In-App Self-Serve */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs shadow-xs">
                  2
                </div>
                <div>
                  <h3 className="text-sm font-bold text-surface-900">Directly from the Drop Autopilot Dashboard</h3>
                  <p className="text-xs text-surface-500">Instant one-click disconnection and account wipe.</p>
                </div>
              </div>

              <div className="text-xs text-surface-600 pl-11 space-y-2">
                <p className="leading-relaxed">
                  You can self-serve delete your data at any time from within the application:
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>To wipe Instagram connection data: Click <strong>Disconnect</strong> on the Instagram card in your dashboard.</li>
                  <li>To completely remove your Drop Autopilot profile: Use the account deletion option in your settings.</li>
                </ul>
              </div>
            </div>

            {/* Method 3: Direct Email Request */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-violet-50 text-accent-violet flex items-center justify-center font-bold text-xs shadow-xs">
                  3
                </div>
                <div>
                  <h3 className="text-sm font-bold text-surface-900">Email Data Privacy Officer</h3>
                  <p className="text-xs text-surface-500">Manual verification and deletion within 48 hours.</p>
                </div>
              </div>

              <p className="text-xs text-surface-600 pl-11 leading-relaxed">
                If you cannot access Meta or your Drop Autopilot dashboard, send an email to{' '}
                <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold underline">
                  privacy@dropautopilot.com
                </a>{' '}
                with your registered email address or Instagram username. Our data protection team will process your request and issue a confirmation code within 48 hours.
              </p>
            </div>
          </div>

          {/* What Data is Purged Section */}
          <div className="rounded-2xl border border-surface-200/80 bg-surface-100/60 p-6 space-y-3">
            <h3 className="text-sm font-bold text-surface-900">What happens when data deletion is executed?</h3>
            <p className="text-xs text-surface-600 leading-relaxed">
              Upon receiving an authorized deletion request, our automated purge engine immediately:
            </p>
            <ul className="text-xs text-surface-600 space-y-1.5 list-disc pl-5">
              <li>Unlinks and deletes your Instagram Business Account and App Webhook subscriptions via Meta Graph API.</li>
              <li>Permanently deletes all stored long-lived access tokens from isolated tables.</li>
              <li>Cascades deletion across all active/paused campaigns, trigger keywords, and reply templates.</li>
              <li>Purges historical comment-to-DM delivery logs and analytics.</li>
              <li>Evicts all associated Redis caches and active throttles.</li>
            </ul>
          </div>
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-surface-200/80 bg-white/80 backdrop-blur-md py-8 text-xs text-surface-500">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} Drop Autopilot Inc. All rights reserved.</p>
          <div className="flex items-center gap-6 font-medium">
            <Link href="/" className="hover:text-surface-900 transition-colors">Home</Link>
            <Link href="/privacy" className="hover:text-surface-900 transition-colors">Privacy Policy</Link>
            <Link href="/data-deletion" className="text-surface-900 font-semibold">Data Deletion</Link>
            <a href="mailto:privacy@dropautopilot.com" className="hover:text-surface-900 transition-colors">Contact Privacy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

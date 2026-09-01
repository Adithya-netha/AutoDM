// Data Deletion status page — the "url" returned by Meta's
// Data Deletion Request Callback (/api/webhooks/data-deletion).
// Users land here with ?code=<confirmation_code> to track their request.

import { createServiceClient } from '@AutoDM/db';
import Link from 'next/link';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

async function getRequestStatus(code: string) {
  if (!UUID_PATTERN.test(code)) return null;
  // Codes are unguessable UUIDs; service client is required because the
  // table has RLS enabled with no public policies.
  const supabase = createServiceClient();
  const { data } = await supabase
    .from('data_deletion_requests')
    .select('status, requested_at, processed_at')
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

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-lg w-full space-y-6 text-center py-12">
        <h1 className="text-2xl font-semibold text-white">Instagram Data Deletion</h1>

        {request ? (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-6 text-left">
            <p className="text-sm text-slate-300">
              Your data deletion request has been received.
            </p>
            <dl className="space-y-1.5 text-xs text-slate-400">
              <div className="flex justify-between gap-4">
                <dt>Status</dt>
                <dd className="font-mono text-slate-200">{request.status}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Requested at</dt>
                <dd className="font-mono text-slate-200">
                  {new Date(request.requested_at).toUTCString()}
                </dd>
              </div>
              {request.processed_at && (
                <div className="flex justify-between gap-4">
                  <dt>Processed at</dt>
                  <dd className="font-mono text-slate-200">
                    {new Date(request.processed_at).toUTCString()}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt>Confirmation code</dt>
                <dd className="font-mono text-slate-200 break-all">{code}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            No deletion request found for this link. If you submitted a request through
            Instagram, keep the confirmation code you received and try again.
          </p>
        )}

        <Link
          href="/privacy"
          className="inline-block text-xs text-slate-400 hover:text-white underline underline-offset-4 transition-colors"
        >
          Read our Privacy Policy
        </Link>
      </div>
    </div>
  );
}

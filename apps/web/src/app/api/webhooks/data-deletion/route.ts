// Meta "Data Deletion Request Callback" (Meta App Review & GDPR Compliance requirement).
//
// Flow (https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback):
//   1. Meta POSTs a signed_request containing the Meta user ID (ig_business_account_id).
//   2. We verify the HMAC in constant time, record the request in data_deletion_requests.
//   3. We automatically execute the data purge (unsubscribe webhooks, delete tokens, campaigns, logs, and caches).
//   4. We respond with { url, confirmation_code } per Meta's response contract.

import { createServiceClient } from '@AutoDM/db';
import { createLogger } from '@AutoDM/shared';
import { parseMetaSignedRequest, purgeUserDataByMetaUserId } from '../../../../lib/data-deletion';
import { NextResponse } from 'next/server';

const log = createLogger('Web.DataDeletion');

export async function POST(request: Request) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    log.error('META_APP_SECRET is not configured — cannot verify data-deletion requests');
    return NextResponse.json({ error: 'server_not_configured' }, { status: 500 });
  }

  let signedRequest: string | undefined;

  // Support both multipart/form-data & application/x-www-form-urlencoded, with JSON fallback
  try {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = await request.json();
      signedRequest = json.signed_request || json.signedRequest;
    } else {
      const form = await request.formData();
      signedRequest = form.get('signed_request')?.toString() ?? undefined;
    }
  } catch {
    log.warn('Malformed data-deletion callback body');
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  if (!signedRequest) {
    return NextResponse.json({ error: 'missing_signed_request' }, { status: 400 });
  }

  const payload = parseMetaSignedRequest(signedRequest, appSecret);
  if (!payload?.user_id) {
    log.warn('Data-deletion signed_request failed verification');
    return NextResponse.json({ error: 'invalid_signed_request' }, { status: 403 });
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('data_deletion_requests')
    .upsert(
      {
        meta_user_id: payload.user_id,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'meta_user_id', ignoreDuplicates: false }
    )
    .select('confirmation_code')
    .single();

  if (error || !data) {
    log.error('Failed to persist data-deletion request', { err: error });
    return NextResponse.json({ error: 'persistence_failed' }, { status: 500 });
  }

  // Execute the data purge immediately (deletes tokens, campaigns, logs, evicts caches, sets status = 'completed')
  try {
    await purgeUserDataByMetaUserId(payload.user_id);
  } catch (purgeErr) {
    log.error('Purge execution encountered an error', { err: purgeErr, metaUserId: payload.user_id });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dropautopilot.com';
  const statusUrl = `${appUrl}/data-deletion?code=${data.confirmation_code}`;

  log.info('Data-deletion request processed successfully', {
    metaUserId: payload.user_id,
    confirmationCode: data.confirmation_code,
  });

  // Response contract required by Meta
  return NextResponse.json({
    url: statusUrl,
    confirmation_code: data.confirmation_code,
  });
}

export function GET() {
  return NextResponse.json({ error: 'method_not_allowed' }, { status: 405 });
}


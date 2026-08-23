// Meta "Data Deletion Request Callback" (Meta App Review requirement).
//
// Flow (https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback):
//   1. Meta POSTs a form-encoded body with a `signed_request` field:
//      base64url(payloadJson) + "." + base64url(HMAC-SHA256(payloadJson, META_APP_SECRET))
//   2. We verify the HMAC in constant time, record the request, and respond with
//      { url, confirmation_code } so the user can track the deletion status.
//
// The actual data purge is executed by the operator from the recorded request
// rows (see docs/MAINTENANCE_GUIDE.md).

import { createServiceClient } from '@AutoDM/db';
import { createLogger } from '@AutoDM/shared';
import { NextResponse } from 'next/server';
import crypto from 'crypto';

const log = createLogger('Web.DataDeletion');

interface SignedRequestPayload {
  algorithm?: string;
  user_id?: string;
  issue_time?: number;
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

/** Parses and verifies a Meta signed_request; returns the payload or null. */
function parseSignedRequest(
  signedRequest: string,
  appSecret: string
): SignedRequestPayload | null {
  const parts = signedRequest.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  const [encodedPayload, encodedSig] = parts;

  let sig: Buffer;
  let payloadBuf: Buffer;
  try {
    sig = base64UrlDecode(encodedSig);
    payloadBuf = base64UrlDecode(encodedPayload);
  } catch {
    return null;
  }

  // Constant-time signature comparison (timing-safe)
  const expected = crypto.createHmac('sha256', appSecret).update(encodedPayload).digest();
  if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) {
    return null;
  }

  try {
    const payload = JSON.parse(payloadBuf.toString('utf8')) as SignedRequestPayload;
    if (payload.algorithm !== 'HMAC-SHA256') {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    log.error('META_APP_SECRET is not configured — cannot verify data-deletion requests');
    return NextResponse.json({ error: 'server_not_configured' }, { status: 500 });
  }

  let signedRequest: string | undefined;
  try {
    const form = await request.formData();
    signedRequest = form.get('signed_request')?.toString() ?? undefined;
  } catch {
    log.warn('Malformed data-deletion callback body');
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  if (!signedRequest) {
    return NextResponse.json({ error: 'missing_signed_request' }, { status: 400 });
  }

  const payload = parseSignedRequest(signedRequest, appSecret);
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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const statusUrl = appUrl ? `${appUrl}/data-deletion?code=${data.confirmation_code}` : undefined;

  log.info('Data-deletion request recorded', { metaUserId: payload.user_id });

  // Response contract required by Meta
  return NextResponse.json({
    url: statusUrl,
    confirmation_code: data.confirmation_code,
  });
}

export function GET() {
  return NextResponse.json({ error: 'method_not_allowed' }, { status: 405 });
}

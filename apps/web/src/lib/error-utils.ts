/**
 * apps/web/src/lib/error-utils.ts
 *
 * Central error sanitizer and formatter.
 * Ensures internal database errors, missing environment variable names,
 * backend connection strings, and stack traces are NEVER displayed to end-users.
 */

export function sanitizeUserFacingError(
  err: unknown,
  fallback = 'An unexpected error occurred. Please try again.'
): string {
  if (!err) return fallback;

  let msg = '';
  if (typeof err === 'string') {
    msg = err;
  } else if (err instanceof Error) {
    msg = err.message || '';
  } else if (
    typeof err === 'object' &&
    err !== null &&
    'error' in err &&
    typeof (err as { error: unknown }).error === 'string'
  ) {
    msg = (err as { error: string }).error;
  } else {
    return fallback;
  }

  const trimmed = msg.trim();
  if (!trimmed) return fallback;

  const lower = trimmed.toLowerCase();

  // 1. Next.js deployment change / stale server action detection
  if (
    trimmed.includes('Failed to find Server Action') ||
    trimmed.includes('older or newer deployment') ||
    trimmed.includes('failed-to-find-server-action')
  ) {
    return 'A new update was deployed. Refreshing the page…';
  }

  // 2. Sensitive internals, environment variables, or database messages to hide completely
  if (
    trimmed.includes('[AutoDM') ||
    lower.includes('next_public') ||
    lower.includes('supabase') ||
    lower.includes('service_role') ||
    lower.includes('anon_key') ||
    lower.includes('secret_key') ||
    lower.includes('meta_app_id') ||
    lower.includes('meta_app_secret') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('enotfound') ||
    lower.includes('pgrst') ||
    lower.includes('postgrest') ||
    lower.includes('postgres') ||
    lower.includes('database') ||
    lower.includes('server configuration') ||
    lower.includes('server error') ||
    lower.includes('internal error') ||
    lower.includes('failed to fetch') ||
    lower.includes('invalid api key') ||
    lower.includes('violates') ||
    lower.includes('does not exist') ||
    lower.includes('syntax error') ||
    trimmed.includes('https://nextjs.org') ||
    trimmed.includes('digest:') ||
    trimmed.includes('node:internal') ||
    trimmed.includes('stack trace') ||
    trimmed.includes('at async ') ||
    trimmed.includes('at Object.')
  ) {
    return 'Service temporarily unavailable. Please try again in a few moments.';
  }

  return trimmed;
}

/** Check if the error indicates a deployment rotation */
export function isStaleDeploymentError(err: unknown): boolean {
  if (!err) return false;
  const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
  return (
    msg.includes('Failed to find Server Action') ||
    msg.includes('older or newer deployment') ||
    msg.includes('failed-to-find-server-action')
  );
}

/**
 * Production-hardened safe URL and redirect utilities.
 * 
 * Defends against:
 * 1. Host Header Injection (CWE-644 / OWASP A01:2021)
 * 2. Open Redirect Vulnerabilities (CWE-601)
 * 3. Protocol Downgrade / SSL Stripping (CWE-319)
 * 4. Multi-tier Reverse Proxy Chaining / Header Spoofing
 * 5. IPv6 / Custom Port Parsing Edge Cases
 */

/**
 * Built-in trusted production domain names.
 */
const DEFAULT_ALLOWED_HOSTS = new Set([
  'dropautopilot.com',
  'www.dropautopilot.com',
]);

/**
 * Extracts and cleans the hostname from a host header,
 * properly handling:
 * - Multi-proxy comma-separated values (RFC 7239: first entry is client)
 * - IPv6 addresses ([::1]:3000)
 * - Port suffixes (:3000, :443)
 */
function extractHostname(rawHostWithPort: string): { hostname: string; port: string | null } {
  // Take first proxy entry if chained: "client.com, proxy1.com" -> "client.com"
  const firstEntry = rawHostWithPort.split(',')[0].trim();
  if (!firstEntry) {
    return { hostname: '', port: null };
  }

  try {
    // Utilize WHATWG URL parser to reliably extract host and port
    const dummy = new URL(`http://${firstEntry}`);
    return {
      hostname: dummy.hostname.toLowerCase(),
      port: dummy.port || null,
    };
  } catch {
    // Fallback manual regex for unusual host header formats
    const match = firstEntry.match(/^(?:\[([a-fA-F0-9:]+)\]|([^:]+))(?::(\d+))?$/);
    if (match) {
      const hostname = (match[1] || match[2] || '').toLowerCase();
      const port = match[3] || null;
      return { hostname, port };
    }
    return { hostname: firstEntry.toLowerCase(), port: null };
  }
}

/**
 * Parses and returns the canonical origin configured in NEXT_PUBLIC_APP_URL.
 * Always strips trailing slashes.
 */
export function getStaticAppOrigin(): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to fallback
    }
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://dropautopilot.com'
    : 'http://localhost:3000';
}

/**
 * Checks if a given hostname is in the trusted allowlist.
 */
function isAllowedHostname(hostname: string): boolean {
  if (!hostname) return false;

  if (DEFAULT_ALLOWED_HOSTS.has(hostname)) {
    return true;
  }

  // Allow localhost & loopback in non-production
  if (process.env.NODE_ENV !== 'production') {
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
      return true;
    }
  }

  // Allow host matching NEXT_PUBLIC_APP_URL if explicitly configured
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) {
    try {
      const envHost = new URL(envUrl).hostname.toLowerCase();
      if (hostname === envHost) {
        return true;
      }
    } catch {
      // Ignore parse error
    }
  }

  return false;
}

/**
 * Resolves the trusted origin (protocol + host[:port]) for the active request.
 * 
 * - Verifies host headers against the allowlist to block Host Header Injection.
 * - Enforces HTTPS in production or for public domains.
 * - Omits standard default ports (:80 for HTTP, :443 for HTTPS).
 */
export function getSafeCanonicalOrigin(request?: Request): string {
  if (request) {
    const rawForwardedHost =
      request.headers.get('x-forwarded-host') ||
      request.headers.get('host');

    if (rawForwardedHost) {
      const { hostname, port } = extractHostname(rawForwardedHost);

      if (isAllowedHostname(hostname)) {
        const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

        // Check forwarded proto; in production always force HTTPS
        const rawProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
        const proto = isLocal ? (rawProto || 'http') : 'https';

        // Format host + port, omitting standard default ports
        const isStandardPort =
          !port ||
          (proto === 'https' && port === '443') ||
          (proto === 'http' && port === '80');

        const hostWithPort = isStandardPort ? hostname : `${hostname}:${port}`;
        return `${proto}://${hostWithPort}`;
      }
    }
  }

  return getStaticAppOrigin();
}

/**
 * Resolves a safe, canonical, fully-qualified URL for redirects and callbacks.
 * 
 * @param pathWithQuery Relative path (e.g. '/dashboard?error=denied'). If empty, returns the origin.
 * @param request Optional request to match the active trusted origin.
 */
export function getSafeCanonicalUrl(pathWithQuery: string, request?: Request): string {
  const origin = getSafeCanonicalOrigin(request);

  if (!pathWithQuery || pathWithQuery === '') {
    return origin;
  }

  const cleanPath = sanitizeRedirectPath(pathWithQuery, '/dashboard');
  return `${origin}${cleanPath}`;
}

/**
 * Sanitizes a redirect path to prevent Open Redirect and Header Injection attacks.
 * 
 * Rules:
 * - Must start with a single '/'
 * - Must NOT start with '//' (protocol-relative open redirect)
 * - Must NOT start with '/\\' or contain '\\' (Windows backslash open redirect bypass)
 * - Must NOT contain CRLF or null bytes (\r, \n, \0 - HTTP response splitting)
 * - Must NOT contain dangerous URI schemes (javascript:, data:, vbscript:)
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  defaultPath = '/dashboard'
): string {
  if (!rawPath || typeof rawPath !== 'string') {
    return defaultPath;
  }

  const trimmed = rawPath.trim();

  // Validate structural safety
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return defaultPath;
  }

  // Block dangerous pseudo-schemes inside URLs
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('javascript:') ||
    lower.includes('data:') ||
    lower.includes('vbscript:')
  ) {
    return defaultPath;
  }

  return trimmed;
}

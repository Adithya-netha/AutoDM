// packages/shared/src/crypto-compare.ts
// Constant-time HMAC comparison helper.
// Spec reference: §10 (security non-negotiable #5).
//
// Uses crypto.subtle which is available in:
//   - Cloudflare Workers (workerd runtime)
//   - Node.js 18+ (Web Crypto API)
//   - Next.js Route Handlers (Edge + Node)
//
// Never use a regular string === comparison for HMAC values — it leaks
// timing information that can be exploited to forge signatures.

/**
 * Converts a hex string to a Uint8Array.
 */
function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error("Invalid hex string: odd length");
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Converts a Uint8Array to a lowercase hex string.
 */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Performs a constant-time comparison between two byte arrays.
 * Returns true if they are identical in length and content.
 * Always iterates all bytes to prevent timing side-channels.
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Computes HMAC-SHA256 of `body` using `secret` and compares it
 * to `expectedHex` in constant time.
 *
 * @param body      - The raw request body as a string or ArrayBuffer.
 * @param secret    - The HMAC secret (UTF-8 string).
 * @param expectedHex - The expected signature in lowercase hex (without any prefix like "sha256=").
 * @returns true if the computed digest matches expectedHex.
 *
 * @example
 * // Meta signature header: "sha256=abcdef..."
 * const hex = header.replace("sha256=", "");
 * const valid = await verifyHmacSha256(rawBody, META_APP_SECRET, hex);
 */
export async function verifyHmacSha256(
  body: string | BufferSource,
  secret: string,
  expectedHex: string,
): Promise<boolean> {
  const encoder = new TextEncoder();

  const keyData = encoder.encode(secret);
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const bodyBuffer =
    typeof body === "string" ? encoder.encode(body) : body;

  const signatureBuffer = await crypto.subtle.sign("HMAC", key, bodyBuffer);
  const computed = new Uint8Array(signatureBuffer);

  let expected: Uint8Array;
  try {
    expected = hexToBytes(expectedHex);
  } catch {
    // Malformed hex = definitely not a match
    return false;
  }

  return constantTimeEqual(computed, expected);
}

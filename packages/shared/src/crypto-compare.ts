// packages/shared/src/crypto-compare.ts
// Constant-time HMAC comparison helper.
// Spec reference: §10 (security non-negotiable #5).
//
// Uses crypto.subtle (Web Crypto API) which is available in:
//   - Node.js 18+ (globalThis.crypto)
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
  if (!/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error("Invalid hex string: non-hex characters");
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

export interface MetaSignedRequestPayload {
  algorithm?: string;
  user_id?: string;
  issued_at?: number;
  issue_time?: number;
}

function base64UrlDecodeToString(input: string): string {
  // Convert base64url to base64
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64, "base64").toString("utf8");
  }
  return atob(base64);
}

function base64UrlToBytes(input: string): Uint8Array {
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Parses and verifies a Meta signed_request using constant-time HMAC-SHA256 comparison.
 * Resilient against both standard Meta format (<encoded_sig>.<payload>) and reverse (<payload>.<encoded_sig>).
 */
export async function parseMetaSignedRequest(
  signedRequest: string,
  appSecret: string,
): Promise<MetaSignedRequestPayload | null> {
  if (!signedRequest || !appSecret) return null;

  const parts = signedRequest.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  // Helper to verify payload given sig and payload chunks
  const verifyPair = async (encodedSig: string, encodedPayload: string): Promise<MetaSignedRequestPayload | null> => {
    try {
      const sigBytes = base64UrlToBytes(encodedSig);
      const encoder = new TextEncoder();
      const keyData = encoder.encode(appSecret);
      const key = await crypto.subtle.importKey(
        "raw",
        keyData,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );

      const payloadBytes = encoder.encode(encodedPayload);
      const computedBuffer = await crypto.subtle.sign("HMAC", key, payloadBytes);
      const computedBytes = new Uint8Array(computedBuffer);

      if (!constantTimeEqual(sigBytes, computedBytes)) {
        return null;
      }

      const decodedJson = base64UrlDecodeToString(encodedPayload);
      const parsed = JSON.parse(decodedJson) as MetaSignedRequestPayload;

      if (parsed.algorithm && parsed.algorithm !== "HMAC-SHA256") {
        return null;
      }

      if (!parsed.user_id) {
        return null;
      }

      return parsed;
    } catch {
      return null;
    }
  };

  // Attempt standard Meta format: parts[0] = signature, parts[1] = payload
  const standardResult = await verifyPair(parts[0], parts[1]);
  if (standardResult) return standardResult;

  // Attempt reverse format: parts[0] = payload, parts[1] = signature
  const reverseResult = await verifyPair(parts[1], parts[0]);
  if (reverseResult) return reverseResult;

  return null;
}

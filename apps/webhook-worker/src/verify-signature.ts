import { verifyHmacSha256 } from "@AutoDM/shared/src/crypto-compare";

/**
 * Verifies the X-Hub-Signature-256 header from Meta webhooks.
 *
 * @param rawBody - The raw request body as an ArrayBuffer or string
 * @param signatureHeader - The value of the X-Hub-Signature-256 header (e.g. "sha256=abcdef...")
 * @param appSecret - The META_APP_SECRET from environment variables
 * @returns true if the signature is valid, false otherwise
 */
export async function verifyMetaSignature(
  rawBody: BufferSource | string,
  signatureHeader: string | null,
  appSecret: string
): Promise<boolean> {
  if (!appSecret) {
    console.error("verifyMetaSignature: META_APP_SECRET is missing");
    return false;
  }

  if (!signatureHeader) {
    console.warn("verifyMetaSignature: X-Hub-Signature-256 header is completely missing.");
    return false;
  }

  if (!signatureHeader.startsWith("sha256=")) {
    console.warn("verifyMetaSignature: Header exists but doesn't start with sha256=.");
    return false;
  }

  const expectedHex = signatureHeader.replace("sha256=", "");


  try {
    return await verifyHmacSha256(rawBody, appSecret, expectedHex);
  } catch (error) {
    console.error("Error verifying signature:", error);
    return false;
  }
}

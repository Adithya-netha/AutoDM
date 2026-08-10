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
  rawBody: ArrayBuffer | string,
  signatureHeader: string | null,
  appSecret: string
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expectedHex = signatureHeader.replace("sha256=", "");
  
  if (!appSecret) {
    console.error("verifyMetaSignature: META_APP_SECRET is missing");
    return false;
  }

  try {
    return await verifyHmacSha256(rawBody, appSecret, expectedHex);
  } catch (error) {
    console.error("Error verifying signature:", error);
    return false;
  }
}

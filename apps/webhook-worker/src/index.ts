import { verifyMetaSignature } from "./verify-signature";
import { extractCommentsFromPayload } from "./parse-comment";
import { matchAndEnqueueComments, Env } from "./match-campaigns";

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // 0. Environment Validation
    if (!env.META_APP_SECRET || !env.META_WEBHOOK_VERIFY_TOKEN || !env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("CRITICAL: Missing required environment variables (META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, or SUPABASE_SERVICE_ROLE_KEY).");
      return new Response("Internal Server Error: Missing Configuration", { status: 500 });
    }

    // 1. GET verification for Meta Webhook Subscription
    if (request.method === "GET") {
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");

      if (mode === "subscribe" && token === env.META_WEBHOOK_VERIFY_TOKEN) {
        return new Response(challenge, { status: 200 });
      } else {
        return new Response("Forbidden", { status: 403 });
      }
    }

    // 2. POST ingestion
    if (request.method === "POST") {
      try {
        // Read raw body exactly ONCE
        const rawBody = await request.arrayBuffer();

        // Verify Meta signature
        const signatureHeader = request.headers.get("X-Hub-Signature-256");
        const isValid = await verifyMetaSignature(
          rawBody,
          signatureHeader,
          env.META_APP_SECRET
        );

        if (!isValid) {
          // Return 200 so Meta stops retrying this invalid request
          return new Response("OK", { status: 200 });
        }

        // Parse JSON body
        const textBody = new TextDecoder().decode(rawBody);
        let payload: unknown;
        try {
          payload = JSON.parse(textBody);
        } catch (err) {
          console.error("Failed to parse JSON payload");
          return new Response("Bad Request", { status: 400 });
        }

        const isDebug = env.DEBUG_LOGS === "true" || env.DEBUG === "true";
        if (isDebug) {
          console.log("Webhook payload received:", JSON.stringify(payload));
        }

        // Extract comments
        const comments = extractCommentsFromPayload(payload);
        if (isDebug) {
          console.log(`Extracted ${comments.length} comment(s) from payload`);
        }

        // Process comments in the background so we return 200 quickly to Meta
        ctx.waitUntil(matchAndEnqueueComments(comments, env));

        return new Response("OK", { status: 200 });
      } catch (error) {
        console.error("Unhandled error in POST webhook:", error);
        return new Response("OK", { status: 200 });
      }
    }

    return new Response("Method Not Allowed", { status: 405 });
  },
};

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

        // Check signature
        const signatureHeader = request.headers.get("X-Hub-Signature-256");
        
        const isValid = await verifyMetaSignature(
          rawBody,
          signatureHeader,
          env.META_APP_SECRET
        );

        if (!isValid) {
          console.error("Invalid Meta Webhook Signature");
          return new Response("Unauthorized", { status: 401 });
        }

        // Parse JSON body
        const textBody = new TextDecoder().decode(rawBody);
        let payload: any;
        try {
          payload = JSON.parse(textBody);
        } catch (err) {
          console.error("Failed to parse JSON payload", err);
          return new Response("Bad Request", { status: 400 });
        }

        // Extract comments
        const comments = extractCommentsFromPayload(payload);

        // Process comments in the background so we return 200 quickly to Meta
        ctx.waitUntil(matchAndEnqueueComments(comments, env));

        return new Response("OK", { status: 200 });
      } catch (error) {
        console.error("Unhandled error in POST webhook:", error);
        // Do not return 5xx for business logic or parsing failures
        // We still return 200 if signature verified, to prevent Meta retry storms.
        return new Response("OK", { status: 200 });
      }
    }

    return new Response("Method Not Allowed", { status: 405 });
  },
};

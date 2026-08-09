export interface Env {
  SEND_QUEUE: Queue;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    return new Response("Hello from webhook-worker", { status: 200 });
  },
};

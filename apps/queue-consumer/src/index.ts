export interface Env {}

export default {
  async queue(
    batch: MessageBatch<any>,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    for (const message of batch.messages) {
      console.log("Consumed message:", message.body);
      message.ack();
    }
  },
};

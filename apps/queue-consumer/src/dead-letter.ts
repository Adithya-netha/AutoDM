import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";

export async function processDeadLetter(
  message: Message<any>,
  env: any,
  queueName: string
) {
  const supabase = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  try {
    const { error } = await supabase.from("dead_letters").insert({
      queue_name: queueName,
      payload: message.body as any,
      error: "Exhausted retries",
    });

    if (error) {
      console.error("[DLQ] Failed to insert dead letter:", error);
    }
  } catch (err) {
    console.error("[DLQ] Error inserting dead letter:", err);
  }

  // Always ack dead letters so they don't get stuck forever in the DLQ itself
  message.ack();
}

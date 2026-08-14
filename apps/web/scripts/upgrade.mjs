import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://dvgbtsijkrohfzguazan.supabase.co";
const SERVICE_ROLE_KEY = "sb_secret_8H8_Pn94GoHinnEafXKHrw_bkWVfbt6";

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function run() {
  console.log("Fetching your user account...");
  
  const { data: users, error: usersErr } = await supabase.from("users").select("id, email");
  if (usersErr || !users || users.length === 0) {
    console.error("Error fetching users:", usersErr);
    return;
  }
  
  const user = users[0];
  console.log(`Found user: ${user.email} (${user.id})`);

  console.log("Upgrading to Pro...");
  const { data: sub, error: subErr } = await supabase
    .from("subscriptions")
    .update({ 
      plan: 'pro',
      status: 'active'
    })
    .eq("user_id", user.id)
    .select();

  if (subErr) {
    console.error("Error upgrading subscription:", subErr);
    return;
  }

  console.log("✅ Successfully upgraded account to Pro!");
  console.log("Updated subscription record:", sub);
}

run().catch(console.error);

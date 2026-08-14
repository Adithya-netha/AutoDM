const APP_ID = "1391984576165673";
const APP_SECRET = "1439e1e226b60b0e9e5952354c1c4371";
const appAccessToken = `${APP_ID}|${APP_SECRET}`;

async function checkAppSubscriptions() {
  console.log("Checking App Webhook Subscriptions for App ID:", APP_ID);
  
  try {
    const res = await fetch(`https://graph.facebook.com/v26.0/${APP_ID}/subscriptions?access_token=${appAccessToken}`);
    const data = await res.json();
    console.log("App Subscriptions:", JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Error checking app subscriptions:", e);
  }
}

checkAppSubscriptions();

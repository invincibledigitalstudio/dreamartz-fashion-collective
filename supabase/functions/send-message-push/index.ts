import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-dreamartz-push-secret",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Push service is not configured.");
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data: configs, error: configError } = await admin.rpc("get_webpush_config");
    if (configError) throw configError;
    const config = Array.isArray(configs) ? configs[0] : configs;
    if (!config?.private_key || !config?.public_key || !config?.webhook_secret) {
      throw new Error("Web push keys are not configured.");
    }
    if (request.headers.get("x-dreamartz-push-secret") !== config.webhook_secret) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: corsHeaders });
    }

    const payload = await request.json();
    const messageId = payload?.messageId;
    if (typeof messageId !== "string") return Response.json({ error: "Missing message ID" }, { status: 400, headers: corsHeaders });

    const { data: message, error: messageError } = await admin.from("messages")
      .select("id,sender_id,recipient_id,sender_name_snapshot")
      .eq("id", messageId).maybeSingle();
    if (messageError) throw messageError;
    if (!message) return Response.json({ error: "Message not found" }, { status: 404, headers: corsHeaders });

    const { data: recipient, error: recipientError } = await admin.from("profiles")
      .select("approval_status").eq("id", message.recipient_id).maybeSingle();
    if (recipientError) throw recipientError;
    if (recipient?.approval_status !== "approved") return Response.json({ sent: 0, skipped: "recipient_not_approved" }, { headers: corsHeaders });

    const { data: subscriptions, error: subscriptionError } = await admin.from("push_subscriptions")
      .select("endpoint,p256dh,auth").eq("user_id", message.recipient_id);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions?.length) return Response.json({ sent: 0, skipped: "no_subscriptions" }, { headers: corsHeaders });

    webpush.setVapidDetails(config.subject || "mailto:info.dreamartz@gmail.com", config.public_key, config.private_key);
    const notification = JSON.stringify({
      title: "New message on DREAMARTZ",
      body: `${message.sender_name_snapshot || "A member"} sent you a message.`,
      data: { url: `/chat?to=${message.sender_id}`, senderId: message.sender_id, messageId: message.id },
    });

    let sent = 0;
    let removed = 0;
    await Promise.all(subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification({
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        }, notification);
        sent += 1;
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await admin.from("push_subscriptions").delete()
            .eq("user_id", message.recipient_id).eq("endpoint", subscription.endpoint);
          removed += 1;
        } else {
          console.error("Push delivery failed", statusCode, error);
        }
      }
    }));

    return Response.json({ sent, removed }, { headers: corsHeaders });
  } catch (error) {
    console.error("Message push delivery failed", error);
    return Response.json({ error: error instanceof Error ? error.message : "Push delivery failed" }, { status: 500, headers: corsHeaders });
  }
});

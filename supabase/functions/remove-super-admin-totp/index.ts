import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://dreamartz.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const SUPER_ADMIN_ID = "d3f98e56-9f68-4bae-b430-6fa65a414851";
const SUPER_ADMIN_EMAIL = "nitinkmr69@gmail.com";
const FACTOR_ID = "212a6b00-2810-4d39-8a7d-7929c100f262";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function readJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
  } catch {
    return null;
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json(401, { error: "Authentication required" });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) return json(503, { error: "Server configuration unavailable" });

  const token = authorization.slice(7);
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user || userData.user.id !== SUPER_ADMIN_ID ||
      userData.user.email?.toLowerCase() !== SUPER_ADMIN_EMAIL) {
    return json(403, { error: "Super Admin access required" });
  }

  const claims = readJwtPayload(token);
  const amr = Array.isArray(claims?.amr) ? claims.amr as Array<Record<string, unknown>> : [];
  if (claims?.sub !== SUPER_ADMIN_ID || amr[0]?.method !== "otp") {
    return json(403, { error: "A verified Super Admin email-code session is required" });
  }

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await adminClient.auth.admin.mfa.deleteFactor({
    id: FACTOR_ID,
    userId: SUPER_ADMIN_ID,
  });
  if (error && !error.message.toLowerCase().includes("not found")) {
    console.error("Super Admin factor removal failed:", error.message);
    return json(500, { error: "The old authenticator could not be removed. Please retry." });
  }

  return json(200, { success: true, message: "The old unverified authenticator factor was removed." });
});

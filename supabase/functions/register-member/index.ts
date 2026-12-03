import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const accountTypes = [
  "model",
  "brand",
  "agency",
  "photographer",
  "makeup_artist",
  "stylist",
] as const;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

function cleanString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result.length > 0 && result.length <= max ? result : null;
}

function validIndianMobile(value: unknown): value is string {
  return typeof value === "string" &&
    /^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(value.trim());
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let payload: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 16_384) return json(413, { error: "Request too large" });
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json(400, { error: "Invalid registration details" });
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: "Invalid registration details" });
  }

  const email = cleanString(payload.email, 255)?.toLowerCase();
  const password = typeof payload.password === "string" ? payload.password : "";
  const fullName = cleanString(payload.full_name, 120);
  const accountType = payload.account_type;
  const city = cleanString(payload.city, 80);
  const state = cleanString(payload.state, 80);
  const country = cleanString(payload.country, 80);
  const contactPhone = typeof payload.contact_phone === "string"
    ? payload.contact_phone.trim()
    : "";
  const whatsappNumber = typeof payload.whatsapp_number === "string"
    ? payload.whatsapp_number.trim()
    : "";

  if (
    !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 || password.length > 72 ||
    !/[A-Za-z]/.test(password) || !/[0-9]/.test(password) ||
    !fullName || fullName.length < 2 ||
    !accountTypes.includes(accountType as typeof accountTypes[number]) ||
    !city || city.length < 2 || !state || state.length < 2 ||
    !country || country.length < 2
  ) {
    return json(400, { error: "Please check the registration details." });
  }

  if (
    (accountType === "model" || accountType === "agency") &&
    (!validIndianMobile(contactPhone) || !validIndianMobile(whatsappNumber))
  ) {
    return json(400, { error: "Valid contact and WhatsApp numbers are required for model and agency accounts." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Registration function is missing required server configuration.");
    return json(503, { error: "Registration is temporarily unavailable." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const auth = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = crypto.randomUUID();
  const { error: tokenError } = await admin.from("registration_tokens").insert({
    token_id: token,
    email,
    full_name: fullName,
    account_type: accountType,
    city,
    state,
    country,
    contact_phone: accountType === "model" || accountType === "agency" ? contactPhone : null,
    whatsapp_number: accountType === "model" || accountType === "agency" ? whatsappNumber : null,
  });

  if (tokenError) {
    console.error("Registration token creation failed:", tokenError.code);
    return json(503, { error: "Registration is temporarily unavailable." });
  }

  const siteUrl = Deno.env.get("SITE_URL") ?? "https://dreamartz.vercel.app";
  const { data, error: signupError } = await auth.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: new URL("/login", siteUrl).toString(),
      data: { registration_token: token },
    },
  });

  if (signupError || !data.user) {
    await admin.from("registration_tokens").delete().eq("token_id", token);
    if (signupError) console.error("Supabase Auth signup failed:", signupError.code);
    // Keep the response generic so the endpoint does not disclose whether an email is registered.
    return json(200, {
      accepted: true,
      message: "If registration can be completed, a confirmation email will be sent.",
    });
  }

  return json(200, {
    accepted: true,
    message: "Check your email for the confirmation link.",
  });
});

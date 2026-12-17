import { createClient } from "npm:@supabase/supabase-js@2";
import { signupResult } from "./result.ts";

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
  "guardian",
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
  const gender = payload.gender;
  const birthDate = cleanString(payload.birth_date, 10);
  const contactPhoneRaw = cleanString(payload.contact_phone, 32);
  const whatsappRaw = cleanString(payload.whatsapp_number, 32);
  const normalizePhone = (value: string | null) => value?.replace(/[\\s().-]/g, "") ?? null;
  const contactPhone = normalizePhone(contactPhoneRaw);
  const whatsappNumber = normalizePhone(whatsappRaw);

  if (
    !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 || password.length > 72 ||
    !/[A-Za-z]/.test(password) || !/[0-9]/.test(password) ||
    !fullName || fullName.length < 2 ||
    !accountTypes.includes(accountType as typeof accountTypes[number])
  ) {
    return json(400, { error: "Please check the registration details." });
  }

  if (accountType === "model") {
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return json(400, { error: "Date of birth is required for model accounts." });
    const dob = new Date(`${birthDate}T00:00:00Z`);
    if (Number.isNaN(dob.getTime()) || dob.toISOString().slice(0, 10) !== birthDate || dob >= new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z")) return json(400, { error: "Enter a valid date of birth." });
    let age = new Date().getUTCFullYear() - dob.getUTCFullYear();
    const today = new Date();
    if (today.getUTCMonth() < dob.getUTCMonth() || (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate())) age--;
    if (age < 18) return json(400, { error: "People under 18 must be registered by a parent or legal guardian through the Child Artist section." });
    if (!contactPhone || !/^\\+[1-9]\\d{7,14}$/.test(contactPhone) || !whatsappNumber || !/^\\+[1-9]\\d{7,14}$/.test(whatsappNumber)) {
      return json(400, { error: "Enter valid mobile and WhatsApp numbers with + and country calling code." });
    }
    if (!["female", "male", "non_binary", "other"].includes(String(gender))) {
      return json(400, { error: "Select a valid gender for your model profile." });
    }
  } else if (gender || birthDate || contactPhoneRaw || whatsappRaw) {
    return json(400, { error: "Date of birth and gender are only collected for model accounts." });
  }


  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Registration function is missing required server configuration.");
    return json(503, { code: "registration_unavailable", error: "Registration is temporarily unavailable." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const auth = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Rejected applications may be resubmitted with the same email.
  let rejectedExistingUser: { id: string } | null = null;
  for (let page = 1; page <= 20 && !rejectedExistingUser; page++) {
    const { data: usersPage, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (listError) {
      console.error("Unable to check existing registration identity:", listError.message);
      return json(503, { code: "registration_unavailable", error: "Registration is temporarily unavailable." });
    }
    const match = usersPage.users.find((user) => user.email?.toLowerCase() === email);
    if (match) {
      const { data: existingProfile, error: profileError } = await admin
        .from("profiles").select("approval_status,account_type").eq("id", match.id).maybeSingle();
      if (profileError) {
        console.error("Existing account status lookup failed:", profileError.code);
        return json(503, { code: "registration_unavailable", error: "Registration is temporarily unavailable." });
      }
      if (existingProfile?.approval_status === "rejected") {
        if (existingProfile.account_type !== accountType) {
          return json(409, { code: "account_category_unchanged", error: "This rejected account can be resubmitted using its original account category. Please contact DREAMARTZ if you need to change it." });
        }
        rejectedExistingUser = { id: match.id };
      }
      break;
    }
    if (usersPage.users.length < 1000) break;
  }

  const token = crypto.randomUUID();
  const { error: tokenError } = await admin.from("registration_tokens").insert({
    token_id: token,
    email,
    full_name: fullName,
    account_type: accountType,
    city: null,
    state: null,
    country: "India",
    contact_phone: accountType === "model" ? contactPhone : null,
    whatsapp_number: accountType === "model" ? whatsappNumber : null,
    gender: accountType === "model" ? gender : null,
    clothing_size: null,
    hair_colour: null,
    eye_colour: null,
    experience_years: null,
    birth_date: accountType === "model" ? birthDate : null,
  });

  if (tokenError) {
    console.error("Registration token creation failed:", tokenError.code);
    return json(503, { code: "registration_unavailable", error: "Registration is temporarily unavailable." });
  }

  if (rejectedExistingUser) {
    const { error: resubmitError } = await admin.rpc("resubmit_rejected_member_account", {
      _user_id: rejectedExistingUser.id, _token_id: token,
    });
    if (resubmitError) {
      await admin.from("registration_tokens").delete().eq("token_id", token);
      console.error("Rejected account resubmission failed:", resubmitError.code);
      return json(400, { code: "resubmission_failed", error: "We couldn't resubmit this account. Please check your details or contact DREAMARTZ." });
    }
    const { error: passwordError } = await admin.auth.admin.updateUserById(rejectedExistingUser.id, { password });
    if (passwordError) {
      console.error("Resubmitted account password update failed:", passwordError.message);
      return json(503, { code: "password_update_failed", error: "Your application was resubmitted, but we couldn't update the password. Please use Forgot Password to set a new password." });
    }
    return json(200, { accepted: true, user_created: false, message: "Your application has been resubmitted and is pending administrator review." });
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

  const result = signupResult(data.user, signupError);
  if (result.status !== 200) {
    const { error: cleanupError } = await admin.from("registration_tokens").delete().eq("token_id", token);
    console.error("Registration failed", { code: signupError?.code ?? "no_created_user", status: signupError?.status ?? null });
    if (cleanupError) console.error("Registration token cleanup failed:", cleanupError.code);
  }
  return json(result.status, result.body);
});

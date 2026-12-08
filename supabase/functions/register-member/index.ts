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

function normalizeInternationalPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}

function optionalInteger(value: unknown, min: number, max: number): { value: number | null; valid: boolean } {
  if (value === undefined || value === null || value === "") return { value: null, valid: true };
  if (typeof value === "string" && !/^\d{1,3}$/.test(value.trim())) return { value: null, valid: false };
  const parsed = typeof value === "number" ? value : Number(value);
  const valid = Number.isInteger(parsed) && parsed >= min && parsed <= max;
  return { value: valid ? parsed : null, valid };
}

function optionalText(value: unknown, max: number): { value: string | null; valid: boolean } {
  if (value === undefined || value === null || value === "") return { value: null, valid: true };
  if (typeof value !== "string") return { value: null, valid: false };
  const cleaned = value.trim();
  return { value: cleaned || null, valid: cleaned.length <= max };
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
  const contactPhone = normalizeInternationalPhone(payload.contact_phone) ?? "";
  const whatsappNumber = normalizeInternationalPhone(payload.whatsapp_number) ?? "";
  const gender = payload.gender;
  const birthDate = cleanString(payload.birth_date, 10);
  const height = optionalInteger(payload.height_cm, 100, 230);
  const bust = optionalInteger(payload.bust_cm, 40, 180);
  const chest = optionalInteger(payload.chest_cm, 40, 180);
  const waist = optionalInteger(payload.waist_cm, 35, 160);
  const hips = optionalInteger(payload.hips_cm, 50, 180);
  const experience = optionalInteger(payload.experience_years, 0, 80);
  const clothingSize = optionalText(payload.clothing_size, 30);
  const hairColour = optionalText(payload.hair_colour, 50);
  const eyeColour = optionalText(payload.eye_colour, 50);
  const hasModelDetails = [payload.gender, payload.height_cm, payload.bust_cm, payload.chest_cm, payload.waist_cm, payload.hips_cm, payload.clothing_size, payload.hair_colour, payload.eye_colour, payload.experience_years]
    .some((value) => value !== undefined && value !== null && value !== "");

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
    (!contactPhone || !whatsappNumber)
  ) {
    return json(400, { error: "Enter both phone numbers in international format, including + and the country calling code." });
  }
  if (accountType === "model") {
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return json(400, { error: "Date of birth is required for model accounts." });
    const dob = new Date(`${birthDate}T00:00:00Z`);
    if (Number.isNaN(dob.getTime()) || dob.toISOString().slice(0, 10) !== birthDate || dob >= new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z")) return json(400, { error: "Enter a valid date of birth." });
    let age = new Date().getUTCFullYear() - dob.getUTCFullYear();
    const today = new Date();
    if (today.getUTCMonth() < dob.getUTCMonth() || (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate())) age--;
    if (age < 18) return json(400, { error: "People under 18 must be registered by a parent or legal guardian through the Child Artist section." });
    if (!["female", "male", "non_binary", "other"].includes(String(gender))) {
      return json(400, { error: "Select a valid gender for your model profile." });
    }
    if (![height, bust, chest, waist, hips, experience].every((field) => field.valid) ||
        !clothingSize.valid || !hairColour.valid || !eyeColour.valid) {
      return json(400, { error: "Please check the optional model measurements and profile details." });
    }
    if ((gender === "female" && chest.value !== null) || (gender === "male" && bust.value !== null)) {
      return json(400, { error: "The submitted model details do not match the selected form." });
    }
  } else if (hasModelDetails) {
    return json(400, { error: "Model-specific details can only be submitted for model accounts." });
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
    city,
    state,
    country,
    contact_phone: accountType === "model" || accountType === "agency" ? contactPhone : null,
    whatsapp_number: accountType === "model" || accountType === "agency" ? whatsappNumber : null,
    gender: accountType === "model" ? gender : null,
    height_cm: accountType === "model" ? height.value : null,
    bust_cm: accountType === "model" ? bust.value : null,
    chest_cm: accountType === "model" ? chest.value : null,
    waist_cm: accountType === "model" ? waist.value : null,
    hips_cm: accountType === "model" ? hips.value : null,
    clothing_size: accountType === "model" ? clothingSize.value : null,
    hair_colour: accountType === "model" ? hairColour.value : null,
    eye_colour: accountType === "model" ? eyeColour.value : null,
    experience_years: accountType === "model" ? experience.value : null,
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

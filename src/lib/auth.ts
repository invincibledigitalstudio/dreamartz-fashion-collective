import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type AccountType = Database["public"]["Enums"]["account_type"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export const ACCOUNT_TYPES: { value: AccountType; label: string; blurb: string }[] = [
  { value: "model", label: "Model", blurb: "Build your portfolio and apply to castings." },
  { value: "brand", label: "Brand", blurb: "Post castings and discover new faces." },
  { value: "agency", label: "Agency / Casting", blurb: "Search approved models and manage casting talent." },
  { value: "photographer", label: "Photographer", blurb: "Showcase your work and get booked." },
  { value: "makeup_artist", label: "Makeup Artist", blurb: "Join shoots, shows and campaigns." },
  { value: "stylist", label: "Stylist", blurb: "Style editorials and brand stories." },
  { value: "guardian", label: "Parent / Guardian", blurb: "Create and manage profiles for child artists under your care." },
];

export const accountTypeLabel = (t: AccountType | null | undefined) =>
  ACCOUNT_TYPES.find((a) => a.value === t)?.label ?? "Not chosen yet";

const accountTypeValues = ACCOUNT_TYPES.map((a) => a.value) as [AccountType, ...AccountType[]];

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(255);

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

const internationalPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s().-]/g, ""))
  .pipe(
    z.string().regex(
      /^\+[1-9]\d{7,14}$/,
      "Enter the full international number, including + and country calling code (for example, +919876543210)"
    )
  );

const optionalMeasurement = (min: number, max: number, label: string) =>
  z.string().trim().optional().default("").refine(
    (value) => value === "" || (/^\d{1,3}$/.test(value) && Number(value) >= min && Number(value) <= max),
    `Enter a valid ${label} between ${min} and ${max} cm`
  );

const optionalYears = z.string().trim().optional().default("").refine(
  (value) => value === "" || (/^\d{1,2}$/.test(value) && Number(value) >= 0 && Number(value) <= 80),
  "Enter a number of years between 0 and 80"
);

const optionalModelText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is too long`).optional().default("");

const baseProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120, "Name is too long"),

  account_type: z.enum(accountTypeValues, {
    errorMap: () => ({ message: "Choose an account type" }),
  }),

  city: z.string().trim().min(2, "Enter your city").max(80, "City is too long"),

  state: z.string().trim().min(2, "Enter your state, province or region").max(80, "State is too long"),

  country: z.string().trim().min(2, "Enter your country").max(80, "Country is too long"),

  contact_phone: z.string().trim().optional().default(""),

  whatsapp_number: z.string().trim().optional().default(""),
});

const validateModelPhoneDetails = (
  data: z.infer<typeof baseProfileSchema>,
  ctx: z.RefinementCtx
) => {
  if (data.account_type === "model" || data.account_type === "agency") {
    if (!data.contact_phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contact_phone"],
        message: "Contact phone number is required for models and agencies",
      });
    } else if (!internationalPhoneSchema.safeParse(data.contact_phone).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contact_phone"],
        message: "Enter a valid international number with + and country calling code",
      });
    }

    if (!data.whatsapp_number) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["whatsapp_number"],
        message: "WhatsApp number is required for models and agencies",
      });
    } else if (!internationalPhoneSchema.safeParse(data.whatsapp_number).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["whatsapp_number"],
        message: "Enter a valid international number with + and country calling code",
      });
    }
  }
};

// Keep the base object separate: Zod refinements return a effects schema,
// which cannot be extended with .extend().
export const profileSchema = baseProfileSchema.superRefine(validateModelPhoneDetails);

// Account editing validates public profile details only; private model contact
// numbers are not part of this form and must not be required here.
export const accountDetailsSchema = baseProfileSchema.pick({
  full_name: true,
  account_type: true,
  city: true,
  state: true,
  country: true,
});

export const signUpSchema = baseProfileSchema
  .extend({
    email: emailSchema,
    password: passwordSchema,
    birth_date: z.string().optional().default(""),
    gender: z.enum(["female", "male", "non_binary", "other"]).optional(),
    height_cm: optionalMeasurement(100, 230, "height"),
    bust_cm: optionalMeasurement(40, 180, "bust"),
    chest_cm: optionalMeasurement(40, 180, "chest"),
    waist_cm: optionalMeasurement(35, 160, "waist"),
    hips_cm: optionalMeasurement(50, 180, "hip"),
    clothing_size: optionalModelText(30, "Clothing size"),
    hair_colour: optionalModelText(50, "Hair colour"),
    eye_colour: optionalModelText(50, "Eye colour"),
    experience_years: optionalYears,
  })
  .superRefine((data, ctx) => {
    validateModelPhoneDetails(data, ctx);
    if (data.account_type === "model") {
      if (!data.birth_date || !/^\\d{4}-\\d{2}-\\d{2}$/.test(data.birth_date) || Number.isNaN(Date.parse(`${data.birth_date}T00:00:00`))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["birth_date"], message: "Date of birth is required." });
      } else {
        const today = new Date();
        const birth = new Date(`${data.birth_date}T00:00:00`);
        let age = today.getFullYear() - birth.getFullYear();
        if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
        if (birth >= new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["birth_date"], message: "Enter a date in the past." });
        } else if (age < 18) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["birth_date"], message: "Models must be 18 or older. A parent or legal guardian must create a Child Artist profile for anyone under 18." });
        }
      }
    }
    if (data.account_type === "model" && !data.gender) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["gender"],
        message: "Select your gender",
      });
    }
    if (data.account_type !== "model" && data.gender) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["gender"],
        message: "Gender details are only collected for model accounts",
      });
    }
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

/** Only allow same-site paths as a post-sign-in destination. */
export function safeRedirect(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\"))
    return fallback;
  return value;
}

export type FieldErrors = {
  full_name?: string;
  account_type?: string;
  city?: string;
  state?: string;
  country?: string;
  contact_phone?: string;
  whatsapp_number?: string;
  gender?: string;
  birth_date?: string;
  height_cm?: string;
  bust_cm?: string;
  chest_cm?: string;
  waist_cm?: string;
  hips_cm?: string;
  clothing_size?: string;
  hair_colour?: string;
  eye_colour?: string;
  experience_years?: string;
  email?: string;
  password?: string;
  form?: string;
};

export function firstError(error: z.ZodError): FieldErrors {
  const out: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }

  return out as FieldErrors;
}

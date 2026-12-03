import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type AccountType = Database["public"]["Enums"]["account_type"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export const ACCOUNT_TYPES: { value: AccountType; label: string; blurb: string }[] = [
  { value: "model", label: "Model", blurb: "Build your portfolio and apply to castings." },
  { value: "brand", label: "Brand", blurb: "Post castings and discover new faces." },
  { value: "agency", label: "Agency", blurb: "Manage your roster and scout talent." },
  { value: "photographer", label: "Photographer", blurb: "Showcase your work and get booked." },
  { value: "makeup_artist", label: "Makeup Artist", blurb: "Join shoots, shows and campaigns." },
  { value: "stylist", label: "Stylist", blurb: "Style editorials and brand stories." },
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
  .transform((value) => value.replace(/[\\s().-]/g, ""))
  .pipe(
    z.string().regex(
      /^\\+[1-9]\\d{7,14}$/,
      "Enter the full international number, including + and country calling code (for example, +919876543210)"
    )
  );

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
  })
  .superRefine(validateModelPhoneDetails);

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

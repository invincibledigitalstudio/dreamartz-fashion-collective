import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type ModelProfileRow = Database["public"]["Tables"]["model_profiles"]["Row"] & { approval_status?: string; bust_cm?: number | null; chest_cm?: number | null; waist_cm?: number | null; hips_cm?: number | null; clothing_size?: string | null; hair_colour?: string | null; eye_colour?: string | null };
export type ModelPhotoRow = Database["public"]["Tables"]["model_photos"]["Row"];

export const MODEL_PHOTOS_BUCKET = "model-photos";
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PORTFOLIO_PHOTOS = 7;
export const PREMIUM_PORTFOLIO_PHOTOS = 20;
export const portfolioLimitMessage = (limit: number) => `You have reached your portfolio limit of ${limit} photos. Please delete an existing photo to upload another.`;
export const PORTFOLIO_LIMIT_MESSAGE = portfolioLimitMessage(MAX_PORTFOLIO_PHOTOS);

export const portfolioCounter = (count: number, limit = MAX_PORTFOLIO_PHOTOS) => `${count} / ${limit} photos uploaded`;

/** Keep only as many selected files as fit in the free portfolio slots; the rest are skipped. */
export function fitToRemainingSlots<T>(files: T[], currentCount: number, limit = MAX_PORTFOLIO_PHOTOS): { accepted: T[]; skipped: number } {
  const free = Math.max(0, limit - currentCount);
  const accepted = files.slice(0, free);
  return { accepted, skipped: files.length - accepted.length };
}

/** True when the database refused a photo because the portfolio is full. */
export const isPortfolioLimitError = (error: unknown) =>
  typeof error === "object" && error !== null && String((error as { message?: unknown }).message ?? "").includes("PORTFOLIO_LIMIT_REACHED");
export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const MODEL_CATEGORIES = [
  "Runway",
  "Editorial",
  "Commercial",
  "Print",
  "Campaign",
  "Bridal",
  "Ethnic wear",
  "Beauty",
  "Fitness",
  "Plus size",
  "Petite",
  "Promotional",
] as const;

export const GENDERS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non_binary", label: "Non-binary" },
  { value: "other", label: "Other" },
] as const;

export const genderLabel = (g: string | null | undefined) => GENDERS.find((x) => x.value === g)?.label ?? null;

/** Database measurements remain stored in whole centimetres; member-facing forms use inches. */
export const cmToInches = (value: number | null | undefined): number | null =>
  value == null ? null : Math.round((value / 2.54) * 10) / 10;

export const inchesToCm = (value: number | null | undefined): number | null =>
  value == null || !Number.isFinite(value) ? null : Math.round(value * 2.54);

/** Split a comma-separated list into clean, unique tags. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(",")) {
    const tag = raw.trim().replace(/\s+/g, " ");
    const key = tag.toLowerCase();
    if (tag && !seen.has(key)) {
      seen.add(key);
      out.push(tag);
    }
  }
  return out;
}

/** Accepts "@handle", "handle" or an Instagram link; returns a full https link or null. */
export function normalizeInstagram(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/\/+$/, "");
  return `https://instagram.com/${handle}`;
}

/** Adds https:// when the scheme is missing; returns null for empty input. */
export function normalizeWebsite(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** True only for plain web links — used before rendering any member-provided link. */
export const isWebLink = (url: string | null | undefined): url is string =>
  typeof url === "string" && /^https?:\/\/[^\s]+$/i.test(url);

const webLink = z
  .string()
  .trim()
  .min(1, "Enter a portfolio or website link")
  .max(300, "Link is too long")
  .refine((v) => isWebLink(v) && URL.canParse(v), "Enter a valid web link");

// Empty, null and omitted social/portfolio links are all valid.
const optionalWebLink = z.preprocess(
  (value) => value == null || (typeof value === "string" && value.trim() === "") ? null : value,
  webLink.nullable(),
);

const today = () => new Date().toISOString().slice(0, 10);

const requiredPhone = z.string().trim().transform((value) => value.replace(/[\s().-]/g, "")).pipe(
  z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid international number with + and country code")
);

const requiredInches = (min: number, max: number, label: string) =>
  z.number({ invalid_type_error: `Enter your ${label} measurement` })
    .min(min, `${label} must be between ${min} and ${max} inches`)
    .max(max, `${label} must be between ${min} and ${max} inches`);

const optionalInches = (min: number, max: number, label: string) =>
  z.number().nullable().refine((value) => value === null || (value >= min && value <= max), `${label} must be between ${min} and ${max} inches`);

const adultBirthDate = (value: string) => {
  const birth = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  if (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate())) age--;
  return age >= 18;
};

export const modelProfileSchema = z.object({
  bio: z.string().trim().max(2000, "Keep your biography under 2,000 characters").default(""),
  // Location is collected during account registration and is not editable in this form.
  // Older accounts may not have location values; do not block profile completion for them.
  city: z.string().trim().max(80).optional().default(""),
  state: z.string().trim().max(80).optional().default(""),
  country: z.string().trim().max(80).optional().default("India"),
  contact_phone: requiredPhone,
  whatsapp_number: requiredPhone,
  experience_years: z.coerce.number().int("Use whole years").min(0, "Experience can't be negative").max(80),
  categories: z.array(z.enum(MODEL_CATEGORIES)).min(1, "Select at least one modelling category").max(12),
  skills: z.array(z.string().min(1).max(40)).min(1, "Enter at least one skill").max(20),
  gender: z.enum(["female", "male", "non_binary", "other"]),
  show_gender: z.boolean(),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date").refine((d) => d < today(), "Birth date must be in the past").refine((d) => d >= "1920-01-01", "Enter a valid birth date").refine(adultBirthDate, "Model accounts require an age of 18 or above"),
  show_age: z.boolean(),
  height_in: requiredInches(39.4, 90.6, "height"),
  show_height: z.boolean(),
  bust_in: optionalInches(15.7, 70.9, "Bust"),
  chest_in: optionalInches(15.7, 70.9, "Chest"),
  waist_in: requiredInches(13.8, 63, "waist"),
  hips_in: requiredInches(19.7, 70.9, "hips"),
  clothing_size: z.string().trim().min(1, "Enter your clothing / dress size").max(30),
  hair_colour: z.string().trim().min(1, "Enter your hair colour").max(50),
  eye_colour: z.string().trim().min(1, "Enter your eye colour").max(50),
  instagram_url: optionalWebLink,
  website_url: optionalWebLink,
}).superRefine((data, ctx) => {
  if (data.gender === "female" && data.bust_in === null) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["bust_in"], message: "Enter your bust measurement" });
  if (data.gender === "male" && data.chest_in === null) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["chest_in"], message: "Enter your chest measurement" });
  if ((data.gender === "non_binary" || data.gender === "other") && data.bust_in === null && data.chest_in === null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["bust_in"], message: "Enter your bust or chest measurement" });
  }
});
export type ModelProfileInput = z.infer<typeof modelProfileSchema>;

export const captionSchema = z.string().trim().max(200, "Keep captions under 200 characters");

/** Returns an error message for a file that can't be uploaded, or null if it's fine. */
export function photoFileError(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) return "Use JPG, PNG or WebP photos";
  if (file.size > MAX_PHOTO_BYTES) return "Each photo must be 10 MB or smaller";
  return null;
}

export function photoExtension(type: string): string {
  return type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
}

/** Move a photo one place earlier/later; returns only the rows whose order changes (empty at the ends). */
export function movePhoto<T extends { id: string; sort_order: number }>(
  photos: T[],
  id: string,
  direction: -1 | 1,
): { id: string; sort_order: number }[] {
  const sorted = [...photos].sort((a, b) => a.sort_order - b.sort_order);
  const i = sorted.findIndex((p) => p.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= sorted.length) return [];
  [sorted[i], sorted[j]] = [sorted[j]!, sorted[i]!];
  return sorted.map((p, index) => ({ id: p.id, sort_order: index })).filter((p, index) => sorted[index]!.sort_order !== index);
}

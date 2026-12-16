import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type ModelProfileRow = Database["public"]["Tables"]["model_profiles"]["Row"] & { approval_status?: string };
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
  .max(300, "Link is too long")
  .refine((v) => isWebLink(v) && URL.canParse(v), "Enter a valid web link")
  .nullable();

const today = () => new Date().toISOString().slice(0, 10);

export const modelProfileSchema = z.object({
  bio: z.string().trim().max(2000, "Keep your biography under 2,000 characters"),
  experience_years: z.coerce
    .number({ invalid_type_error: "Enter a number of years" })
    .int("Use whole years")
    .min(0, "Experience can't be negative")
    .max(80, "Enter up to 80 years"),
  categories: z.array(z.enum(MODEL_CATEGORIES)).max(12),
  skills: z.array(z.string().max(40, "Each skill must be 40 characters or fewer")).max(20, "Add up to 20 skills"),
  gender: z.enum(["female", "male", "non_binary", "other"]).nullable(),
  show_gender: z.boolean(),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
    .refine((d) => d < today(), "Birth date must be in the past")
    .refine((d) => d >= "1920-01-01", "Enter a valid birth date")
    .nullable(),
  show_age: z.boolean(),
  height_in: z.coerce
    .number({ invalid_type_error: "Enter your height in inches" })
    .min(39.4, "Height must be between 39.4 and 90.6 inches")
    .max(90.6, "Height must be between 39.4 and 90.6 inches")
    .refine((value) => Math.round(value * 10) === value * 10, "Use up to one decimal place")
    .nullable(),
  show_height: z.boolean(),
  instagram_url: webLink,
  website_url: webLink,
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

import { z } from "zod";

export const CHILD_PHOTOS_BUCKET = "child-artist-photos";
export const CHILD_PHOTO_LIMIT = 7;
export const CHILD_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const CHILD_GENDERS = ["female", "male", "non_binary", "other"] as const;
export const childProfileSchema = z.object({
  child_name: z.string().trim().min(2).max(120),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.enum(CHILD_GENDERS),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(1).max(80),
  country: z.string().trim().min(1).max(80),
  bio: z.string().trim().max(2000),
  talent_categories: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  skills: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  guardian_consent: z.literal(true),
});

export function childPhotoError(file: { type: string; size: number }): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Use JPG, PNG or WebP photos.";
  if (file.size <= 0 || file.size > CHILD_PHOTO_MAX_BYTES) return "Each photo must be between 1 byte and 10 MB.";
  return null;
}

export function childPhotoSlots<T>(files: T[], count: number) {
  return files.slice(0, Math.max(0, CHILD_PHOTO_LIMIT - count));
}

export type ChildPhoto = { id: string; child_id: string; storage_path: string; sort_order: number; approval_status: string; url?: string };
export type SafeChildArtist = {
  id: string; child_name: string; age_years: number; gender: string;
  city: string; state: string; country: string; bio: string;
  talent_categories: string[]; skills: string[];
};
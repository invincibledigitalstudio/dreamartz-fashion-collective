import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { MODEL_PHOTOS_BUCKET } from "./model-profile";

export type PublicModelProfile = {
  id: string;
  full_name: string;
  city: string | null;
  country: string | null;
  bio: string;
  gender: string | null;
  age_years: number | null;
  height_in: number | null;
  categories: string[];
  skills: string[];
  experience_years: number;
  bust_in: number | null;
  chest_in: number | null;
  waist_in: number | null;
  hips_in: number | null;
  clothing_size: string | null;
  hair_colour: string | null;
  eye_colour: string | null;
  instagram_url: string | null;
  website_url: string | null;
  is_premium: boolean;
  is_founding_member: boolean;
  avatar_url: string | null;
  /** thumbUrl is for galleries; fullUrl is loaded only when a visitor opens the photo. */
  photos: { id: string; caption: string; thumbUrl: string; fullUrl: string; width: number | null; height: number | null }[];
};

const SIGNED_URL_SECONDS = 60 * 60;

/** Public read of a model profile. Returns null when the profile is hidden, missing or not a model account. */
export const getPublicModelProfile = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ modelId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<PublicModelProfile | null> => {
    if (!z.string().uuid().safeParse(data.modelId).success) return null;

    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const serverUrl = process.env["SUPABASE_URL"]!;
    // Visitors' browsers must load images from the public address, not the server-side one.
    const browserUrl = process.env["VITE_SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"] ?? serverUrl;
    const db = createClient<Database>(serverUrl, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    const { data: rows, error } = await db.rpc("get_public_model_profile", { _model_id: data.modelId });
    if (error) throw new Error("We couldn't load this profile right now.");
    // The connected database may lag the prepared measurement/badge projections.
    type ProjectedProfile = Database["public"]["Functions"]["get_public_model_profile"]["Returns"][number] & Partial<Omit<PublicModelProfile, "photos" | "avatar_url">>;
    const profile = rows?.[0] as ProjectedProfile | undefined;
    if (!profile) return null;

    const mediaEndpoint = `${serverUrl.replace(/\/$/, "")}/functions/v1/public-model-media`;
    const mediaResponse = await fetch(mediaEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ modelId: profile.id }),
      cache: "no-store",
    });
    if (!mediaResponse.ok) throw new Error("We couldn't load this profile's photos right now.");
    const media = await mediaResponse.json() as {
      avatar_url: string | null;
      photos: { id: string; caption: string | null; thumbUrl: string; fullUrl: string; width: number | null; height: number | null }[];
    };

    return {
      id: profile.id,
      full_name: profile.full_name,
      city: profile.city,
      country: profile.country,
      bio: profile.bio,
      gender: profile.gender,
      age_years: profile.age_years,
      height_in: profile.height_in ?? null,
      categories: profile.categories ?? [],
      skills: profile.skills ?? [],
      experience_years: profile.experience_years,
      bust_in: profile.bust_in ?? null,
      chest_in: profile.chest_in ?? null,
      waist_in: profile.waist_in ?? null,
      hips_in: profile.hips_in ?? null,
      clothing_size: profile.clothing_size ?? null,
      hair_colour: profile.hair_colour ?? null,
      eye_colour: profile.eye_colour ?? null,
      instagram_url: profile.instagram_url,
      website_url: profile.website_url,
      is_premium: profile.is_premium === true,
      is_founding_member: profile.is_founding_member === true,
      avatar_url: media.avatar_url,
      photos: (media.photos ?? []).map((p) => ({ id: p.id, caption: p.caption ?? "", thumbUrl: p.thumbUrl, fullUrl: p.fullUrl, width: p.width, height: p.height })),
    };
  });

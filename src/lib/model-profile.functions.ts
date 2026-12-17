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
    const profile = rows?.[0];
    if (!profile) return null;

    const mediaEndpoint = `${serverUrl.replace(/\\/$/, "")}/functions/v1/public-model-media`;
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
      height_in: profile.height_in,
      categories: profile.categories ?? [],
      skills: profile.skills ?? [],
      experience_years: profile.experience_years,
      bust_in: profile.bust_in,
      chest_in: profile.chest_in,
      waist_in: profile.waist_in,
      hips_in: profile.hips_in,
      clothing_size: profile.clothing_size,
      hair_colour: profile.hair_colour,
      eye_colour: profile.eye_colour,
      instagram_url: profile.instagram_url,
      website_url: profile.website_url,
      is_premium: Boolean(profile.is_premium),
      is_founding_member: Boolean(profile.is_founding_member),
      avatar_url: (profile.avatar_thumb_path ? urls.get(profile.avatar_thumb_path) : null) ?? (profile.avatar_path ? urls.get(profile.avatar_path) ?? null : null),
      photos: (photos ?? []).flatMap((p) => {
        const fullUrl = urls.get(p.storage_path);
        if (!fullUrl) return [];
        const thumbUrl = (p.thumb_path && urls.get(p.thumb_path)) || fullUrl;
        return [{ id: p.id, caption: p.caption, thumbUrl, fullUrl, width: p.width, height: p.height }];
      }),
    };
  });

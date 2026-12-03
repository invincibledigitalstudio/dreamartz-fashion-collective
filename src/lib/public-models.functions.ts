import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export type PublicModelCard = {
  id: string;
  full_name: string;
  city: string | null;
  country: string | null;
  bio: string;
  categories: string[];
  skills: string[];
  avatar_url: string | null;
  is_premium: boolean;
  is_founding_member: boolean;
  created_at: string | null;
};

type PublicModelRow = Omit<PublicModelCard, "avatar_url" | "is_premium" | "is_founding_member" | "created_at"> & {
  is_premium?: boolean;
  is_founding_member?: boolean;
  created_at?: string | null;
  avatar_path: string | null;
  avatar_thumb_path: string | null;
  instagram_url?: string | null;
  website_url?: string | null;
  premium_ends_at?: string | null;
};

const SIGNED_URL_SECONDS = 60 * 60;

/** Fetch only approved, public models through security-definer database functions. */
export const getPublicModelDirectory = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ section: z.enum(["premium", "new"]) }).parse(input))
  .handler(async ({ data }): Promise<PublicModelCard[]> => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    const serverUrl = process.env["SUPABASE_URL"];
    const browserUrl = process.env["VITE_SUPABASE_URL"] ?? serverUrl;
    if (!key || !serverUrl) throw new Error("The DREAMARTZ database connection is not configured.");

    const db = createClient(serverUrl, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { data: rows, error } = data.section === "premium"
      ? await db.rpc("get_premium_models")
      : await db.rpc("get_public_models");
    if (error) throw new Error("We couldn't load model profiles right now.");

    const models = (rows ?? []) as unknown as PublicModelRow[];
    const paths = models.flatMap((model) => {
      const path = model.avatar_thumb_path ?? model.avatar_path;
      return path ? [path] : [];
    });
    const signedUrls = new Map<string, string>();
    if (paths.length) {
      const { data: signed, error: signingError } = await db.storage
        .from("model-photos")
        .createSignedUrls(paths, SIGNED_URL_SECONDS);
      if (signingError) throw new Error("We couldn't load model portfolio images right now.");
      for (const item of signed ?? []) {
        if (item.path && item.signedUrl) signedUrls.set(item.path, item.signedUrl.replace(serverUrl, browserUrl));
      }
    }

    return models.map((model) => {
      const avatarPath = model.avatar_thumb_path ?? model.avatar_path;
      return {
        id: model.id,
        full_name: model.full_name,
        city: model.city,
        country: model.country,
        bio: model.bio,
        categories: model.categories ?? [],
        skills: model.skills ?? [],
        avatar_url: avatarPath ? signedUrls.get(avatarPath) ?? null : null,
        is_premium: data.section === "premium" || model.is_premium === true,
        is_founding_member: model.is_founding_member === true,
        created_at: model.created_at ?? null,
      };
    });
  });

import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CHILD_PHOTOS_BUCKET, type SafeChildArtist, type ChildPhoto } from "./child-artists";

const childIdSchema = z.object({ childId: z.string().uuid() });

// The extension contract stays separate from generated LIVE types until the
// prerequisite schema is reconciled. Every RPC independently enforces access.
export const getChildDiscovery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data, error } = await db.rpc("get_public_child_artists");
    if (error) throw new Error("Child Artists is restricted to completed Agency / Casting accounts, or is not available yet.");
    const artists = (data ?? []) as SafeChildArtist[];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return await Promise.all(artists.map(async (artist) => {
      const { data: photoRows } = await db.rpc("get_approved_child_photos", { _child_id: artist.id });
      const photos = (photoRows ?? []) as ChildPhoto[];
      if (!photos.length) return { ...artist, photos: [] as { id: string; url: string }[] };
      const { data: links } = await supabaseAdmin.storage.from(CHILD_PHOTOS_BUCKET)
        .createSignedUrls(photos.map((photo) => photo.storage_path), 60);
      return { ...artist, photos: photos.flatMap((photo, index) => {
        const url = links?.[index]?.signedUrl;
        return url ? [{ id: photo.id, url }] : [];
      }) };
    }));
  });

export const getChildDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => childIdSchema.parse(input))
  .handler(async ({ context, data }) => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data: rows, error } = await db.rpc("get_child_artist_detail", { _child_id: data.childId });
    if (error) throw new Error("This child artist profile is restricted or unavailable.");
    const child = ((rows ?? []) as SafeChildArtist[])[0];
    if (!child) return { child: null, photos: [] };
    const { data: photoRows, error: photoError } = await db.rpc("get_approved_child_photos", { _child_id: data.childId });
    if (photoError) throw new Error("Approved photos are unavailable.");
    const photos = (photoRows ?? []) as ChildPhoto[];
    if (!photos.length) return { child, photos: [] };
    // The authenticated RPC above authorizes this account AND this profile.
    // Agencies never receive direct SELECT access to storage or private rows.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: links, error: signError } = await supabaseAdmin.storage.from(CHILD_PHOTOS_BUCKET)
      .createSignedUrls(photos.map((p) => p.storage_path), 60);
    if (signError) throw new Error("Approved photos are unavailable.");
    return { child, photos: photos.flatMap((photo, index) => {
      const url = links?.[index]?.signedUrl;
      return url ? [{ id: photo.id, url }] : [];
    }) };
  });

export const startChildGuardianChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => childIdSchema.parse(input))
  .handler(async ({ context, data }) => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data: guardianId, error } = await db.rpc("start_child_guardian_chat", { _child_id: data.childId });
    if (error || typeof guardianId !== "string") throw new Error("The parent / guardian cannot be contacted from this profile.");
    return { guardianId };
  });
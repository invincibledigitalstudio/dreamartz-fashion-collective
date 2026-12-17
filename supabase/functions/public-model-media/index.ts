import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const body = await req.json().catch(() => ({}));
    const modelId = typeof body?.modelId === "string" ? body.modelId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(modelId)) {
      return json(400, { error: "A valid model ID is required." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return json(500, { error: "Media signing is not configured." });

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: profile, error: profileError } = await admin
      .from("model_profiles")
      .select("id, avatar_path, avatar_thumb_path")
      .eq("id", modelId)
      .eq("is_public", true)
      .eq("approval_status", "approved")
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json(404, { error: "Public model profile not found." });

    const { data: account, error: accountError } = await admin
      .from("profiles")
      .select("id")
      .eq("id", modelId)
      .eq("account_type", "model")
      .eq("approval_status", "approved")
      .maybeSingle();
    if (accountError) throw accountError;
    if (!account) return json(404, { error: "Public model profile not found." });

    const avatarPaths = [profile.avatar_thumb_path, profile.avatar_path].filter((x): x is string => Boolean(x));
    const { data: approvedAvatarRows, error: avatarError } = await admin
      .from("platform_media")
      .select("storage_path")
      .eq("owner_id", modelId)
      .eq("bucket_id", "model-photos")
      .eq("media_scope", "profile_avatar")
      .eq("moderation_status", "approved")
      .in("storage_path", avatarPaths);
    if (avatarError) throw avatarError;
    const approvedAvatarPaths = new Set((approvedAvatarRows ?? []).map((row) => row.storage_path));
    const allowedAvatarPaths = avatarPaths.filter((path) => approvedAvatarPaths.has(path));

    const { data: gallery, error: galleryError } = await admin
      .from("model_photos")
      .select("id, caption, storage_path, thumb_path, width, height, sort_order, created_at")
      .eq("model_id", modelId)
      .eq("moderation_status", "approved")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (galleryError) throw galleryError;

    const galleryPaths = (gallery ?? []).flatMap((photo) =>
      photo.thumb_path ? [photo.storage_path, photo.thumb_path] : [photo.storage_path],
    );
    const allPaths = [...new Set([...allowedAvatarPaths, ...galleryPaths])];
    const { data: signed, error: signError } = allPaths.length
      ? await admin.storage.from("model-photos").createSignedUrls(allPaths, 3600)
      : { data: [], error: null };
    if (signError) throw signError;

    const urlMap = new Map<string, string>();
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
    }

    const avatarUrl =
      (profile.avatar_thumb_path && urlMap.get(profile.avatar_thumb_path)) ??
      (profile.avatar_path && urlMap.get(profile.avatar_path)) ??
      null;

    return json(200, {
      avatar_url: avatarUrl,
      photos: (gallery ?? []).flatMap((photo) => {
        const fullUrl = urlMap.get(photo.storage_path);
        if (!fullUrl) return [];
        return [{
          id: photo.id,
          caption: photo.caption,
          thumbUrl: (photo.thumb_path && urlMap.get(photo.thumb_path)) || fullUrl,
          fullUrl,
          width: photo.width,
          height: photo.height,
        }];
      }),
    });
  } catch (error) {
    console.error("public-model-media failed", error);
    return json(500, { error: "Could not load public model media." });
  }
});

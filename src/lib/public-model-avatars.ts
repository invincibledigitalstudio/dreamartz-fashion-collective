import { supabase } from "@/integrations/supabase/client";

/**
 * Resolve public model avatar URLs through the server-side media function.
 * This keeps public image delivery independent of browser-side Storage signing
 * permissions while the function enforces approved/public profile visibility.
 */
export async function getPublicModelAvatarUrls(modelIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(modelIds.filter(Boolean))];
  const entries = await Promise.all(ids.map(async (modelId) => {
    const { data, error } = await supabase.functions.invoke("public-model-media", {
      body: { modelId },
    });
    if (error || !data || typeof data.avatar_url !== "string") return [modelId, null] as const;
    return [modelId, data.avatar_url] as const;
  }));
  return new Map(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1])));
}

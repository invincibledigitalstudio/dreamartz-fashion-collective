import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { roughDetailsSchema, type CastingBriefResult } from "./casting-brief";

export const createCastingBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => roughDetailsSchema.parse(input))
  .handler(async ({ data, context }): Promise<CastingBriefResult> => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("account_type")
      .eq("id", context.userId)
      .maybeSingle();
    if (profile?.account_type !== "brand") {
      return { ok: false, error: "The casting brief writer is available to brand accounts only." };
    }
    const { generateCastingBrief } = await import("./casting-brief.server");
    return generateCastingBrief(data.details, getRequest().signal);
  });

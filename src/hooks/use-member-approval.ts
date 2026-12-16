import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { pendingAccess } from "@/lib/registration";

/** The database remains the authority; this hook refreshes the visible 24-hour window. */
export function useMemberApproval(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["member-approval", userId],
    enabled: !!userId,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase.from("profiles")
        .select("approval_status, provisional_access_started_at, account_type")
        .eq("id", userId).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      let model_is_public = false;
      if (data.account_type === "model") {
        const { data: model, error: modelError } = await supabase.from("model_profiles")
          .select("is_public").eq("id", userId).maybeSingle();
        if (modelError) throw modelError;
        model_is_public = model?.is_public === true;
      }
      return { ...data, model_is_public } as {
        approval_status?: string | null;
        provisional_access_started_at?: string | null;
        account_type?: string | null;
        model_is_public: boolean;
      };
    },
  });
  return {
    ...query,
    access: pendingAccess(query.data?.approval_status, query.data?.provisional_access_started_at),
  };
}

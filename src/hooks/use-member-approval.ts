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
        .select("approval_status, provisional_access_started_at")
        .eq("id", userId).maybeSingle();
      if (error) throw error;
      return data as { approval_status?: string | null; provisional_access_started_at?: string | null } | null;
    },
  });
  return {
    ...query,
    access: pendingAccess(query.data?.approval_status, query.data?.provisional_access_started_at),
  };
}

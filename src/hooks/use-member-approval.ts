import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { pendingAccess } from "@/lib/registration";

/** Missing approval infrastructure is not approval. Owner reads remain RLS-scoped. */
export function useMemberApproval(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["member-approval", userId],
    enabled: !!userId,
    retry: false,
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase.from("profiles").select("approval_status").eq("id", userId).maybeSingle();
      if (error) throw error;
      const status = (data as { approval_status?: unknown } | null)?.approval_status;
      return typeof status === "string" ? status : null;
    },
  });
  return { ...query, access: pendingAccess(query.data) };
}
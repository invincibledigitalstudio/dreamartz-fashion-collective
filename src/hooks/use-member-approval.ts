import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { pendingAccess } from "@/lib/registration";

const db = supabase as unknown as SupabaseClient;

type MemberAccessRow = {
  account_type: string;
  approval_status: string;
  provisional_access: boolean;
  provisional_expires_at: string | null;
};

/** Access is computed by a server-side RPC and independently enforced by RLS. */
export function useMemberApproval(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["member-approval", userId],
    enabled: !!userId,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await db.rpc("get_my_member_access");
      if (error) throw error;
      return ((data ?? []) as MemberAccessRow[])[0] ?? null;
    },
  });
  return {
    ...query,
    access: pendingAccess(
      query.data?.approval_status,
      query.data?.provisional_access === true,
      query.data?.account_type,
    ),
    provisionalAccess: query.data?.provisional_access === true,
    provisionalExpiresAt: query.data?.provisional_expires_at ?? null,
  };
}
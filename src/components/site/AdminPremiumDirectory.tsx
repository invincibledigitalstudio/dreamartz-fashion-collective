import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { MemberBadges } from "./MemberBadges";
import { premiumStatus } from "@/lib/member-badges";

const db = supabase as unknown as SupabaseClient;
type Entitlement = { membership_id: string; user_id: string; full_name: string; account_type: string; status: string; source: string; starts_at: string; ends_at: string; is_founding_member: boolean };
const pageSize = 50;
export function AdminPremiumDirectory() {
  const { session } = useAuth();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const client = useQueryClient();
  const directory = useQuery({
    queryKey: ["admin-premium-directory", session?.user.id, page, filter, search],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_list_premium_memberships", { _search: search.trim() || null, _status: filter, _limit: pageSize + 1, _offset: page * pageSize });
      if (error) throw error;
      return (data ?? []) as Entitlement[];
    }, retry: false,
  });
  const mutation = useMutation({
    mutationFn: async (action: { id: string; endsAt?: string }) => {
      const { error } = action.endsAt ? await db.rpc("admin_set_premium_validity", { _membership_id: action.id, _ends_at: action.endsAt }) : await db.rpc("admin_revoke_premium_entitlement", { _membership_id: action.id });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Premium entitlement updated; account and Founding Member status unchanged.");
      await Promise.all(["admin-premium-directory", "admin-managed-members", "admin-audit-history", "public-premium-models", "home-premium-models", "discover-public-models", "public-model"].map(key => client.invalidateQueries({ queryKey: [key] })));
    }, onError: () => toast.error("Premium could not be updated. Check your Super Admin session and membership settings."),
  });
  return <div className="mt-8">
    <h2 className="font-display text-3xl">Premium members & validity</h2>
    <p className="mt-3 max-w-3xl text-sm text-muted-foreground">All Premium grants, including expired and revoked memberships. Revocation affects only the selected entitlement; it never deletes a member, profile, portfolio or Founding Member recognition. Another active grant may still provide Premium access.</p>
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      <label className="flex-1 text-sm">Search members<input className="mt-2 h-11 w-full border border-border bg-background px-3" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label>
      <label className="text-sm">Status<select className="mt-2 block h-11 w-full border border-border bg-background px-3" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}>{["all", "active", "scheduled", "expired", "cancelled", "pending"].map(s => <option key={s} value={s}>{s === "cancelled" ? "Revoked" : s[0]?.toUpperCase() + s.slice(1)}</option>)}</select></label>
    </div>
    {directory.isFetching && <p role="status" className="mt-6 text-sm text-muted-foreground">Loading Premium memberships…</p>}
    {directory.isError && <div role="alert" className="mt-6 border border-border p-5 text-sm"><p>The Premium directory is unavailable. The admin membership functions must exist and your session must have Super Admin permission.</p><Button variant="quiet" className="mt-3" onClick={() => void directory.refetch()}>Try again</Button></div>}
    {mutation.isError && <p role="alert" className="mt-4 text-sm text-destructive">The change was not saved. Your existing membership data is unchanged.</p>}
    {!directory.isError && <div className="mt-6 space-y-4">{directory.data?.slice(0, pageSize).map(row => <EntitlementRow key={row.membership_id} row={row} busy={mutation.isPending} onSave={endsAt => mutation.mutate({ id: row.membership_id, endsAt })} onRevoke={() => { if (window.confirm(`Revoke this ${row.source.replaceAll("_", " ")} Premium grant for ${row.full_name}? The account, photos and Founding Member status will be kept.`)) mutation.mutate({ id: row.membership_id }); }} />)}{directory.data?.length === 0 && <p className="border border-border p-6 text-sm text-muted-foreground">No Premium memberships match this view.</p>}</div>}
    <div className="mt-6 flex items-center gap-3"><Button variant="couture" disabled={page === 0 || directory.isFetching} onClick={() => setPage(p => p - 1)}>Previous</Button><span className="text-sm">Page {page + 1}</span><Button variant="couture" disabled={directory.isFetching || directory.isError || (directory.data?.length ?? 0) <= pageSize} onClick={() => setPage(p => p + 1)}>Next</Button></div>
  </div>;
}
function EntitlementRow({ row, busy, onSave, onRevoke }: { row: Entitlement; busy: boolean; onSave: (value: string) => void; onRevoke: () => void }) {
  const [end, setEnd] = useState(row.ends_at.slice(0, 16));
  const status = premiumStatus(row.status, row.starts_at, row.ends_at);
  const date = (s: string) => new Date(s).toLocaleString();
  return <article className="border border-border bg-card p-5">
    <div className="flex flex-wrap justify-between gap-4"><div className="min-w-0"><h3 className="break-words font-display text-2xl">{row.full_name || "DreamArtz member"}</h3><p className="mt-1 text-xs text-muted-foreground">{row.account_type} · {row.source.replaceAll("_", " ")} · {status === "cancelled" ? "Revoked" : status}</p><p className="mt-3 text-sm text-muted-foreground">Starts {date(row.starts_at)}<br />Expires {date(row.ends_at)}</p></div><MemberBadges premium={status === "active"} founding={row.is_founding_member} /></div>
    {row.status === "active" && <form className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-end" onSubmit={e => { e.preventDefault(); const value = Date.parse(end + "Z"); if (Number.isFinite(value)) onSave(new Date(value).toISOString()); }}>
      <label className="min-w-0 text-sm">Expiry (UTC)<input required type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} className="mt-2 block h-11 w-full min-w-0 border border-border bg-background px-3" /></label>
      <Button variant="luxe" type="submit" disabled={busy}>{busy ? "Saving…" : "Save validity"}</Button><Button variant="couture" type="button" disabled={busy} onClick={onRevoke}>Revoke Premium grant</Button>
    </form>}
  </article>;
}

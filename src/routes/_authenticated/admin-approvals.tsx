import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMemo } from "react";
import { MODEL_PHOTOS_BUCKET, cmToInches } from "@/lib/model-profile";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

type ApprovalItem = {
  model_id: string; full_name: string; city: string | null; state: string | null;
  country: string; bio: string; categories: string[]; skills: string[];
  avatar_path: string | null; approval_status: string; submitted_at: string;
};
type AccountApprovalItem = { user_id: string; full_name: string; email: string; account_type: string; city: string | null; state: string | null; country: string; approval_status: string; submitted_at: string; review_note: string | null; };
type CommentApprovalItem = { id: string; model_id: string; model_name: string; user_id: string; author_name: string; body: string; created_at: string; };
type ChildApprovalItem = {
  child_id: string; child_name: string; age_years: number; guardian_id: string;
  guardian_name: string; city: string | null; state: string | null; country: string;
  bio: string; talent_categories: string[]; skills: string[];
  approval_status: string; submitted_at: string;
};
const db = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/admin-approvals")({
  head: () => ({ meta: [{ title: "Profile Approvals — DreamArtz" }, { name: "robots", content: "noindex" }, { name: "description", content: "Secure DreamArtz profile review." }, { property: "og:title", content: "Profile Approvals — DreamArtz" }, { property: "og:description", content: "Secure DreamArtz profile review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminApprovalsPage,
});

function AdminApprovalsPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const queue = useQuery({
    queryKey: ["admin-model-approval-queue"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_model_approval_queue");
      if (error) throw error;
      return (data ?? []) as ApprovalItem[];
    },
    retry: false,
  });
  const accountQueue = useQuery({
    queryKey: ["admin-account-approval-queue"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_account_approval_queue");
      if (error) throw error;
      return (data ?? []) as AccountApprovalItem[];
    }, retry: false,
  });
  const reviewAccount = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "changes_requested" }) => {
      const { error } = await db.rpc("review_member_account", { _user_id: id, _decision: decision, _note: notes[id]?.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Account review saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-account-approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-model-approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard-approval-count"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Account review could not be saved."),
  });
  const commentQueue = useQuery({
    queryKey: ["admin-model-comment-queue"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_model_comment_queue");
      if (error) throw error;
      return (data ?? []) as CommentApprovalItem[];
    }, retry: false,
  });
  const reviewComment = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "removed" }) => {
      const { error } = await db.rpc("admin_review_model_comment", { _comment_id: id, _decision: decision });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Comment review saved");
      await queryClient.invalidateQueries({ queryKey: ["admin-model-comment-queue"] });
    },
    onError: (error) => toast.error(error.message || "Comment review could not be saved."),
  });
  const childQueue = useQuery({
    queryKey: ["admin-child-artist-approval-queue"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_child_artist_queue");
      if (error) throw error;
      return (data ?? []) as ChildApprovalItem[];
    },
    retry: false,
  });
  const review = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "changes_requested" }) => {
      const { error } = await db.rpc("review_model_profile", { _model_id: id, _decision: decision, _note: notes[id]?.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Model review saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-model-approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard-approval-count"] }),
      ]);
    },
    onError: (error) => {
      const message = error.message?.includes("MODEL_PROFILE_INCOMPLETE")
        ? "This model has not completed the required profile. Ask them to add all mandatory details, contact information, portfolio links and photos before approving the profile."
        : error.message || "The model review could not be saved. Please try again.";
      toast.error(message);
    },
  });
  const deleteModelAccount = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.functions.invoke("delete-account", { body: { user_id: userId } });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Model account and profile deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-model-approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-account-approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-managed-members"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-deleted-account-history"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard-approval-count"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Model account could not be deleted."),
  });

  const reviewChild = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "changes_requested" }) => {
      const { error } = await db.rpc("admin_review_child_artist", { _child_id: id, _decision: decision, _note: notes[id]?.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Child artist review saved");
      await queryClient.invalidateQueries({ queryKey: ["admin-child-artist-approval-queue"] });
    },
    onError: () => toast.error("You don't have permission to review child artists, or the request failed."),
  });

  const actions = (mutate: (decision: "approved" | "changes_requested" | "rejected") => void, pending: boolean) => (
    <div className="mt-5 flex flex-wrap gap-3">
      <Button variant="luxe" disabled={pending} onClick={() => mutate("approved")}>Approve</Button>
      <Button variant="couture" disabled={pending} onClick={() => mutate("changes_requested")}>Request changes</Button>
      <Button variant="quiet" disabled={pending} onClick={() => mutate("rejected")}>Reject</Button>
    </div>
  );

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Administration</p>
      <h1 className="mt-6 text-5xl md:text-7xl">Profile <em className="text-gold-gradient">approvals.</em></h1>
      <p className="mt-5 max-w-2xl text-sm text-muted-foreground">Review member accounts, model profiles and child artist profiles. Every new member gets 24 hours of service access while pending. Please complete each account review within that window; overdue accounts remain saved but their member services pause automatically. Only authorised administrators can make decisions.</p>

      <div className="mt-14">
        <h2 className="font-display text-3xl">Model profiles</h2>
        {queue.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading model approval queue…</p>}
        {queue.isError && <p role="alert" className="mt-6 border border-border p-5 text-sm">The model approval queue is restricted or temporarily unavailable.</p>}
        {queue.data?.length === 0 && <p className="mt-6 border border-border p-5 text-sm text-muted-foreground">There are no model profiles waiting for review.</p>}
        <div className="mt-6 space-y-6">
          {queue.data?.map((item) => (
            <article key={item.model_id} className="border border-border bg-card p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-display text-2xl">{item.full_name}</h3><p className="mt-2 text-sm text-muted-foreground">{[item.city, item.state, item.country].filter(Boolean).join(", ")}</p></div><span className="text-xs uppercase tracking-widest text-primary">{item.approval_status.replace("_", " ")}</span></div>
              <p className="mt-5 whitespace-pre-wrap text-sm">{item.bio || "No biography supplied."}</p>
              <p className="mt-4 text-xs text-muted-foreground">Categories: {item.categories?.join(", ") || "Not supplied"}</p>
              <p className="mt-2 text-xs text-muted-foreground">Skills: {item.skills?.join(", ") || "Not supplied"}</p>
              <div className="mt-5 flex flex-wrap gap-3"><AdminModelDetails modelId={item.model_id} /><Button asChild variant="quiet" size="sm"><a href={`/chat?to=${item.model_id}`}>Message this model</a></Button><Button variant="destructive" size="sm" disabled={deleteModelAccount.isPending} onClick={() => { if (window.confirm(`Permanently delete ${item.full_name || "this model"} and all associated account data? This cannot be undone.`)) deleteModelAccount.mutate(item.model_id); }}>Delete model account</Button></div>
              <label className="mt-6 block max-w-xl text-sm">Review note (optional)<textarea value={notes[item.model_id] ?? ""} onChange={(e) => setNotes((s) => ({ ...s, [item.model_id]: e.target.value.slice(0,1000) }))} rows={3} maxLength={1000} className="mt-2 w-full border border-border bg-background p-3 text-sm" /></label>
              {actions((decision) => review.mutate({ id: item.model_id, decision }), review.isPending)}
            </article>
          ))}
        </div>
      </div>

      <div className="mt-20">
        <h2 className="font-display text-3xl">Other member accounts</h2>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">All pending member accounts receive 24 hours of member-service access. If not approved within 24 hours, services pause automatically; the account is not deleted.</p>
        {accountQueue.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading account approval queue…</p>}
        {accountQueue.isError && <p role="alert" className="mt-6 border border-border p-5 text-sm">The account approval queue is unavailable or your permission is missing.</p>}
        {accountQueue.data?.length === 0 && <p className="mt-6 border border-border p-5 text-sm text-muted-foreground">There are no other accounts waiting for approval.</p>}
        <div className="mt-6 space-y-5">
          {accountQueue.data?.map((item) => (
            <article key={item.user_id} className="border border-border bg-card p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><h3 className="font-display text-2xl">{item.full_name}</h3><p className="mt-2 break-all text-sm text-muted-foreground">{item.email}</p><p className="mt-1 text-xs text-muted-foreground">{item.account_type.replaceAll("_", " ")} · {[item.city, item.state, item.country].filter(Boolean).join(", ")}</p></div>
                <span className="text-xs uppercase tracking-widest text-primary">{item.approval_status.replace("_", " ")}</span>
              </div>
              <label className="mt-6 block max-w-xl text-sm">Review note (optional)<textarea value={notes[item.user_id] ?? ""} onChange={(e) => setNotes((s) => ({ ...s, [item.user_id]: e.target.value.slice(0,1000) }))} rows={3} maxLength={1000} className="mt-2 w-full border border-border bg-background p-3 text-sm" /></label>
              {actions((decision) => reviewAccount.mutate({ id: item.user_id, decision }), reviewAccount.isPending)}
            </article>
          ))}
        </div>
      </div>

      <div className="mt-20">
        <h2 className="font-display text-3xl">Model comments awaiting review</h2>
        <p className="mt-3 text-sm text-muted-foreground">New comments remain private until an authorised administrator approves them.</p>
        {commentQueue.isLoading && <p className="mt-5 text-sm text-muted-foreground">Loading comments…</p>}
        {commentQueue.isError && <p role="alert" className="mt-5 text-sm text-destructive">The comment queue is unavailable or your permission is missing.</p>}
        {commentQueue.data?.length === 0 && <p className="mt-5 border border-border p-5 text-sm text-muted-foreground">There are no comments waiting for review.</p>}
        <div className="mt-5 space-y-4">
          {commentQueue.data?.map((item) => <article key={item.id} className="border border-border bg-card p-5">
            <p className="text-xs uppercase tracking-widest text-primary">{item.author_name} · on {item.model_name}</p>
            <p className="mt-3 whitespace-pre-wrap text-sm">{item.body}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="luxe" disabled={reviewComment.isPending} onClick={() => reviewComment.mutate({ id: item.id, decision: "approved" })}>Approve comment</Button>
              <Button size="sm" variant="quiet" disabled={reviewComment.isPending} onClick={() => reviewComment.mutate({ id: item.id, decision: "rejected" })}>Reject</Button>
              <Button size="sm" variant="quiet" disabled={reviewComment.isPending} onClick={() => reviewComment.mutate({ id: item.id, decision: "removed" })}>Remove</Button>
            </div>
          </article>)}
        </div>
      </div>

      <div className="mt-20">
        <h2 className="font-display text-3xl">Child artist profiles · Ages 0–17</h2>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">Check guardian-managed submissions and confirm that the profile is appropriate before making it public.</p>
        {childQueue.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading child artist approval queue…</p>}
        {childQueue.isError && <p role="alert" className="mt-6 border border-border p-5 text-sm">The child artist approval queue is restricted or temporarily unavailable.</p>}
        {childQueue.data?.length === 0 && <p className="mt-6 border border-border p-5 text-sm text-muted-foreground">There are no child artist profiles waiting for review.</p>}
        <div className="mt-6 space-y-6">
          {childQueue.data?.map((item) => (
            <article key={item.child_id} className="border border-primary/30 bg-card p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-display text-2xl">{item.child_name}</h3><p className="mt-2 text-sm text-muted-foreground">Age {item.age_years} · Guardian: {item.guardian_name}</p><p className="mt-1 text-xs text-muted-foreground">{[item.city, item.state, item.country].filter(Boolean).join(", ")}</p></div><span className="text-xs uppercase tracking-widest text-primary">{item.approval_status.replace("_", " ")}</span></div>
              <p className="mt-5 whitespace-pre-wrap text-sm">{item.bio || "No introduction supplied."}</p>
              <p className="mt-4 text-xs text-muted-foreground">Categories: {item.talent_categories?.join(", ") || "Not supplied"}</p>
              <p className="mt-2 text-xs text-muted-foreground">Skills: {item.skills?.join(", ") || "Not supplied"}</p>
              <label className="mt-6 block max-w-xl text-sm">Review note (optional)<textarea value={notes[item.child_id] ?? ""} onChange={(e) => setNotes((s) => ({ ...s, [item.child_id]: e.target.value.slice(0,1000) }))} rows={3} maxLength={1000} className="mt-2 w-full border border-border bg-background p-3 text-sm" /></label>
              {actions((decision) => reviewChild.mutate({ id: item.child_id, decision }), reviewChild.isPending)}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}


function AdminModelDetails({ modelId }: { modelId: string }) {
  const [open, setOpen] = useState(false);
  const details = useQuery({
    queryKey: ["admin-full-model-profile", modelId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_model_review_profile", { _model_id: modelId });
      if (error) throw error;
      const result = data as { profile: Record<string, unknown>; model: Record<string, unknown>; photos: Record<string, unknown>[]; premium: Record<string, unknown>[] };
      const paths = [
        typeof result.model.avatar_path === "string" ? result.model.avatar_path : null,
        ...(result.photos ?? []).flatMap((photo) => [photo.storage_path, photo.thumb_path].filter((v): v is string => typeof v === "string" && v.length > 0)),
      ].filter((v): v is string => Boolean(v));
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls, error: urlError } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls([...new Set(paths)], 1800);
        if (urlError) throw urlError;
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
      }
      return { ...result, signed };
    },
    retry: false,
  });
  const profile = details.data?.profile;
  const model = details.data?.model;
  const fields = useMemo(() => {
    if (!profile || !model) return [];
    const values: [string, unknown][] = [
      ["Account email", profile.email], ["Account type", profile.account_type], ["Date of birth", model.birth_date],
      ["Gender", model.gender], ["Height (in)", cmToInches(model.height_cm)], ["Experience (years)", model.experience_years],
      ["Bust (in)", cmToInches(model.bust_cm)], ["Chest (in)", cmToInches(model.chest_cm)], ["Waist (in)", cmToInches(model.waist_cm)],
      ["Hips (in)", cmToInches(model.hips_cm)], ["Clothing size", model.clothing_size], ["Hair colour", model.hair_colour],
      ["Eye colour", model.eye_colour], ["Instagram", model.instagram_url], ["Website", model.website_url],
      ["Profile visibility", model.is_public], ["Model approval", model.approval_status],
      ["Account approval", profile.approval_status], ["Joined", profile.created_at],
    ];
    return values.filter(([, value]) => value !== null && value !== undefined && value !== "");
  }, [profile, model]);

  return (
    <div className="mt-6 border-y border-border py-4">
      <Button type="button" variant="quiet" size="sm" onClick={() => setOpen((value) => !value)}>{open ? "Hide full profile" : "View full model profile"}</Button>
      {open && details.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading complete profile and private review images…</p>}
      {open && details.isError && <p role="alert" className="mt-4 text-sm text-destructive">The full profile could not be loaded. Check the approve-models permission.</p>}
      {open && profile && model && (
        <div className="mt-5 space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(([label, value]) => <div key={label} className="border border-border p-3"><p className="text-[0.62rem] uppercase tracking-widest text-muted-foreground">{label}</p><p className="mt-2 break-words text-sm">{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</p></div>)}
          </div>
          <div><h4 className="font-display text-xl">Biography</h4><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{String(model.bio || "No biography supplied.")}</p></div>
          <div><h4 className="font-display text-xl">Categories and skills</h4><p className="mt-2 text-sm text-muted-foreground">Categories: {Array.isArray(model.categories) ? model.categories.join(", ") : "Not supplied"}</p><p className="mt-1 text-sm text-muted-foreground">Skills: {Array.isArray(model.skills) ? model.skills.join(", ") : "Not supplied"}</p></div>
          <div><h4 className="font-display text-xl">Portfolio photos · {details.data.photos.length}</h4><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{details.data.photos.map((photo) => { const path = String(photo.storage_path ?? ""); const thumb = typeof photo.thumb_path === "string" ? photo.thumb_path : path; const url = details.data.signed.get(thumb) ?? details.data.signed.get(path); return <figure key={String(photo.id)} className="border border-border p-2">{url ? <img src={url} alt={String(photo.caption || "Model portfolio photo")} className="aspect-[3/4] w-full bg-card object-cover" /> : <div className="flex aspect-[3/4] items-center justify-center text-xs text-muted-foreground">Preview unavailable</div>}<figcaption className="mt-2 text-xs text-muted-foreground">Status: {String(photo.moderation_status ?? "unknown")} · {String(photo.caption || "No caption")}</figcaption></figure>; })}</div></div>
          <p className="text-xs text-muted-foreground">Private phone numbers, WhatsApp details and private contact records are intentionally excluded from this profile view.</p>
        </div>
      )}
    </div>
  );
}

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Flag, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useMemberApproval } from "@/hooks/use-member-approval";

const db = supabase as unknown as SupabaseClient;
type Summary = { likes: number; dislikes: number; comments: number; my_reaction: "like" | "dislike" | null };
type Comment = { id: string; author_name: string; body: string; created_at: string };

export function ProfileInteractions({ modelId }: { modelId: string }) {
  const { session, ready } = useAuth();
  const approval = useMemberApproval(session?.user.id);
  const adminAccess = useQuery({
    queryKey: ["profile-interactions-admin", session?.user.id],
    queryFn: async () => {
      const { data, error } = await db.rpc("is_platform_admin");
      if (error) throw error;
      return data === true;
    }, enabled: Boolean(session?.user.id), retry: false,
  });
  const queryClient = useQueryClient();
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("inappropriate_content");
  const [details, setDetails] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const summary = useQuery({
    queryKey: ["model-interaction-summary", modelId, session?.user.id],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_model_interaction_summary", { _model_id: modelId });
      if (error) throw error;
      return ((data ?? []) as Summary[])[0] ?? { likes: 0, dislikes: 0, comments: 0, my_reaction: null };
    },
    enabled: Boolean(modelId),
  });
  const comments = useQuery({
    queryKey: ["model-public-comments", modelId],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_model_comments", { _model_id: modelId });
      if (error) throw error;
      return (data ?? []) as Comment[];
    },
    enabled: Boolean(modelId),
  });
  const react = useMutation({
    mutationFn: async (reaction: "like" | "dislike") => {
      if (!session) throw new Error("Please sign in first.");
      if (summary.data?.my_reaction === reaction) {
        const { error } = await db.rpc("remove_model_reaction", { _model_id: modelId });
        if (error) throw error;
      } else {
        const { error } = await db.rpc("set_model_reaction", { _model_id: modelId, _reaction: reaction });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["model-interaction-summary", modelId] }),
    onError: (error) => toast.error(error.message || "Your reaction could not be saved."),
  });
  const postComment = useMutation({
    mutationFn: async () => {
      const { error } = await db.rpc("submit_model_comment", { _model_id: modelId, _body: comment.trim() });
      if (error) throw error;
    },
    onSuccess: async () => {
      setComment("");
      toast.success("Comment submitted. It will appear after moderation review.");
      await queryClient.invalidateQueries({ queryKey: ["model-interaction-summary", modelId] });
    },
    onError: (error) => toast.error(error.message || "Your comment could not be submitted."),
  });

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || busy) return;
    setBusy(true);
    const { error } = await db.rpc("submit_content_report", {
      _target_user_id: modelId,
      _reason: reason,
      _details: details.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message.includes("REPORT_DAILY_LIMIT_REACHED") ? "You have reached the daily report limit." : "Your report could not be submitted. Please try again.");
      return;
    }
    setReportOpen(false);
    setDetails("");
    toast.success("Thank you. Your report has been sent to the DREAMARTZ moderation team.");
  }

  const isAdmin = adminAccess.data === true;
  const canInteract = Boolean(session && (approval.access.chat || isAdmin));
  const counts = summary.data ?? { likes: 0, dislikes: 0, comments: 0, my_reaction: null };

  return (
    <div className="mt-10 border-t border-border pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant={counts.my_reaction === "like" ? "luxe" : "quiet"} size="sm" disabled={!canInteract || react.isPending} onClick={() => react.mutate("like")}><ThumbsUp className="size-4" /> Like · {counts.likes}</Button>
        <Button type="button" variant={counts.my_reaction === "dislike" ? "luxe" : "quiet"} size="sm" disabled={!canInteract || react.isPending} onClick={() => react.mutate("dislike")}><ThumbsDown className="size-4" /> Dislike · {counts.dislikes}</Button>
        <span className="flex items-center gap-2 text-sm text-muted-foreground"><MessageSquare className="size-4" /> {counts.comments} comments</span>
      </div>
      {!canInteract && ready && <p className="mt-3 text-xs text-muted-foreground">Sign in with an approved member account or an administrator account to react or comment.</p>}
      <div className="mt-6 max-w-2xl">
        <h3 className="font-display text-2xl">Comments</h3>
        {canInteract && <form onSubmit={(event) => { event.preventDefault(); if (comment.trim()) postComment.mutate(); }} className="mt-4 space-y-3">
          <label htmlFor={`comment-${modelId}`} className="sr-only">Write a comment</label>
          <textarea id={`comment-${modelId}`} rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a respectful comment…" className="w-full border border-border bg-background p-3 text-sm" />
          <Button type="submit" variant="luxe" size="sm" disabled={!comment.trim() || postComment.isPending}>{postComment.isPending ? "Submitting…" : "Post comment"}</Button>
        </form>}
        {comments.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading comments…</p>}
        {comments.isError && <p className="mt-4 text-sm text-muted-foreground">Comments are temporarily unavailable.</p>}
        <div className="mt-4 space-y-4">
          {comments.data?.map((item) => <article key={item.id} className="border-t border-border pt-4"><p className="text-sm font-medium">{item.author_name}</p><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{item.body}</p><time className="mt-2 block text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString()}</time></article>)}
          {!comments.isLoading && !comments.isError && (comments.data?.length ?? 0) === 0 && <p className="mt-4 text-sm text-muted-foreground">No approved comments yet. Be the first to comment.</p>}
        </div>
      </div>
      {ready && session ? (
        <div className="mt-6 flex flex-wrap gap-3">
          {canInteract ? <Button asChild variant="luxe" size="lg"><a href={`/chat?to=${modelId}`}><MessageSquare className="size-4" /> Message this model</a></Button> : <p role="status" className="text-sm text-muted-foreground">Messaging requires member approval or administrator access. You can continue building your private profile in your account.</p>}
          <Button variant="quiet" size="lg" onClick={() => setReportOpen((value) => !value)}><Flag className="size-4" /> Report profile</Button>
        </div>
      ) : ready ? <Button asChild variant="couture" className="mt-5"><Link to="/login">Sign in to message or report</Link></Button> : null}
      {reportOpen && session && (
        <form onSubmit={submitReport} className="mt-6 max-w-xl space-y-4 border border-border bg-card p-5">
          <h3 className="font-display text-2xl">Report this profile</h3>
          <label className="block text-sm">Reason
            <select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 h-11 w-full border border-border bg-background px-3">
              <option value="fake_profile">Fake or misleading profile</option>
              <option value="inappropriate_content">Inappropriate content</option>
              <option value="harassment">Harassment or abusive behaviour</option>
              <option value="impersonation">Impersonation</option>
              <option value="other">Other concern</option>
            </select>
          </label>
          <label className="block text-sm">Additional details (optional)
            <textarea rows={3} maxLength={1500} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-2 w-full border border-border bg-background p-3 text-sm" placeholder="Tell us what we should review…" />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="luxe" disabled={busy}>{busy ? "Submitting…" : "Submit report"}</Button>
            <Button type="button" variant="quiet" onClick={() => setReportOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
}

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { MessageSquare, Flag, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useMemberApproval } from "@/hooks/use-member-approval";

const db = supabase as unknown as SupabaseClient;

export function ProfileInteractions({ modelId }: { modelId: string }) {
  const { session, ready } = useAuth();
  const approval = useMemberApproval(session?.user.id);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("inappropriate_content");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="mt-10 border-t border-border pt-6">
      <div className="flex flex-wrap items-center gap-5 text-muted-foreground" aria-label="Profile interactions">
        <span className="flex items-center gap-2 text-sm"><ThumbsUp className="size-4" />Likes</span>
        <span className="flex items-center gap-2 text-sm"><ThumbsDown className="size-4" />Dislikes</span>
        <span className="flex items-center gap-2 text-sm"><MessageSquare className="size-4" />Comments</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Likes, dislikes and comments are not enabled yet.</p>
      {ready && session ? (
        <div className="mt-5 flex flex-wrap gap-3">
          {approval.access.chat ? <Button asChild variant="luxe" size="lg"><a href={`/chat?to=${modelId}`}><MessageSquare className="size-4" /> Message this model</a></Button> : <p role="status" className="text-sm text-muted-foreground">Messaging requires Admin approval. You can continue building your private profile in your account.</p>}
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

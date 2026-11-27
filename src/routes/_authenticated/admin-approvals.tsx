import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";

type ApprovalItem = {
  model_id: string;
  full_name: string;
  city: string | null;
  state: string | null;
  country: string;
  bio: string;
  categories: string[];
  skills: string[];
  avatar_path: string | null;
  approval_status: string;
  submitted_at: string;
};

export const Route = createFileRoute("/_authenticated/admin-approvals")({
  head: () => [{ title: "Model Approvals — DREAMARTZ" }, { name: "robots", content: "noindex" }],
  component: AdminApprovalsPage,
});

function AdminApprovalsPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const queue = useQuery({
    queryKey: ["admin-model-approval-queue"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_model_approval_queue");
      if (error) throw error;
      return (data ?? []) as ApprovalItem[];
    },
    retry: false,
  });

  const review = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "changes_requested" }) => {
      const { error } = await supabase.rpc("review_model_profile", {
        _model_id: id,
        _decision: decision,
        _note: notes[id]?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Model review saved");
      await queryClient.invalidateQueries({ queryKey: ["admin-model-approval-queue"] });
    },
    onError: () => toast.error("You don't have permission to review models, or the request failed."),
  });

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Administration</p>
      <h1 className="mt-6 text-5xl md:text-7xl">Model <em className="text-gold-gradient">approvals.</em></h1>
      <p className="mt-5 max-w-2xl text-sm text-muted-foreground">
        Review submitted model profiles. Only administrators with the approve-models permission can access this queue or make decisions.
      </p>

      {queue.isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading approval queue…</p>}
      {queue.isError && (
        <p role="alert" className="mt-10 border border-border p-5 text-sm">
          This area is restricted. Your account may not have the model-approval permission yet.
        </p>
      )}
      {queue.data?.length === 0 && (
        <p className="mt-10 border border-border p-5 text-sm text-muted-foreground">There are no model profiles waiting for review.</p>
      )}
      <div className="mt-10 space-y-8">
        {queue.data?.map((item) => (
          <article key={item.model_id} className="border border-border bg-card p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">{item.full_name}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {[item.city, item.state, item.country].filter(Boolean).join(", ")}
                </p>
              </div>
              <span className="text-xs uppercase tracking-widest text-primary">{item.approval_status.replace("_", " ")}</span>
            </div>
            <p className="mt-5 whitespace-pre-wrap text-sm">{item.bio || "No biography supplied."}</p>
            <p className="mt-4 text-xs text-muted-foreground">Categories: {item.categories?.join(", ") || "Not supplied"}</p>
            <p className="mt-2 text-xs text-muted-foreground">Skills: {item.skills?.join(", ") || "Not supplied"}</p>
            <div className="mt-6 max-w-xl">
              <label htmlFor={`review-note-${item.model_id}`} className="mb-2 block text-sm">Review note (optional)</label>
              <textarea
                id={`review-note-${item.model_id}`}
                value={notes[item.model_id] ?? ""}
                onChange={(event) => setNotes((current) => ({ ...current, [item.model_id]: event.target.value.slice(0, 1000) }))}
                maxLength={1000}
                rows={3}
                className="w-full border border-border bg-background p-3 text-sm"
                placeholder="Add guidance for the model…"
              />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button variant="luxe" disabled={review.isPending} onClick={() => review.mutate({ id: item.model_id, decision: "approved" })}>Approve</Button>
              <Button variant="couture" disabled={review.isPending} onClick={() => review.mutate({ id: item.model_id, decision: "changes_requested" })}>Request changes</Button>
              <Button variant="quiet" disabled={review.isPending} onClick={() => review.mutate({ id: item.model_id, decision: "rejected" })}>Reject</Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

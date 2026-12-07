import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MapPin, CalendarDays, Wallet, Send } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useMemberApproval } from "@/hooks/use-member-approval";
import runway from "@/assets/runway.jpg";

const db = supabase as unknown as SupabaseClient;
type Casting = { id: string; title: string; description: string; requirements: string; city: string | null; state: string | null; country: string; shoot_dates: string | null; compensation: string | null; application_deadline: string; status: string };

export const Route = createFileRoute("/castings")({
  head: () => ({ meta: [
    { title: "Casting Calls & Jobs — DREAMARTZ" },
    { name: "description", content: "Browse verified fashion casting calls and apply to opportunities on DREAMARTZ." },
    { property: "og:title", content: "Casting Calls & Jobs — DREAMARTZ" },
    { property: "og:description", content: "Fashion casting calls and creative jobs from brands and agencies." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CastingsPage,
});

function CastingsPage() {
  const { session } = useAuth();
  const approval = useMemberApproval(session?.user.id);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string,string>>({});
  const castings = useQuery({
    queryKey: ["public-casting-calls"],
    queryFn: async () => {
      const { data, error } = await db.from("casting_calls").select("*").eq("status","published").gte("application_deadline",new Date().toISOString().slice(0,10)).order("application_deadline",{ascending:true});
      if (error) throw error;
      return (data ?? []) as Casting[];
    },
    staleTime: 60_000,
    retry: false,
  });
  const accountType = useQuery({
    queryKey: ["casting-applicant-account-type",session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      if (!session) return null;
      const { data, error } = await db.from("profiles").select("account_type").eq("id",session.user.id).maybeSingle();
      if (error) throw error;
      return data?.account_type ?? null;
    },
  });

  async function apply(castingId: string) {
    if (!session || !approval.access.apply || busy) return;
    setBusy(castingId);
    setFeedback((current) => ({...current,[castingId]:""}));
    const { error } = await db.from("casting_applications").insert({
      casting_id: castingId,
      applicant_id: session.user.id,
      cover_note: notes[castingId]?.trim() ?? "",
    });
    setBusy(null);
    if (error) {
      setFeedback((current) => ({...current,[castingId]:error.code === "23505" ? "You have already applied for this casting." : "Your application could not be submitted. Please try again."}));
      return;
    }
    setFeedback((current) => ({...current,[castingId]:"Your application has been submitted."}));
    setExpanded(null);
  }

  return (
    <>
      <PageHero eyebrow="Casting calls" title={<>Open <em className="text-gold-gradient">castings.</em></>} intro="Genuine opportunities from the DREAMARTZ team. Browse the details and apply directly from your model account." image={runway} />
      <section className="container-luxe py-16 md:py-24">
        {approval.provisionalAccess && approval.provisionalExpiresAt && <p role="status" className="mb-8 border border-primary/30 bg-card p-4 text-sm text-muted-foreground">Your 24-hour provisional casting access is active until {new Date(approval.provisionalExpiresAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Your profile remains private until Admin approval.</p>}
        {castings.isLoading && <p className="text-sm text-muted-foreground">Loading current opportunities…</p>}
        {castings.isError && <p role="alert" className="border border-border p-5 text-sm text-muted-foreground">Casting calls could not be loaded. Please refresh.</p>}
        <div className="space-y-5">
          {castings.data?.map((casting) => (
            <article key={casting.id} className="border border-border bg-card p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="eyebrow text-primary">Casting opportunity</p><h2 className="mt-3 font-display text-3xl md:text-4xl">{casting.title}</h2></div>
                <span className="border border-primary/40 px-3 py-2 text-xs uppercase tracking-wider text-primary">Applications open</span>
              </div>
              <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{casting.description}</p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted-foreground">
                {(casting.city || casting.state || casting.country) && <span className="flex items-center gap-2"><MapPin className="size-4 text-primary" />{[casting.city,casting.state,casting.country].filter(Boolean).join(", ")}</span>}
                {casting.shoot_dates && <span className="flex items-center gap-2"><CalendarDays className="size-4 text-primary" />{casting.shoot_dates}</span>}
                {casting.compensation && <span className="flex items-center gap-2"><Wallet className="size-4 text-primary" />{casting.compensation}</span>}
                <span>Apply by {new Date(casting.application_deadline+"T00:00:00").toLocaleDateString("en-IN",{dateStyle:"medium"})}</span>
              </div>
              {casting.requirements && <div className="mt-6 border-t border-border pt-5"><p className="eyebrow text-[0.6rem] text-muted-foreground">Requirements</p><p className="mt-2 whitespace-pre-wrap text-sm">{casting.requirements}</p></div>}
              {session && accountType.data === "model" && approval.access.apply ? (
                <div className="mt-6">
                  <Button variant="luxe" onClick={() => setExpanded((value) => value === casting.id ? null : casting.id)}>{expanded === casting.id ? "Close application" : "Apply for this casting"}</Button>
                  {expanded === casting.id && <div className="mt-4 max-w-xl space-y-3"><label className="block text-sm">Short introduction (optional)<textarea rows={3} maxLength={1500} value={notes[casting.id] ?? ""} onChange={(event) => setNotes((current) => ({...current,[casting.id]:event.target.value}))} className="mt-2 w-full border border-border bg-background p-3 text-sm" placeholder="Tell the casting team why you are a good fit…" /></label><Button disabled={busy === casting.id} onClick={() => void apply(casting.id)}><Send className="size-4" />{busy === casting.id ? "Submitting…" : "Submit application"}</Button></div>}
                </div>
              ) : !session ? <Button asChild variant="couture" className="mt-6"><Link to="/login">Sign in as a model to apply</Link></Button> : <p className="mt-6 text-xs text-muted-foreground">Adult Models can apply during their first 24 hours after registration once their email is verified. After that, Admin approval is required.</p>}
              {feedback[casting.id] && <p role="status" className="mt-4 border border-border p-3 text-sm text-muted-foreground">{feedback[casting.id]}</p>}
            </article>
          ))}
        </div>
        {castings.data?.length === 0 && <div className="mx-auto max-w-3xl border border-border bg-card px-8 py-14 text-center md:px-14 md:py-20"><p className="eyebrow text-primary">Casting board</p><h2 className="mt-5 font-display text-4xl md:text-5xl">No live casting calls just yet.</h2><p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">We only publish genuine opportunities submitted and reviewed by DREAMARTZ. Check back as new castings are approved.</p><Button asChild variant="couture" size="lg" className="mt-8"><Link to="/join">Join as talent</Link></Button></div>}
      </section>
    </>
  );
}

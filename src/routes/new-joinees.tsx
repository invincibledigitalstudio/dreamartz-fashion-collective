import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { MODEL_PHOTOS_BUCKET } from "@/lib/model-profile";
import { PageHero } from "@/components/site/PageHero";

type NewJoinee = {
  id: string; full_name: string; account_type: string; city: string | null;
  country: string | null; created_at: string; avatar_path: string | null;
  avatar_url?: string | null;
};
const db = supabase as unknown as SupabaseClient;
const CATEGORY_LABELS: Record<string, string> = {
  model: "Model", brand: "Brand", agency: "Agency", photographer: "Photographer",
  makeup_artist: "Makeup Artist", stylist: "Stylist",
};

export const Route = createFileRoute("/new-joinees")({
  head: () => ({ meta: [
    { title: "New Joinees — DREAMARTZ" },
    { name: "description", content: "Meet the newest members joining the DREAMARTZ creative community." },
  ] }),
  component: NewJoineesPage,
});

function NewJoineesPage() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const members = useQuery({
    queryKey: ["public-new-joinees"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_new_joinees");
      if (error) throw error;
      const rows = (data ?? []) as NewJoinee[];
      const paths = rows.flatMap((member) => member.avatar_path ? [member.avatar_path] : []);
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths, 3600);
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
      }
      return rows.map((member) => ({
        ...member,
        avatar_url: member.avatar_path ? signed.get(member.avatar_path) ?? null : null,
      }));
    },
    staleTime: 30_000, refetchInterval: 60_000, retry: false,
  });

  const visible = (members.data ?? []).filter((member) =>
    now - new Date(member.created_at).getTime() < 24 * 60 * 60 * 1000
  );

  return (
    <>
      <PageHero eyebrow="Growing together" title={<>Meet the <em className="text-gold-gradient">New Joinees.</em></>} intro="Every new creative brings a new story to DREAMARTZ. Welcome the latest members of our growing community." />
      <section className="container-luxe py-14 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow text-primary">The community, growing</p><h2 className="mt-3 font-display text-3xl md:text-4xl">Joined in the last 24 hours</h2></div>
          <p className="text-sm text-muted-foreground">{visible.length} {visible.length === 1 ? "new member" : "new members"}</p>
        </div>
        {members.isLoading && <p className="py-12 text-sm text-muted-foreground">Loading new members…</p>}
        {members.isError && <p role="alert" className="border border-border p-5 text-sm text-muted-foreground">New members could not be loaded right now. Please refresh and try again.</p>}
        {!members.isLoading && !members.isError && visible.length === 0 && (
          <div className="border border-border px-6 py-14 text-center"><h3 className="font-display text-2xl">A new chapter starts here.</h3><p className="mt-3 text-sm text-muted-foreground">New members will appear here as they join DREAMARTZ.</p></div>
        )}
        {visible.length > 0 && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((member) => {
            const elapsed = Math.max(0, now - new Date(member.created_at).getTime());
            const hours = Math.floor(elapsed / 3_600_000);
            const minutes = Math.floor((elapsed % 3_600_000) / 60_000);
            return (
              <article key={member.id} className="flex gap-4 border border-border bg-card/40 p-4">
                <div className="size-20 shrink-0 overflow-hidden rounded-sm bg-muted">
                  {member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" className="size-full object-cover" /> : <div className="flex size-full items-center justify-center font-display text-2xl text-primary">{member.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="eyebrow text-primary">{CATEGORY_LABELS[member.account_type] ?? "Member"}</p>
                  <h3 className="mt-1 truncate font-display text-xl">{member.full_name}</h3>
                  {(member.city || member.country) && <p className="mt-1 truncate text-xs text-muted-foreground">{[member.city, member.country].filter(Boolean).join(", ")}</p>}
                  <p className="mt-3 text-xs font-medium text-primary">● Joined {hours > 0 ? `${hours}h ${minutes}m ago` : `${minutes}m ago`}</p>
                  <p className="mt-1 text-[0.65rem] text-muted-foreground">{new Date(member.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
              </article>
            );
          })}
        </div>}
      </section>
    </>
  );
}

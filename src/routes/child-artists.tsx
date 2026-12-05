import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHero } from "@/components/site/PageHero";
import { supabase } from "@/integrations/supabase/client";

type PublicChildArtist = {
  id: string;
  child_name: string;
  age_years: number;
  city: string | null;
  country: string;
  bio: string;
  talent_categories: string[];
  skills: string[];
  created_at: string;
};

const db = supabase as any;

export const Route = createFileRoute("/child-artists")({
  head: () => ({ meta: [
    { title: "Child Artists — DREAMARTZ" },
    { name: "description", content: "Discover approved child artist profiles managed by parents and legal guardians on DREAMARTZ." },
    { name: "robots", content: "index, follow" },
  ] }),
  component: ChildArtistsPage,
});

function ChildArtistsPage() {
  const artists = useQuery({
    queryKey: ["public-child-artists"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_child_artists");
      if (error) throw error;
      return (data ?? []) as PublicChildArtist[];
    },
    staleTime: 60_000,
    retry: false,
  });

  return (
    <>
      <PageHero eyebrow="Child Artists · Ages 0–17" title={<>Young talent. <em className="text-gold-gradient">Safely represented.</em></>} intro="Discover child artist profiles submitted and managed by parents or legal guardians. Every profile is reviewed before it appears here." />
      <section className="container-luxe py-16 md:py-24">
        <div className="mb-10 max-w-3xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">All profiles are managed by a parent or legal guardian. Children do not have independent accounts or direct chat access. DREAMARTZ does not display private contact details. Profiles are shown only while the child is under 18.</div>
        <div className="mb-12 flex flex-col gap-4 border border-primary/50 bg-card p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div className="max-w-xl">
            <p className="eyebrow text-primary">Are you a parent or legal guardian?</p>
            <h2 className="mt-3 font-display text-3xl">Register a child artist</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Create a Parent / Guardian account to add and manage a child artist profile. Children do not create accounts or sign in separately.</p>
          </div>
          <Link to="/join" search={{ type: "guardian" }} className="inline-flex min-h-12 shrink-0 items-center justify-center bg-primary px-6 py-3 text-sm font-semibold uppercase tracking-wider text-primary-foreground transition-opacity hover:opacity-90">
            Register as Parent / Guardian
          </Link>
        </div>
        {artists.isLoading && <p className="text-sm text-muted-foreground">Loading approved child artist profiles…</p>}
        {artists.isError && <p role="alert" className="border border-border p-5 text-sm text-muted-foreground">Child artist profiles are temporarily unavailable. Please try again later.</p>}
        {artists.data?.length === 0 && <p className="border border-border p-8 text-sm text-muted-foreground">No approved child artist profiles are available yet.</p>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{artists.data?.map((artist) => <article key={artist.id} className="border border-border bg-card p-6"><div className="flex size-14 items-center justify-center rounded-full border border-primary/40 font-display text-2xl text-primary">{artist.child_name.slice(0,1).toUpperCase()}</div><h2 className="mt-5 font-display text-2xl">{artist.child_name}</h2><p className="mt-2 text-xs uppercase tracking-wider text-primary">Age {artist.age_years} · Child Artist</p>{artist.city && <p className="mt-2 text-xs text-muted-foreground">{artist.city}, {artist.country}</p>}{artist.bio && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{artist.bio}</p>}{artist.talent_categories?.length > 0 && <p className="mt-4 text-xs text-muted-foreground">Categories: {artist.talent_categories.join(", ")}</p>}{artist.skills?.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Skills: {artist.skills.join(", ")}</p>}</article>)}</div>
      </section>
    </>
  );
}

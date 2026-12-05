import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PageHero } from "@/components/site/PageHero";
import { getChildDiscovery } from "@/lib/child-artists.functions";
import { supabase } from "@/integrations/supabase/client";

type PublicChildArtist = {
  id: string;
  child_name: string;
  age_years: number;
  gender: string;
  city: string | null;
  state: string | null;
  country: string;
  bio: string;
  talent_categories: string[];
  skills: string[];
  photos: { id: string; url: string }[];
};

const db = supabase as any;

export const Route = createFileRoute("/child-artists")({
  head: () => ({ meta: [
    { title: "Child Artists — DREAMARTZ" },
    { name: "description", content: "Discover approved child artist profiles managed by parents and legal guardians on DREAMARTZ." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ChildArtistsPage,
});

function ChildArtistsPage() {
  const navigate = useNavigate();
  const artists = useQuery({
    queryKey: ["casting-child-artists"],
    queryFn: async () => {
      return await getChildDiscovery() as PublicChildArtist[];
    },
    staleTime: 60_000,
    retry: false,
  });

  const contact = useMutation({
    mutationFn: async (childId: string) => {
      const { data, error } = await db.rpc("start_child_guardian_chat", { _child_id: childId });
      if (error || typeof data !== "string") throw new Error("Only eligible Agency / Casting accounts can contact the parent or guardian.");
      return data as string;
    },
    onSuccess: (guardianId) => navigate({ to: "/chat", search: { to: guardianId } }),
  });

  return (
    <>
      <PageHero eyebrow="Child Artists · Ages 0–17" title={<>Young talent. <em className="text-gold-gradient">Safely represented.</em></>} intro="Approved child artist profiles are available only to signed-in Agency / Casting accounts with a completed agency profile. All enquiries go directly to the parent or legal guardian." />
      <section className="container-luxe py-16 md:py-24">
        <div className="mb-10 max-w-3xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">Child profiles are managed by parents or legal guardians. Children have no independent login or chat. Only approved Agency / Casting accounts can view these profiles. All enquiries go to the guardian; private contact details remain hidden until shared by the guardian in chat.</div>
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
        {artists.isError && <div className="mb-6 border border-border p-5 text-sm text-muted-foreground">This directory is restricted to signed-in Agency / Casting accounts. Please sign in with an eligible agency account and complete its logo and official website or Instagram details.</div>}
        {artists.isLoading && <p className="text-sm text-muted-foreground">Loading approved child artist profiles…</p>}
        {artists.isError && <p role="alert" className="border border-border p-5 text-sm text-muted-foreground">Child artist profiles are temporarily unavailable. Please try again later.</p>}
        {artists.data?.length === 0 && <p className="border border-border p-8 text-sm text-muted-foreground">No approved child artist profiles are available yet, or your account does not have Agency / Casting access.</p>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{artists.data?.map((artist) => <article key={artist.id} className="border border-border bg-card p-6"><div className="grid grid-cols-2 gap-2">{artist.photos?.length ? artist.photos.slice(0,2).map((photo) => <img key={photo.id} src={photo.url} alt="Approved child artist portfolio" loading="lazy" className="aspect-[3/4] w-full object-cover" />) : <div className="flex aspect-[3/4] items-center justify-center border border-primary/40 font-display text-4xl text-primary">{artist.child_name.slice(0,1).toUpperCase()}</div>}</div><h2 className="mt-5 font-display text-2xl">{artist.child_name}</h2><p className="mt-2 text-xs uppercase tracking-wider text-primary">Age {artist.age_years} · {artist.gender.replaceAll("_", " ")} · Child Artist</p>{artist.city && <p className="mt-2 text-xs text-muted-foreground">{[artist.city, artist.state, artist.country].filter(Boolean).join(", ")}</p>}{artist.bio && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{artist.bio}</p>}{artist.talent_categories?.length > 0 && <p className="mt-4 text-xs text-muted-foreground">Categories: {artist.talent_categories.join(", ")}</p>}{artist.skills?.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Skills: {artist.skills.join(", ")}</p>}<button type="button" disabled={contact.isPending} onClick={() => contact.mutate(artist.id)} className="mt-5 w-full bg-primary px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary-foreground disabled:opacity-50">Contact parent / guardian</button></article>)}</div>
      </section>
    </>
  );
}

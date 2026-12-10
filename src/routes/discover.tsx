import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Search, MapPin, Crown } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { supabase } from "@/integrations/supabase/client";
import { MODEL_PHOTOS_BUCKET } from "@/lib/model-profile";
import { useAuth } from "@/hooks/use-auth";

type PublicModel = {
  id: string; full_name: string; city: string | null; country: string | null; bio: string;
  categories: string[]; skills: string[]; avatar_path: string | null; avatar_thumb_path: string | null;
  is_premium: boolean; is_founding_member: boolean; created_at: string; avatar_url?: string | null;
};

const db = supabase as unknown as SupabaseClient;

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Models", value: "model" },
];

export const Route = createFileRoute("/discover")({
  head: () => ({ meta: [
    { title: "Discover Talent — DreamArtz" },
    { name: "description", content: "Discover approved public model portfolios on DreamArtz." },
    { property: "og:title", content: "Discover Talent — DreamArtz" },
    { property: "og:description", content: "Discover fashion talent on DreamArtz." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const profileGate = useQuery({
    queryKey: ["discover-agency-access", session?.user.id],
    queryFn: async () => {
      const { data, error } = await db.from("profiles").select("account_type, agency_logo_path, agency_website_url, agency_instagram_url").eq("id", session!.user.id).maybeSingle();
      if (error) throw error;
      return data as { account_type: string | null; agency_logo_path: string | null; agency_website_url: string | null; agency_instagram_url: string | null } | null;
    },
    enabled: Boolean(session), retry: false,
  });
  const adminAccess = useQuery({
    queryKey: ["discover-admin-access", session?.user.id],
    queryFn: async () => {
      const [{ data: superAdmin }, { data: reviewer }] = await Promise.all([
        db.rpc("is_super_admin"),
        db.rpc("has_admin_permission", { _permission: "approve_models" }),
      ]);
      return Boolean(superAdmin || reviewer);
    },
    enabled: Boolean(session), retry: false,
  });
  const profileComplete = Boolean(profileGate.data?.agency_logo_path && (profileGate.data?.agency_website_url || profileGate.data?.agency_instagram_url));
  const isAdmin = adminAccess.data === true;
  const canSearch = Boolean(session && (isAdmin || (profileGate.data?.account_type === "agency" && profileComplete)));
  const models = useQuery({
    queryKey: ["discover-public-models", session?.user.id],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_models");
      if (error) throw error;
      const rows = (data ?? []) as PublicModel[];
      const paths = rows.flatMap((model) => model.avatar_thumb_path ? [model.avatar_thumb_path] : model.avatar_path ? [model.avatar_path] : []);
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths, 3600);
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
      }
      return rows.map((model) => ({
        ...model,
        avatar_url: model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) ?? null : model.avatar_path ? signed.get(model.avatar_path) ?? null : null,
      }));
    },
    staleTime: 60_000,
    retry: false,
    enabled: canSearch && !profileGate.isLoading && !adminAccess.isLoading,
  });

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (models.data ?? []).filter((model) => {
      const matchesTerm = !term || [model.full_name, model.city, model.country, model.bio, ...model.categories, ...model.skills].filter(Boolean).join(" ").toLowerCase().includes(term);
      return matchesTerm && (filter === "all" || filter === "model");
    });
  }, [models.data, search, filter]);

  const premiumVisible = visible.filter((model) => model.is_premium || model.is_founding_member);
  const regularVisible = visible.filter((model) => !model.is_premium && !model.is_founding_member);

  return (
    <>
      <PageHero eyebrow="Discover" title={<>Find the <em className="text-gold-gradient">face</em> of your story.</>} intro="Explore approved model portfolios and connect with fashion talent across India." />
      <section className="container-luxe py-16 md:py-24">
        {!session ? (
          <div className="max-w-2xl border border-border p-8"><h2 className="font-display text-3xl">Model search is for Agency / Casting accounts</h2><p className="mt-3 text-sm text-muted-foreground">Please sign in with an approved Agency / Casting account to search model portfolios.</p><Link to="/login" className="mt-5 inline-block text-sm text-primary underline">Sign in</Link></div>
        ) : profileGate.isLoading || adminAccess.isLoading ? (
          <p className="text-sm text-muted-foreground">Checking your access…</p>
        ) : !isAdmin && profileGate.data?.account_type !== "agency" ? (
          <div className="max-w-2xl border border-border p-8"><h2 className="font-display text-3xl">Agency / Casting access only</h2><p className="mt-3 text-sm text-muted-foreground">Only Agency / Casting accounts can search approved model portfolios. Your current account does not have this access.</p></div>
        ) : !isAdmin && !profileComplete ? (
          <div className="max-w-2xl border border-primary/40 p-8"><h2 className="font-display text-3xl">Complete your Agency / Casting profile</h2><p className="mt-3 text-sm text-muted-foreground">Add your agency logo and at least one official website or Instagram link before searching models.</p><Link to="/account" className="mt-5 inline-block text-sm text-primary underline">Complete agency details</Link></div>
        ) : <>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <label className="flex w-full max-w-md items-center gap-3 border-b border-input pb-3 focus-within:border-primary">
            <Search className="size-4 text-muted-foreground" strokeWidth={1.25} />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, city, skill or style" className="w-full bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none" />
          </label>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((item) => <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className={`eyebrow border px-4 py-2 text-[0.6rem] transition-colors ${filter === item.value ? "border-primary text-primary" : "border-border text-foreground/70 hover:border-foreground/40"}`}>{item.label}</button>)}
          </div>
        </div>
        {models.isLoading && <p className="mt-14 text-sm text-muted-foreground">Loading approved profiles…</p>}
        {models.isError && <p role="alert" className="mt-14 border border-border p-5 text-sm text-muted-foreground">Profiles could not be loaded right now. Please refresh and try again.</p>}
        {premiumVisible.length > 0 && (
          <section className="mt-14">
            <div className="mb-7 flex items-end justify-between gap-4"><div><p className="eyebrow text-primary">Featured talent</p><h2 className="mt-3 font-display text-3xl md:text-4xl">Premium Models</h2></div><span className="text-xs text-muted-foreground">Priority profiles</span></div>
            <ModelGrid items={premiumVisible} />
          </section>
        )}
        {regularVisible.length > 0 && (
          <section className="mt-16">
            <div className="mb-7"><p className="eyebrow text-primary">Discover</p><h2 className="mt-3 font-display text-3xl md:text-4xl">All models</h2></div>
            <ModelGrid items={regularVisible} />
          </section>
        )}
        {models.data && visible.length === 0 && <div className="mt-14 border border-border p-8 text-center"><p className="font-display text-2xl">{models.data.length ? "No profiles match your search." : "The stage is waiting."}</p><p className="mt-3 text-sm text-muted-foreground">{models.data.length ? "Try another name, city or skill." : "Approved public model profiles will appear here. No placeholder talent profiles are displayed."}</p></div>}
        </>}
      </section>
    </>
  );
}

function ModelGrid({ items }: { items: PublicModel[] }) {
  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((model) => (
        <Link key={model.id} to="/models/$modelId" params={{ modelId: model.id }} className="group block">
          <div className="relative aspect-[3/4] overflow-hidden bg-card">
            {model.avatar_url ? <img src={model.avatar_url} alt={model.full_name} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" /> : <div className="flex size-full items-center justify-center font-display text-5xl text-primary/60">{model.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0,2).toUpperCase()}</div>}
            {(model.is_premium || model.is_founding_member) && <span className="absolute left-4 top-4 flex items-center gap-2 bg-background/90 px-3 py-2 text-[0.62rem] uppercase tracking-widest text-primary"><Crown className="size-3" />Premium</span>}
          </div>
          <div className="mt-5 flex items-start justify-between gap-4">
            <div><h2 className="font-display text-2xl">{model.full_name}</h2>{(model.city || model.country) && <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3" />{[model.city,model.country].filter(Boolean).join(", ")}</p>}</div>
            <span className="text-xs text-primary group-hover:underline">View profile ↗</span>
          </div>
          {model.skills?.length > 0 && <p className="mt-3 text-xs text-muted-foreground">{model.skills.slice(0,4).join(" · ")}</p>}
          {model.bio && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{model.bio}</p>}
        </Link>
      ))}
    </div>
  );
}

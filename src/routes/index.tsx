import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowUpRight, BadgeCheck, Flag, ShieldCheck, Sparkles, Crown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/site/SectionHeading";
import { CREATIVES, ROLES } from "@/lib/sample-data";
import { supabase } from "@/integrations/supabase/client";
import { MODEL_PHOTOS_BUCKET } from "@/lib/model-profile";
import brandCampaign from "@/assets/brand-campaign.jpg";
import hero from "@/assets/hero-model.jpg";
const maleModel = "data:image/webp;base64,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";
import runway from "@/assets/runway.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DREAMARTZ — Where Talent Meets Opportunity" },
      {
        name: "description",
        content:
          "A premium fashion and talent discovery platform connecting models, brands, agencies, photographers, makeup artists and stylists — starting in India.",
      },
      { property: "og:title", content: "DREAMARTZ — Where Talent Meets Opportunity" },
      {
        property: "og:description",
        content: "Connecting models, brands, agencies and fashion creatives. Starting in India, built for the world.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const db = supabase as unknown as SupabaseClient;
type HomePremiumModel = { id: string; full_name: string; city: string | null; country: string; bio: string; avatar_path: string | null; avatar_thumb_path: string | null; is_founding_member?: boolean; avatar_url?: string | null };

const MARQUEE = ["Models", "Brands", "Agencies", "Photographers", "Makeup Artists", "Stylists", "Designers", "Casting Directors"];

function Index() {
  return (
    <>
      <Hero />
      <Marquee />
      <ModelWelcome />
      <Roles />
      <DiscoverModels />
      <NewJoineesHome />
      <ChildArtistsHome />
      <PremiumModelsHome />
      <Castings />
      <FeaturedBrands />
      <CreativeProfessionals />
      <HowItWorks />
      <Trust />
      <Cities />
      <FinalCta />
    </>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-[100svh] items-end overflow-hidden">
      <img
        src={hero}
        alt="Model in a sculptural black couture gown"
        width={1920}
        height={1088}
        className="absolute inset-0 size-full animate-slow-zoom object-cover object-[70%_center]"
      />
      <div className="absolute inset-0 bg-veil" />
      <div className="absolute inset-0 bg-fade-up" />

      <div className="container-luxe relative pb-16 pt-32 md:pb-24">
        <p className="eyebrow animate-rise text-primary">The International Fashion Talent Platform</p>
        <h1 className="mt-6 max-w-5xl animate-rise text-[2.9rem] leading-[0.95] sm:text-7xl md:text-8xl lg:text-[8.5rem]">
          Where talent
          <br />
          meets <em className="text-gold-gradient">opportunity.</em>
        </h1>
        <p className="mt-8 max-w-xl animate-rise text-base leading-relaxed text-foreground/75 md:text-lg">
          DREAMARTZ connects models, brands, agencies and creative professionals — photographers, makeup artists
          and stylists — on one elegant platform built to get you seen, cast and booked.
        </p>
        <div className="mt-10 flex animate-rise flex-col gap-3 sm:flex-row">
          <Button asChild variant="luxe" size="xl">
            <Link to="/castings">Explore Opportunities</Link>
          </Button>
          <Button asChild variant="couture" size="xl">
            <Link to="/join">Join DREAMARTZ</Link>
          </Button>
        </div>
        <dl className="mt-14 hidden animate-rise grid-cols-3 gap-10 border-t border-border pt-8 sm:grid sm:max-w-xl">
          {[
            ["Models", "Discover faces"],
            ["Castings", "Apply in a tap"],
            ["Free", "Free to join"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-display text-2xl md:text-3xl">{k}</dt>
              <dd className="eyebrow mt-2 text-[0.6rem] text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="absolute bottom-8 right-8 hidden items-center gap-3 lg:flex">
        <span className="eyebrow text-foreground/60">Scroll</span>
        <span className="h-px w-16 bg-primary" />
      </div>
    </section>
  );
}

function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className="overflow-hidden border-y border-border py-6">
      <div className="flex w-max animate-marquee gap-12">
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-12 font-display text-2xl italic text-foreground/80 md:text-3xl">
            {item}
            <span className="text-primary not-italic">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function ModelWelcome() {
  return (
    <section className="container-luxe py-20 md:py-28">
      <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div><p className="eyebrow text-primary">Every face. Every possibility.</p><h2 className="mt-5 text-4xl md:text-6xl">A stage for <em className="text-gold-gradient">all models.</em></h2></div>
        <Button asChild variant="couture" size="lg"><Link to="/join" search={{ type: "model" }}>Join as a model</Link></Button>
      </div>
      <div className="grid md:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden">
          <img src={hero} alt="Female fashion model wearing a sculptural black couture gown in an editorial setting" loading="lazy" className="size-full object-cover object-[70%_center]" />
          <div className="absolute inset-0 bg-fade-up" />
          <p className="absolute bottom-8 left-8 font-display text-3xl text-foreground">Women in fashion.</p>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden bg-black">
          <img src={maleModel} alt="Male fashion model in a black suit, photographed in monochrome against a dramatic black studio background" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover object-[35%_center] grayscale" />
          <div className="absolute inset-0 bg-gradient-to-l from-black/95 via-black/65 to-transparent" />
          <div className="absolute inset-y-0 right-0 flex w-[58%] flex-col justify-center p-5 sm:p-7 md:p-8">
            <p className="eyebrow text-primary">Male models</p>
            <h3 className="mt-4 text-3xl leading-tight md:text-4xl">Your presence.<br /><em className="text-primary">Your next chapter.</em></h3>
            <p className="mt-4 text-sm leading-relaxed text-white/75 md:text-base">From menswear and runway to commercial campaigns, DREAMARTZ welcomes established and aspiring male models.</p>
            <Button asChild variant="luxe" size="lg" className="mt-6 self-start"><Link to="/join" search={{ type: "model" }}>Join as a male model</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Roles() {
  return (
    <section className="container-luxe py-24 md:py-36">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading
            eyebrow="One stage"
            title={
              <>
                Every creative
                <br />
                behind the <em className="text-primary">look.</em>
              </>
            }
            intro="Separate, tailored accounts for every part of the fashion world — each with a professional profile and portfolio built to impress."
          />
          <div className="mt-12 grid grid-cols-3 gap-3">
            {[backstage, photographer, stylist].map((src, i) => (
              <div key={i} className="aspect-[3/4] overflow-hidden">
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  width={768}
                  height={1024}
                  className="size-full object-cover grayscale transition-all duration-700 hover:scale-105 hover:grayscale-0"
                />
              </div>
            ))}
          </div>
        </div>

        <ol className="grid gap-px self-start bg-border sm:grid-cols-2 lg:col-span-7">
          {ROLES.map((role, i) => (
            <li key={role.title} className="group bg-background p-8 transition-colors duration-500 hover:bg-card md:p-10">
              <span className="font-display text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 text-3xl transition-colors group-hover:text-primary">{role.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{role.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function DiscoverModels() {
  const models = useQuery({
    queryKey: ["home-discover-models"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_homepage_public_models");
      if (error) throw error;
      const rows = (data ?? []) as HomePremiumModel[];
      const paths = rows.slice(0,3).flatMap((model) => model.avatar_thumb_path ? [model.avatar_thumb_path] : model.avatar_path ? [model.avatar_path] : []);
      const signed = new Map<string,string>();
      if (paths.length) {
        const { data: urls } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths,3600);
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path,item.signedUrl);
      }
      return rows.slice(0,3).map((model) => ({...model,avatar_url:model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) ?? null : model.avatar_path ? signed.get(model.avatar_path) ?? null : null}));
    },
    staleTime: 60_000,
    retry: false,
  });
  return (
    <section className="section-ivory py-24 md:py-36">
      <div className="container-luxe">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <SectionHeading eyebrow="Discover models" title={<>Faces the world <em>will know.</em></>} intro="Browse approved model portfolios by look, city and experience — from first-timers to runway regulars." />
          <Button asChild variant="ink" size="xl"><Link to="/discover">Discover all models</Link></Button>
        </div>
        {models.isLoading && <p className="mt-16 text-sm text-muted-foreground">Loading approved models…</p>}
        {models.isError && <p className="mt-16 text-sm text-muted-foreground">Model profiles are temporarily unavailable.</p>}
        {models.data && models.data.length > 0 && <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{models.data.map((model) => <Link key={model.id} to="/models/$modelId" params={{modelId:model.id}} className="group block"><div className="aspect-[3/4] overflow-hidden bg-card">{model.avatar_url ? <img src={model.avatar_url} alt={model.full_name} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" /> : <div className="flex size-full items-center justify-center font-display text-5xl text-primary/60">{model.full_name.slice(0,1)}</div>}</div><h3 className="mt-4 font-display text-2xl">{model.full_name}</h3>{model.city && <p className="mt-2 text-xs text-muted-foreground">{model.city}, {model.country}</p>}</Link>)}</div>}
        {models.data?.length === 0 && <p className="mt-16 border border-border p-6 text-sm text-muted-foreground">Approved model profiles will appear here. No placeholder talent profiles are displayed.</p>}
      </div>
    </section>
  );
}


type NewJoinee = {
  id: string;
  is_approved: boolean;
  avatar_path: string | null;
  avatar_thumb_path: string | null;
  avatar_url?: string | null;
};

function NewJoineesHome() {
  const [pendingPhotoPreview, setPendingPhotoPreview] = useState<string | null>(null);
  const joinees = useQuery({
    queryKey: ["home-new-joinees"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_new_joinees");
      if (error) throw error;
      const rows = (data ?? []) as NewJoinee[];
      const paths = [...new Set(rows.flatMap((model) =>
        [model.avatar_thumb_path, model.avatar_path].filter((path): path is string => Boolean(path)),
      ))];
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls, error: signError } = await supabase.storage
          .from(MODEL_PHOTOS_BUCKET)
          .createSignedUrls(paths, 3600);
        if (signError) throw signError;
        for (const item of urls ?? []) {
          if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
        }
      }
      return rows
        .map((model) => ({
          ...model,
          avatar_url: (model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) : null)
            ?? (model.avatar_path ? signed.get(model.avatar_path) : null)
            ?? null,
        }))
        .filter((model) => Boolean(model.avatar_url));
    },
    staleTime: 60_000,
    retry: false,
  });

  return (
    <section className="container-luxe py-20 md:py-28">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <SectionHeading
          eyebrow="A warm welcome"
          title={<>Meet our <em className="text-primary">new joinees.</em></>}
          intro="A photo wall welcoming the newest models to the DREAMARTZ community."
        />
        <Button asChild variant="couture" size="lg">
          <Link to="/join" search={{ type: "model" }}>Join the community</Link>
        </Button>
      </div>

      {joinees.isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading new model photos…</p>}
      {joinees.isError && (
        <p role="alert" className="mt-10 border border-border p-5 text-sm text-muted-foreground">
          New Joinees could not be loaded right now.
        </p>
      )}
      {joinees.data && joinees.data.length > 0 ? (
        <div className="mt-12 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
          {joinees.data.map((model) => {
            const photo = (
              <img
                src={model.avatar_url!}
                alt="DREAMARTZ model profile photo"
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
            );
            return model.is_approved ? (
              <Link
                key={model.id}
                to="/models/$modelId"
                params={{ modelId: model.id }}
                aria-label="Open model profile"
                className="group block aspect-square overflow-hidden bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {photo}
              </Link>
            ) : (
              <button
                key={model.id}
                type="button"
                onClick={() => setPendingPhotoPreview(model.avatar_url ?? null)}
                aria-label="Preview model photo"
                className="group block aspect-square overflow-hidden bg-card text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {photo}
              </button>
            );
          })}
        </div>
      ) : joinees.data && joinees.data.length === 0 ? (
        <p className="mt-10 border border-border p-6 text-sm text-muted-foreground">
          New model photos will appear here as members join the community.
        </p>
      ) : null}

      <Dialog open={Boolean(pendingPhotoPreview)} onOpenChange={(open) => !open && setPendingPhotoPreview(null)}>
        <DialogContent className="max-w-[min(96vw,1000px)] border-border bg-background p-3 sm:rounded-none md:p-5">
          <DialogTitle className="sr-only">Model photo preview</DialogTitle>
          <DialogDescription className="sr-only">Photo preview only.</DialogDescription>
          {pendingPhotoPreview && (
            <img
              src={pendingPhotoPreview}
              alt="Model photo preview"
              decoding="async"
              className="mx-auto max-h-[82vh] w-auto max-w-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ChildArtistsHome() {
  return (
    <section className="container-luxe py-16 md:py-24">
      <div className="grid gap-8 border border-border bg-card p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-12">
        <div>
          <p className="eyebrow text-primary">A dedicated space · Ages 0–17</p>
          <h2 className="mt-4 font-display text-3xl md:text-5xl">Introducing <em className="text-gold-gradient">Child Artists.</em></h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">A carefully reviewed space for young talent, with every profile created and managed by a parent or legal guardian. Children do not need their own account.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
          <Button asChild variant="luxe" size="lg"><Link to="/child-artists">Explore Child Artists</Link></Button>
          <Button asChild variant="couture" size="lg"><Link to="/join">Join as a Parent / Guardian</Link></Button>
        </div>
      </div>
    </section>
  );
}

function PremiumModelsHome() {
  const premium = useQuery({
    queryKey: ["home-premium-models"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_premium_models");
      if (error) throw error;
      const rows = (data ?? []) as HomePremiumModel[];
      const paths = rows.flatMap((model) => model.avatar_thumb_path ? [model.avatar_thumb_path] : model.avatar_path ? [model.avatar_path] : []);
      const signed = new Map<string,string>();
      if (paths.length) {
        const { data: urls } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths, 3600);
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path,item.signedUrl);
      }
      return rows.map((model) => ({...model,avatar_url:model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) ?? null : model.avatar_path ? signed.get(model.avatar_path) ?? null : null}));
    },
    staleTime: 60_000,
    retry: false,
  });
  return (
    <section className="container-luxe py-20 md:py-28">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <SectionHeading eyebrow="Featured talent" title={<>Premium <em className="text-primary">models.</em></>} intro="Discover approved models with Premium visibility and priority placement on DREAMARTZ." />
        <Button asChild variant="couture" size="lg"><Link to="/premium-models">View all Premium Models</Link></Button>
      </div>
      {premium.isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading Premium profiles…</p>}
      {premium.isError && <p role="alert" className="mt-10 border border-border p-5 text-sm text-muted-foreground">Premium profiles are temporarily unavailable.</p>}
      {premium.data && premium.data.length > 0 ? (
        <div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {premium.data.slice(0,4).map((model) => (
            <Link key={model.id} to="/models/$modelId" params={{modelId:model.id}} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden bg-card">
                {model.avatar_url ? <img src={model.avatar_url} alt={model.full_name} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" /> : <div className="flex size-full items-center justify-center font-display text-5xl text-primary/60">{model.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0,2).toUpperCase()}</div>}
                <span className="absolute left-3 top-3 flex items-center gap-2 bg-background/90 px-3 py-2 text-[0.6rem] uppercase tracking-widest text-primary"><Crown className="size-3" />Premium</span>
              </div>
              <h3 className="mt-4 font-display text-2xl">{model.full_name}</h3>
              {model.city && <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3" />{model.city}, {model.country}</p>}
            </Link>
          ))}
        </div>
      ) : premium.data && premium.data.length === 0 ? (
        <p className="mt-10 border border-border p-6 text-sm text-muted-foreground">Premium model profiles will appear here as approved models join the programme.</p>
      ) : null}
    </section>
  );
}

function Castings() {
  const calls = useQuery({
    queryKey: ["home-live-casting-calls"],
    queryFn: async () => {
      const { data, error } = await db.from("casting_calls").select("id,title,city,state,country,application_deadline,compensation").eq("status","published").gte("application_deadline",new Date().toISOString().slice(0,10)).order("application_deadline",{ascending:true}).limit(3);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    retry: false,
  });
  return (
    <section className="relative overflow-hidden py-24 md:py-36">
      <img src={runway} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-25" />
      <div className="absolute inset-0 bg-fade-up" />
      <div className="container-luxe relative grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading eyebrow="Latest casting calls" title={<>Your next<br /><em className="text-gold-gradient">booking</em> awaits.</>} intro="Browse genuine opportunities and apply directly from your model account." />
          <Button asChild variant="couture" size="xl" className="mt-10"><Link to="/castings">Browse all castings</Link></Button>
        </div>
        <div className="flex flex-col justify-center border-y border-border py-8 lg:col-span-7">
          {calls.isLoading && <p className="text-sm text-muted-foreground">Loading current opportunities…</p>}
          {calls.isError && <p className="text-sm text-muted-foreground">Casting opportunities are temporarily unavailable.</p>}
          {calls.data?.length ? calls.data.map((call) => (
            <div key={call.id} className="border-b border-border py-5 last:border-0">
              <h3 className="font-display text-2xl">{call.title}</h3>
              <p className="mt-2 text-xs text-muted-foreground">{[call.city,call.state,call.country].filter(Boolean).join(", ")} · Apply by {new Date(call.application_deadline+"T00:00:00").toLocaleDateString("en-IN",{dateStyle:"medium"})}</p>
              {call.compensation && <p className="mt-2 text-xs text-primary">{call.compensation}</p>}
            </div>
          )) : calls.data && <div><p className="eyebrow text-primary">Opportunities coming soon</p><h3 className="mt-4 max-w-xl font-display text-3xl md:text-4xl">The next great campaign starts with a real casting.</h3><p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">No live casting calls have been published yet. Check back as verified opportunities are added.</p></div>}
        </div>
      </div>
    </section>
  );
}

function FeaturedBrands() {
  return (
    <section className="py-24 md:py-36">
      <div className="container-luxe grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="relative overflow-hidden lg:col-span-6">
          <img
            src={brandCampaign}
            alt="Luxury handbag, gold jewellery and silk scarf on black marble"
            loading="lazy"
            width={1600}
            height={1008}
            className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]"
          />
          <div className="absolute inset-0 bg-fade-up" />
          <p className="absolute bottom-6 left-6 max-w-xs font-display text-2xl leading-tight md:text-3xl">
            Cast your next campaign with <em className="text-gold-gradient">confidence.</em>
          </p>
        </div>

        <div className="lg:col-span-6">
          <SectionHeading
            eyebrow="Featured brands"
            title={
              <>
                Houses that <em className="text-primary">cast</em> here.
              </>
            }
            intro="Fashion, beauty and jewellery brands use DREAMARTZ to post castings, review portfolios and book talent directly."
          />
          <div className="mt-12 border-y border-border py-10">
            <p className="eyebrow text-primary">A growing community</p>
            <h3 className="mt-4 font-display text-3xl md:text-4xl">Your brand could be among the first.</h3>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
              We will feature verified brand partners here as they join. No placeholder brands or unverified listings.
            </p>
          </div>
          <Button asChild variant="couture" size="xl" className="mt-10">
            <Link to="/join">Join as a brand</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function CreativeProfessionals() {
  return (
    <section className="section-ivory py-24 md:py-36">
      <div className="container-luxe">
        <SectionHeading
          align="center"
          eyebrow="Creative professionals"
          title={
            <>
              The artists <em>behind every frame.</em>
            </>
          }
          intro="Photographers, makeup artists and stylists showcase their work, get hired for shoots and collaborate with talent and brands."
        />
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {CREATIVES.map((c) => (
            <Link to="/discover" key={c.role} className="group relative block aspect-[3/4] overflow-hidden bg-ink text-ivory">
              <img
                src={c.image}
                alt={c.role}
                loading="lazy"
                width={768}
                height={1024}
                className="absolute inset-0 size-full object-cover transition-transform duration-1000 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                <p className="eyebrow text-[0.6rem] text-gold">{c.count}</p>
                <h3 className="mt-3 flex items-center justify-between text-3xl md:text-4xl">
                  {c.role}
                  <ArrowUpRight className="size-6 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" strokeWidth={1} />
                </h3>
                <p className="mt-2 text-xs text-ivory/60">Showcase your work and connect with the fashion community.</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Create your profile", body: "Choose your account — model, brand, agency or creative — and build a portfolio with photos and video." },
  { title: "Get verified", body: "Our team reviews profiles so everyone can connect with confidence." },
  { title: "Discover & connect", body: "Brands post castings and search talent. Talent and creatives apply and message directly." },
  { title: "Get booked", body: "Land campaigns, runways and shoots — and grow a career that travels the world." },
];

function HowItWorks() {
  return (
    <section className="container-luxe py-24 md:py-36">
      <SectionHeading
        align="center"
        eyebrow="How it works"
        title={
          <>
            From profile to <em className="text-primary">booking.</em>
          </>
        }
      />
      <p className="mx-auto mt-6 max-w-xl text-center text-muted-foreground">
        One simple journey for talent, brands, agencies and creative professionals.
      </p>
      <div className="mt-20 grid gap-12 sm:grid-cols-2 md:gap-8 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <div key={s.title} className="relative text-center">
            <span className="font-display text-7xl text-gold-gradient md:text-8xl">{i + 1}</span>
            <div className="gold-rule mx-auto my-8 w-24" />
            <h3 className="text-2xl md:text-3xl">{s.title}</h3>
            <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const TRUST = [
  { icon: BadgeCheck, title: "Verified profiles", body: "Identity and portfolio checks for talent, brands and agencies." },
  { icon: ShieldCheck, title: "Active moderation", body: "A dedicated team keeps content professional and respectful." },
  { icon: Flag, title: "Report anything", body: "Flag suspicious castings or messages — we review every report." },
  { icon: Sparkles, title: "Free to join", body: "Create a profile and connect with the fashion community." },
];

function Trust() {
  return (
    <section className="border-y border-border bg-card py-24 md:py-32">
      <div className="container-luxe grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading
            eyebrow="Trust & safety"
            title={
              <>
                Safe by <em className="text-primary">design.</em>
              </>
            }
            intro="Fashion should be glamorous, never risky. Safety is built into every part of DREAMARTZ."
          />
        </div>
        <div className="grid gap-px bg-border sm:grid-cols-2 lg:col-span-8">
          {TRUST.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-card p-8 md:p-10">
              <Icon className="size-7 text-primary" strokeWidth={1} />
              <h3 className="mt-6 text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const CITIES = ["Mumbai", "New Delhi", "Bengaluru", "Kolkata", "Chennai", "Hyderabad", "Jaipur", "Goa"];

function Cities() {
  return (
    <section className="container-luxe py-24 text-center md:py-36">
      <p className="eyebrow text-primary">Starting with India</p>
      <h2 className="mx-auto mt-6 max-w-4xl text-4xl leading-[1.05] md:text-6xl">
        Built for India's fashion capitals. <em className="text-muted-foreground">Ready for the world.</em>
      </h2>
      <ul className="mx-auto mt-14 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-4">
        {CITIES.map((c) => (
          <li key={c} className="eyebrow text-foreground/70">
            {c}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="grid md:grid-cols-2">
      <CtaPanel
        eyebrow="For talent"
        title="Be seen by the brands that matter."
        cta="Join as talent"
        className="bg-background"
      />
      <CtaPanel
        eyebrow="For brands & agencies"
        title="Find the perfect face for every campaign."
        cta="Join as a brand"
        className="section-ivory"
        ink
      />
    </section>
  );
}

function CtaPanel({
  eyebrow,
  title,
  cta,
  className,
  ink,
}: {
  eyebrow: string;
  title: string;
  cta: string;
  className?: string;
  ink?: boolean;
}) {
  return (
    <div className={`flex min-h-[26rem] flex-col justify-between gap-10 p-10 md:p-16 lg:p-20 ${className ?? ""}`}>
      <p className={`eyebrow ${ink ? "" : "text-primary"}`}>{eyebrow}</p>
      <h2 className="max-w-md text-4xl leading-[1.05] md:text-5xl">{title}</h2>
      <div>
        <Button asChild variant={ink ? "ink" : "luxe"} size="xl">
          <Link to="/join">{cta}</Link>
        </Button>
      </div>
    </div>
  );
}

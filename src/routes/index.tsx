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
import maleModel from "@/assets/male-model-home.webp";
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
      <DreamArtzEditorial />
      <ExploreSpotlight />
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


function DreamArtzEditorial() {
  const stories = [
    {
      category: "The fashion edit",
      title: "Runway, reimagined",
      description: "Explore the ideas, silhouettes and creative voices shaping fashion now.",
      image: runway,
    },
    {
      category: "Beauty & grooming",
      title: "The details behind the look",
      description: "A closer look at makeup, grooming and the artistry behind every frame.",
      image: backstage,
    },
    {
      category: "Behind the lens",
      title: "More than a photograph",
      description: "Discover the creative direction, lighting and collaboration behind strong imagery.",
      image: photographer,
    },
  ];

  return (
    <section className="container-luxe py-20 md:py-28" aria-labelledby="dreamartz-editorial-heading">
      <div className="flex flex-col justify-between gap-7 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="eyebrow text-primary">Ideas, inspiration & industry</p>
          <h2 id="dreamartz-editorial-heading" className="mt-4 font-display text-4xl md:text-6xl">
            DREAMARTZ <em className="text-gold-gradient">Editorial.</em>
          </h2>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
            Your read on fashion, beauty, photography and the creative people behind every look. Discover fresh perspectives from across the industry.
          </p>
        </div>
        <Button asChild variant="luxe" size="lg">
          <Link to="/explore">Explore all stories <ArrowUpRight className="ml-2 size-4" /></Link>
        </Button>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {stories.map((story) => (
          <Link to="/explore" key={story.title} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden bg-card">
              <img src={story.image} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent opacity-70" />
              <span className="absolute bottom-4 left-4 eyebrow text-white">{story.category}</span>
            </div>
            <h3 className="mt-5 font-display text-2xl transition-colors group-hover:text-primary md:text-3xl">{story.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{story.description}</p>
            <span className="mt-4 inline-flex items-center text-xs uppercase tracking-[0.14em] text-primary">Read the edit <ArrowUpRight className="ml-2 size-4" /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ExploreSpotlight() {
  return (
    <section className="container-luxe py-16 md:py-24">
      <div className="relative overflow-hidden border border-border bg-card">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <div className="relative min-h-[300px] overflow-hidden">
            <img src={runway} alt="Fashion runway" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 hover:scale-[1.03]" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
            <p className="absolute bottom-6 left-6 eyebrow text-primary">The DREAMARTZ edit</p>
          </div>
          <div className="flex flex-col justify-center p-7 md:p-12">
            <p className="eyebrow text-primary">Explore beyond profiles</p>
            <h2 className="mt-4 font-display text-4xl leading-tight md:text-5xl">Your front-row seat to <em className="text-gold-gradient">fashion.</em></h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted-foreground">Discover runway, modelling, beauty, photography and styling inspiration. Open to everyone — no account needed to explore.</p>
            <div className="mt-7 flex flex-wrap gap-2 text-[0.65rem] uppercase tracking-wider text-foreground/70">
              {["Runway","Modelling","Beauty","Photography","Styling"].map((label) => <span key={label} className="border border-border px-3 py-2">{label}</span>)}
            </div>
            <Button asChild variant="luxe" size="lg" className="mt-8 self-start"><Link to="/explore">Explore DREAMARTZ <ArrowUpRight className="ml-2 size-4" /></Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function ModelWelcome() {
  const panels = [
    {
      eyebrow: "For women models",
      title: <>Women in <em className="text-gold-gradient">fashion.</em></>,
      description: "From editorial and runway to beauty and commercial campaigns, make your next move with DREAMARTZ.",
      image: hero,
      imageAlt: "Female fashion model wearing a sculptural black couture gown in an editorial setting",
      imageClass: "object-cover object-[68%_center]",
      cta: "Explore opportunities",
    },
    {
      eyebrow: "For men models",
      title: <>Your presence. <em className="text-gold-gradient">Your next chapter.</em></>,
      description: "From menswear and runway to commercial campaigns, bring your look and ambition to the right opportunities.",
      image: maleModel,
      imageAlt: "Male fashion model wearing a tailored charcoal suit",
      imageClass: "object-cover object-top",
      cta: "Join as a male model",
    },
  ];

  return (
    <section className="container-luxe py-20 md:py-28">
      <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="eyebrow text-primary">Every face. Every possibility.</p>
          <h2 className="mt-5 text-4xl md:text-6xl">A stage for <em className="text-gold-gradient">all models.</em></h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
            A place for every look, every story and every next step in fashion.
          </p>
        </div>
        <Button asChild variant="couture" size="lg">
          <Link to="/join" search={{ type: "model" }}>Join DREAMARTZ</Link>
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {panels.map((panel) => (
          <article key={panel.eyebrow} className="group relative isolate aspect-[4/5] min-h-[520px] overflow-hidden bg-[#171513] md:min-h-[600px]">
            <img
              src={panel.image}
              alt={panel.imageAlt}
              loading={panel.eyebrow === "For men models" ? "eager" : "lazy"}
              fetchPriority={panel.eyebrow === "For men models" ? "high" : "auto"}
              decoding="async"
              className={`absolute inset-0 size-full transition-transform duration-700 group-hover:scale-[1.025] ${panel.imageClass}`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/5" />
            <div className="absolute inset-x-0 bottom-0 p-7 text-white sm:p-9 md:p-10">
              <p className="eyebrow text-[#E6C77A]">{panel.eyebrow}</p>
              <h3 className="mt-4 max-w-lg font-display text-4xl leading-[1.05] sm:text-5xl">{panel.title}</h3>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/85">{panel.description}</p>
              <Button asChild variant="couture" size="lg" className="mt-6 border-white/70 text-white hover:bg-white hover:text-black">
                <Link to="/join" search={{ type: "model" }}>{panel.cta}</Link>
              </Button>
            </div>
          </article>
        ))}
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
      // Prefer the original avatar for reliable rendering; use the thumbnail only as a fallback.
      const paths = [...new Set(rows.flatMap((model) =>
        [model.avatar_path, model.avatar_thumb_path].filter((path): path is string => Boolean(path)),
      ))];
      const signed = new Map<string, string>();
      if (paths.length) {
        // Photo signing is best-effort: a single inaccessible object must never
        // turn the whole New Joinees section into a loading error.
        try {
          const { data: urls } = await supabase.storage
            .from(MODEL_PHOTOS_BUCKET)
            .createSignedUrls(paths, 3600);
          for (const item of urls ?? []) {
            if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
          }
        } catch {
          // Fall through to per-photo signing below.
        }
        const missingPaths = paths.filter((path) => !signed.has(path));
        const fallbacks = await Promise.all(missingPaths.map(async (path) => {
          try {
            const { data, error } = await supabase.storage
              .from(MODEL_PHOTOS_BUCKET)
              .createSignedUrl(path, 3600);
            return !error && data?.signedUrl ? [path, data.signedUrl] as const : null;
          } catch {
            return null;
          }
        }));
        for (const item of fallbacks) {
          if (item) signed.set(item[0], item[1]);
        }
      }
      return rows
        .map((model) => ({
          ...model,
          avatar_url: (model.avatar_path ? signed.get(model.avatar_path) : null)
            ?? (model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) : null)
            ?? null,
        }))
        .filter((model) => Boolean(model.avatar_url));
    },
    // Keep the public welcome gallery near real time. New members appear
    // shortly after their avatar is uploaded, without visitors refreshing.
    staleTime: 0,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const [failedPhotoIds, setFailedPhotoIds] = useState<Set<string>>(() => new Set());

  return (
    <section className="relative overflow-hidden border-y border-border bg-[#0B0A09] py-20 text-white md:py-28">
      <div className="pointer-events-none absolute -right-32 top-0 size-[28rem] rounded-full bg-[#C5A45B]/[0.07] blur-3xl" />
      <div className="container-luxe relative">
        <div className="grid gap-8 border-b border-white/10 pb-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:pb-12">
          <div className="max-w-2xl">
            <p className="eyebrow text-[#D9BD78]">The latest faces</p>
            <h2 className="mt-5 font-display text-4xl leading-[1.04] sm:text-5xl md:text-6xl">
              Meet the <em className="text-[#D9BD78]">new arrivals.</em>
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/65 md:text-base">
              A first look at the talent joining our creative community. Discover new faces and the people shaping what comes next.
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <span className="eyebrow text-white/45">Fresh talent · New perspectives</span>
            <Button asChild variant="couture" size="lg" className="border-white/40 text-white hover:bg-white hover:text-black">
              <Link to="/join" search={{ type: "model" }}>Join the community <ArrowUpRight className="ml-2 size-4" /></Link>
            </Button>
          </div>
        </div>

        {joinees.isLoading && (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="aspect-[4/5] animate-pulse bg-white/[0.06]" />
            ))}
          </div>
        )}

        {joinees.isError && (
          <div role="alert" className="mt-10 flex flex-col gap-4 border border-white/15 bg-white/[0.03] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-2xl">The gallery is taking a moment.</p>
              <p className="mt-2 text-sm text-white/60">Please try again shortly. We’ll show the latest member photos as soon as they’re available.</p>
            </div>
            <Button type="button" variant="couture" size="lg" onClick={() => void joinees.refetch()} className="shrink-0 border-white/40 text-white hover:bg-white hover:text-black">
              Try again
            </Button>
          </div>
        )}

        {joinees.data && joinees.data.length > 0 && (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {joinees.data.map((model, index) => {
              const photoFailed = failedPhotoIds.has(model.id);
              const cardContent = (
                <div className="relative size-full overflow-hidden bg-[#191715]">
                  {!photoFailed && model.avatar_url ? (
                    <img
                      src={model.avatar_url}
                      alt="DREAMARTZ community member"
                      loading="lazy"
                      decoding="async"
                      onError={() => setFailedPhotoIds((current) => new Set(current).add(model.id))}
                      className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045]"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-gradient-to-br from-[#29251E] to-[#11100F]">
                      <span className="font-display text-4xl text-[#D9BD78]/70">D</span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/10 opacity-80 transition-opacity duration-500 group-hover:opacity-100" />
                  <span className="absolute left-3 top-3 border border-white/30 bg-black/45 px-2.5 py-1.5 text-[0.55rem] uppercase tracking-[0.18em] text-white/90 backdrop-blur-sm sm:left-4 sm:top-4">
                    New arrival
                  </span>
                  <span className="absolute bottom-3 right-3 flex size-8 items-center justify-center rounded-full border border-white/45 bg-black/30 text-white opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:opacity-100 sm:bottom-4 sm:right-4">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
              );
              const cardClass = `group relative block aspect-[4/5] overflow-hidden bg-[#191715] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9BD78] ${index === 0 ? "sm:col-span-2 sm:row-span-2 sm:aspect-[4/5]" : ""}`;
              return model.is_approved ? (
                <Link key={model.id} to="/models/$modelId" params={{ modelId: model.id }} aria-label="Open model profile" className={cardClass}>
                  {cardContent}
                </Link>
              ) : (
                <button key={model.id} type="button" onClick={() => !photoFailed && setPendingPhotoPreview(model.avatar_url ?? null)} aria-label="Preview new member photo" className={cardClass}>
                  {cardContent}
                </button>
              );
            })}
          </div>
        )}

        {joinees.data && joinees.data.length === 0 && (
          <div className="mt-10 border border-white/10 bg-white/[0.025] px-6 py-12 text-center">
            <p className="eyebrow text-[#D9BD78]">A new chapter begins</p>
            <h3 className="mt-4 font-display text-3xl">Your face could be next.</h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/60">New member portraits will appear here as the community grows. Create your profile and introduce yourself to DREAMARTZ.</p>
            <Button asChild variant="couture" size="lg" className="mt-6 border-white/40 text-white hover:bg-white hover:text-black">
              <Link to="/join" search={{ type: "model" }}>Create your profile</Link>
            </Button>
          </div>
        )}
      </div>

      <Dialog open={Boolean(pendingPhotoPreview)} onOpenChange={(open) => !open && setPendingPhotoPreview(null)}>
        <DialogContent className="max-w-[min(96vw,1000px)] border-border bg-background p-3 sm:rounded-none md:p-5">
          <DialogTitle className="sr-only">New member photo preview</DialogTitle>
          <DialogDescription className="sr-only">Photo preview only.</DialogDescription>
          {pendingPhotoPreview && (
            <img src={pendingPhotoPreview} alt="New member photo preview" decoding="async" className="mx-auto max-h-[82vh] w-auto max-w-full object-contain" />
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
      const { data, error } = await db.rpc("get_premium_models_with_founder_flag");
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
                <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-[#D8B65D]/70 bg-[#241C12]/95 px-3 py-2 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#F1D58A] shadow-lg"><Crown className="size-3.5" />Premium Member</span>{model.is_founding_member && <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-[#D8B65D]/50 bg-[#241C12]/95 px-3 py-2 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#F1D58A]"><Sparkles className="size-3" />Founding Member</span>}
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

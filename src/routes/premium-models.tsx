import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MODEL_PHOTOS_BUCKET } from "@/lib/model-profile";
import { MapPin } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Crown, Camera, Sparkles, BarChart3, MessageSquare, Building2, Bell, ShieldCheck, Link2, type LucideIcon } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/premium-models")({
  head: () => ({ meta: [
    { title: "Premium Membership & Introductory Plans — DREAMARTZ" },
    { name: "description", content: "Explore introductory monthly and quarterly Premium membership plans for models and agencies on DREAMARTZ." },
    { property: "og:title", content: "Premium Membership — DREAMARTZ" },
    { property: "og:description", content: "Discover Premium benefits and introductory membership prices for models and agencies." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: PremiumModelsPage,
});

const db = supabase as unknown as SupabaseClient;
type PremiumModel = { id: string; full_name: string; city: string | null; country: string; bio: string; avatar_path: string | null; avatar_thumb_path: string | null; premium_ends_at: string | null; is_founding_member?: boolean; avatar_url?: string | null };

function FeaturedPremiumModels() {
  const models = useQuery({
    queryKey: ["premium-page-models"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_premium_models_with_founder_flag");
      if (error) throw error;
      const rows = (data ?? []) as PremiumModel[];
      const paths = rows.flatMap((model) => model.avatar_thumb_path ? [model.avatar_thumb_path] : model.avatar_path ? [model.avatar_path] : []);
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls, error: signError } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths, 3600);
        if (signError) throw signError;
        for (const item of urls ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
      }
      return rows.map((model) => ({ ...model, avatar_url: model.avatar_thumb_path ? signed.get(model.avatar_thumb_path) ?? null : model.avatar_path ? signed.get(model.avatar_path) ?? null : null }));
    },
    staleTime: 60_000,
    retry: false,
  });

  return (
    <section className="container-luxe pb-16 md:pb-24">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><p className="eyebrow text-primary">Meet our featured talent</p><h2 className="mt-3 font-display text-3xl md:text-5xl">Premium <em className="text-gold-gradient">models.</em></h2><p className="mt-3 max-w-2xl text-sm text-muted-foreground">Discover real DREAMARTZ models who have been granted Premium visibility. Male and female talent are welcome on the same stage.</p></div>
        <Button asChild variant="couture"><Link to="/discover">Explore all models</Link></Button>
      </div>
      {models.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading featured models…</p>}
      {models.isError && <p role="alert" className="mt-8 border border-border p-5 text-sm text-muted-foreground">Featured models are temporarily unavailable. Please try again shortly.</p>}
      {models.data && models.data.length > 0 ? (
        <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {models.data.map((model) => (
            <Link key={model.id} to="/models/$modelId" params={{ modelId: model.id }} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden bg-card">
                {model.avatar_url ? <img src={model.avatar_url} alt={model.full_name} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : <div className="flex size-full items-center justify-center font-display text-5xl text-primary">{model.full_name.split(/\\s+/).map((part) => part[0]).join("").slice(0,2).toUpperCase()}</div>}
                <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-[#D8B65D]/70 bg-[#241C12]/95 px-3 py-2 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#F1D58A] shadow-lg"><Crown className="size-3.5" />Premium Member</span>
                {model.is_founding_member && <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-[#D8B65D]/50 bg-[#241C12]/95 px-3 py-2 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#F1D58A]"><Sparkles className="size-3" />Founding Member</span>}
              </div>
              <h3 className="mt-4 font-display text-2xl">{model.full_name}</h3>
              {model.city && <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3" />{model.city}, {model.country}</p>}
              <p className="mt-3 text-xs uppercase tracking-wider text-primary">View portfolio ↗</p>
            </Link>
          ))}
        </div>
      ) : models.data && models.data.length === 0 ? (
        <div className="mt-9 border border-border bg-card p-7"><p className="font-display text-2xl">The first featured model could be you.</p><p className="mt-2 max-w-xl text-sm text-muted-foreground">As the founding community grows, Premium profiles will appear here. Our first 20 eligible models can receive two months of complimentary Premium.</p><Button asChild variant="luxe" className="mt-5"><Link to="/join" search={{ type: "model" }}>Join as a model</Link></Button></div>
      ) : null}
    </section>
  );
}

const modelBenefits: [LucideIcon, string][] = [
  [Camera, "Up to 20 portfolio photos"],
  [Crown, "Premium badge and highlighted profile"],
  [Sparkles, "Featured placement on Home and Discover"],
  [Bell, "Priority casting notifications"],
  [MessageSquare, "Unlimited chat with other DREAMARTZ members"],
  [BarChart3, "Profile insights and analytics"],
  [Link2, "A shareable DREAMARTZ portfolio link to send to clients, casting teams and collaborators"],
];

const agencyBenefits: [LucideIcon, string][] = [
  [Building2, "Enhanced agency profile visibility"],
  [Sparkles, "Priority placement in relevant discovery areas"],
  [Bell, "Priority casting and talent updates"],
  [BarChart3, "Agency profile insights"],
  [ShieldCheck, "Premium agency badge"],
  [MessageSquare, "Unlimited chat with other DREAMARTZ members"],
];

function PriceCard({ audience, monthly, quarterly, benefits, joinType }: {
  audience: string; monthly: string; quarterly: string;
  benefits: typeof modelBenefits; joinType: "model" | "agency";
}) {
  return (
    <article className="flex h-full flex-col border border-border bg-card p-6 md:p-8">
      <p className="eyebrow text-primary">{audience}</p>
      <h2 className="mt-3 font-display text-3xl">Premium membership</h2>
      <div className="mt-7 grid grid-cols-2 gap-3">
        <div className="border border-border p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Monthly · 30 days</p>
          <p className="mt-2 font-display text-3xl">₹{monthly}</p>
        </div>
        <div className="border border-primary/50 bg-primary/5 p-4">
          <p className="text-xs uppercase tracking-wider text-primary">Quarterly · 90 days</p>
          <p className="mt-2 font-display text-3xl">₹{quarterly}</p>
          <p className="mt-1 text-xs text-muted-foreground">Introductory price</p>
        </div>
      </div>
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider">Membership benefits</h3>
      <ul className="mt-4 flex-1 space-y-3">
        {benefits.map(([Icon, label]) => (
          <li key={label as string} className="flex items-start gap-3 text-sm text-muted-foreground">
            <Icon className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.6} />
            <span>{label as string}</span>
          </li>
        ))}
      </ul>
      <Button asChild variant="luxe" size="xl" className="mt-8 w-full">
        <a
          href={`https://wa.me/918979145611?text=${encodeURIComponent("Hello DREAMARTZ, I would like to enquire about Premium Membership. Account type: " + audience + ". Please share the available plans and activation process.")}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Enquire on WhatsApp
        </a>
      </Button>
    </article>
  );
}

function PremiumModelsPage() {
  return <>
    <PageHero
      eyebrow="DREAMARTZ membership"
      title={<>Step into <em className="text-gold-gradient">Premium.</em></>}
      intro="More visibility, stronger connections and dedicated tools for the people building their careers in fashion and casting."
    />
    <FeaturedPremiumModels />\n    <section className="container-luxe py-14 md:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="eyebrow text-primary">Introductory launch pricing</p>
        <h2 className="mt-4 font-display text-3xl md:text-5xl">Choose the membership that fits your work.</h2>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Special introductory prices for individual models and Agency / Casting accounts. Choose monthly access or save with a quarterly plan.</p>
      </div>
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <PriceCard audience="Models" monthly="199" quarterly="499" benefits={modelBenefits} joinType="model" />
        <PriceCard audience="Agencies / Casting" monthly="499" quarterly="1,299" benefits={agencyBenefits} joinType="agency" />
      </div>
      <div className="mt-14 grid gap-8 border-y border-border py-10 md:grid-cols-3">
        <div><Camera className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">More room to showcase</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium model portfolios are planned to support up to 20 photos, subject to profile and photo review.</p></div>
        <div><Crown className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">Be easier to discover</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium members receive highlighted placement in relevant DREAMARTZ sections. Visibility does not guarantee work or selection.</p></div>
        <div><ShieldCheck className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">Reviewed membership</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium status is applied only after the membership request and payment, where applicable, are checked by the DREAMARTZ team.</p></div>
      </div>
      <div className="mt-12 border border-primary/40 bg-card p-6 md:p-8">
        <p className="eyebrow text-primary">Founding model offer</p>
        <h2 className="mt-3 font-display text-2xl md:text-3xl">The first 20 approved models receive two months of Premium free.</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">This founding offer remains separate from the paid plans and is subject to profile approval.</p>
      </div>
      <p className="mt-10 text-center text-sm leading-relaxed text-muted-foreground">To enquire about a membership, contact DREAMARTZ on WhatsApp. Payment details and the personal UPI QR will be shared privately after your enquiry. Premium access is activated only after payment is verified by the DREAMARTZ team. Please do not make payments before receiving confirmation and instructions.</p>
    </section>
  </>;
}

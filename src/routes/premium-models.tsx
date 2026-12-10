import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Camera, Sparkles, BarChart3, MessageSquare, Building2, Bell, ShieldCheck, Link2, MapPin, type LucideIcon } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

const db = supabase as unknown as SupabaseClient;
type PremiumModel = {
  id: string; full_name: string; city: string | null; country: string;
  bio: string | null; categories: string[] | null; skills: string[] | null;
  avatar_path: string | null; avatar_thumb_path: string | null;
  instagram_url: string | null; website_url: string | null;
  premium_ends_at: string; is_founding_member: boolean;
  avatar_url?: string | null;
};

const premiumModelsQuery = {
  queryKey: ["public-premium-models"],
  queryFn: async (): Promise<PremiumModel[]> => {
    const { data, error } = await db.rpc("get_premium_models_with_founder_flag");
    if (error) throw error;
    const rows = (data ?? []) as PremiumModel[];
    return Promise.all(rows.map(async (model) => {
      const path = model.avatar_thumb_path || model.avatar_path;
      if (!path) return { ...model, avatar_url: null };
      const { data: signed, error: imageError } = await supabase.storage.from("model-photos").createSignedUrl(path, 3600);
      return { ...model, avatar_url: imageError ? null : signed?.signedUrl ?? null };
    }));
  },
  staleTime: 60_000,
};

export const Route = createFileRoute("/premium-models")({
  head: () => ({ meta: [
    { title: "Premium Membership & Introductory Plans — DreamArtz" },
    { name: "description", content: "Explore Premium membership plans and meet approved Premium models on DreamArtz." },
    { property: "og:title", content: "Premium Membership — DreamArtz" },
    { property: "og:description", content: "Discover Premium benefits, introductory prices and featured Premium models." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: PremiumModelsPage,
});

const modelBenefits: [LucideIcon, string][] = [
  [Camera, "Up to 20 portfolio photos"],
  [Crown, "Premium badge and highlighted profile"],
  [Sparkles, "Featured placement on Home and Discover"],
  [Bell, "Priority casting notifications"],
  [MessageSquare, "Unlimited chat with other DreamArtz members"],
  [BarChart3, "Profile insights and analytics"],
  [Link2, "A shareable DreamArtz portfolio link to send to clients, casting teams and collaborators"],
];
const agencyBenefits: [LucideIcon, string][] = [
  [Building2, "Enhanced agency profile visibility"],
  [Sparkles, "Priority placement in relevant discovery areas"],
  [Bell, "Priority casting and talent updates"],
  [BarChart3, "Agency profile insights"],
  [ShieldCheck, "Premium agency badge"],
  [MessageSquare, "Unlimited chat with other DreamArtz members"],
];

function PriceCard({ audience, monthly, quarterly, benefits }: {
  audience: string; monthly: string; quarterly: string; benefits: typeof modelBenefits;
}) {
  return (
    <article className="flex h-full flex-col border border-border bg-card p-6 md:p-8">
      <p className="eyebrow text-primary">{audience}</p>
      <h2 className="mt-3 font-display text-3xl">Premium membership</h2>
      <div className="mt-7 grid grid-cols-2 gap-3">
        <div className="border border-border p-4"><p className="text-xs uppercase tracking-wider text-muted-foreground">Monthly · 30 days</p><p className="mt-2 font-display text-3xl">₹{monthly}</p></div>
        <div className="border border-primary/50 bg-primary/5 p-4"><p className="text-xs uppercase tracking-wider text-primary">Quarterly · 90 days</p><p className="mt-2 font-display text-3xl">₹{quarterly}</p><p className="mt-1 text-xs text-muted-foreground">Introductory price</p></div>
      </div>
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider">Membership benefits</h3>
      <ul className="mt-4 flex-1 space-y-3">{benefits.map(([Icon, label]) => <li key={label} className="flex items-start gap-3 text-sm text-muted-foreground"><Icon className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.6} /><span>{label}</span></li>)}</ul>
      <Button asChild variant="luxe" size="xl" className="mt-8 w-full"><a href={`https://wa.me/918979145611?text=${encodeURIComponent("Hello DreamArtz, I would like to enquire about Premium Membership. Account type: " + audience + ". Please share the available plans and activation process.")}`} target="_blank" rel="noopener noreferrer">Enquire on WhatsApp</a></Button>
    </article>
  );
}

function PremiumModelsPage() {
  const models = useQuery(premiumModelsQuery);
  return <>
    <PageHero eyebrow="DreamArtz membership" title={<>Step into <em className="text-gold-gradient">Premium.</em></>} intro="More visibility, stronger connections and dedicated tools for the people building their careers in fashion and casting." />
    <section className="container-luxe py-14 md:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="eyebrow text-primary">Introductory launch pricing</p>
        <h2 className="mt-4 font-display text-3xl md:text-5xl">Choose the membership that fits your work.</h2>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Special introductory prices for individual models and Agency / Casting accounts. Choose monthly access or save with a quarterly plan.</p>
      </div>
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <PriceCard audience="Models" monthly="199" quarterly="499" benefits={modelBenefits} />
        <PriceCard audience="Agencies / Casting" monthly="499" quarterly="1,299" benefits={agencyBenefits} />
      </div>

      <div className="mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow text-primary">Featured talent</p><h2 className="mt-3 font-display text-3xl md:text-4xl">Premium models</h2><p className="mt-3 max-w-2xl text-sm text-muted-foreground">Meet approved models with an active Premium membership. Profiles appear here only while their membership is active.</p></div></div>
        {models.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading Premium models…</p>}
        {models.isError && <p role="alert" className="mt-8 border border-border p-5 text-sm text-muted-foreground">Premium models could not be loaded right now. Please try again shortly.</p>}
        {models.data?.length === 0 && <p className="mt-8 border border-border p-6 text-sm text-muted-foreground">No approved Premium model profiles are available to display yet.</p>}
        {models.data && models.data.length > 0 && <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {models.data.map((model) => <article key={model.id} className="group overflow-hidden border border-border bg-card">
            <Link to="/models/$modelId" params={{ modelId: model.id }} className="block">
              <div className="relative aspect-[3/4] overflow-hidden bg-muted">{model.avatar_url ? <img src={model.avatar_url} alt={model.full_name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <div className="flex size-full items-center justify-center font-display text-5xl text-primary/60">{model.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0,2).toUpperCase()}</div>}
                <span className="absolute left-4 top-4 inline-flex items-center gap-2 border border-primary/50 bg-background/90 px-3 py-2 text-[0.65rem] uppercase tracking-widest text-primary"><Crown className="size-3.5" />Premium</span>
                {model.is_founding_member && <span className="absolute right-4 top-4 bg-background/90 px-3 py-2 text-[0.6rem] uppercase tracking-widest text-foreground">Founding member</span>}
              </div>
              <div className="p-5"><h3 className="font-display text-2xl">{model.full_name}</h3>{(model.city || model.country) && <p className="mt-2 flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><MapPin className="size-3.5" />{[model.city,model.country].filter(Boolean).join(", ")}</p>}<p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{model.bio || "Explore this model’s approved DreamArtz portfolio."}</p><span className="mt-5 inline-block text-xs uppercase tracking-widest text-primary">View portfolio →</span></div>
            </Link>
          </article>)}
        </div>}
      </div>

      <div className="mt-14 grid gap-8 border-y border-border py-10 md:grid-cols-3">
        <div><Camera className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">More room to showcase</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium model portfolios support up to 20 photos, subject to profile and photo review.</p></div>
        <div><Crown className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">Be easier to discover</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium members receive highlighted placement in relevant DreamArtz sections. Visibility does not guarantee work or selection.</p></div>
        <div><ShieldCheck className="size-6 text-primary" /><h3 className="mt-4 font-display text-2xl">Reviewed membership</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Premium status is applied only after the membership request and payment, where applicable, are checked by the DreamArtz team.</p></div>
      </div>
      <div className="mt-12 border border-primary/40 bg-card p-6 md:p-8"><p className="eyebrow text-primary">Founding model offer</p><h2 className="mt-3 font-display text-2xl md:text-3xl">The first 20 approved models receive two months of Premium free.</h2><p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">This founding offer remains separate from the paid plans and is subject to profile approval.</p></div>
      <p className="mt-10 text-center text-sm leading-relaxed text-muted-foreground">To enquire about a membership, contact DreamArtz on WhatsApp. Payment details and the personal UPI QR will be shared privately after your enquiry. Premium access is activated only after payment is verified by the DreamArtz team. Please do not make payments before receiving confirmation and instructions.</p>
    </section>
  </>;
}

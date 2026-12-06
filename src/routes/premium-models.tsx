import { createFileRoute } from "@tanstack/react-router";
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
    <section className="container-luxe py-14 md:py-20">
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

import { createFileRoute, Link } from "@tanstack/react-router";
import { Crown, ShieldCheck, MessageSquare } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/premium-models")({
  head: () => ({ meta: [
    { title: "Premium Models — DREAMARTZ" },
    { name: "description", content: "A dedicated space for approved public model portfolios with verified, active Premium membership on DREAMARTZ." },
    { property: "og:title", content: "Premium Models — DREAMARTZ" },
    { property: "og:description", content: "Approved public Premium model profiles will appear here once membership verification is available." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: PremiumModelsPage,
});

function PremiumModelsPage() {
  // Fail closed: no approval or verified membership source exists in the connected backend.
  // Never substitute is_public, account metadata, or hardcoded people for Premium eligibility.
  return <>
    <PageHero eyebrow="The Premium edit" title={<>Premium <em className="text-gold-gradient">Models.</em></>} intro="A dedicated space for approved public portfolios with verified, active Premium membership." />
    <section className="container-luxe py-16 md:py-24">
      <div className="border-y border-border py-14 text-center md:py-20">
        <Crown className="mx-auto size-10 text-primary" strokeWidth={1} />
        <h2 className="mt-6 text-3xl md:text-5xl">The next chapter of talent.</h2>
        <p className="mx-auto mt-6 max-w-xl leading-relaxed text-muted-foreground">Premium model profiles will appear here once public-profile approval and active membership can be verified. No Premium profiles are listed yet.</p>
        <Button asChild variant="luxe" size="xl" className="mt-8"><Link to="/join" search={{ type: "model" }}>Join as a model</Link></Button>
      </div>
      <div className="mt-14 grid gap-10 md:grid-cols-3">
        <div><Crown className="size-6 text-primary" strokeWidth={1} /><h3 className="mt-5 text-2xl">Dedicated discovery</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Planned Premium visibility in this dedicated talent collection.</p></div>
        <div><ShieldCheck className="size-6 text-primary" strokeWidth={1} /><h3 className="mt-5 text-2xl">Trusted eligibility</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Profiles must be public, approved and backed by verified active membership before inclusion.</p></div>
        <div><MessageSquare className="size-6 text-primary" strokeWidth={1} /><h3 className="mt-5 text-2xl">Member connections</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Messaging benefits will be confirmed when secure messaging and membership verification are ready.</p></div>
      </div>
      <p className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">Premium upgrades are not available yet. Joining creates a regular account; it does not activate Premium membership or confirm a payment.</p>
    </section>
  </>;
}
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, Globe2, Camera, Palette, Sparkles, Users, Building2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/PageHero";
import hero from "@/assets/hero-model.jpg";
import brandCampaign from "@/assets/brand-campaign.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";
import runway from "@/assets/runway.jpg";

const PORTFOLIO_URL = "https://dreamartz.vercel.app/portfolio";

export const Route = createFileRoute("/portfolio")({
  head: () => ({
    meta: [
      { title: "DreamArtz | Fashion, Talent & Creative Opportunities" },
      { name: "description", content: "Discover DreamArtz: a fashion and talent platform connecting models, brands, agencies, photographers, makeup artists and stylists. Starting in India, built for the world." },
      { property: "og:site_name", content: "DreamArtz" },
      { property: "og:title", content: "DreamArtz — Discover. Connect. Create. Get Discovered." },
      { property: "og:description", content: "One platform for fashion talent, creative professionals, brands and casting opportunities. Starting in India, built for the world." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: PORTFOLIO_URL },
      { property: "og:image", content: hero },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: hero },
      { name: "twitter:title", content: "DreamArtz — Discover. Connect. Create. Get Discovered." },
      { name: "twitter:description", content: "A global-facing fashion and talent platform, starting in India." },
    ],
  }),
  component: PortfolioPage,
});

const COMMUNITIES = [
  { title: "Models", text: "Build a professional portfolio and make your work easier to discover.", image: hero, icon: Camera, href: "/join" },
  { title: "Brands", text: "Find creative people and bring your next campaign or idea to life.", image: brandCampaign, icon: Sparkles, href: "/join" },
  { title: "Agencies & casting teams", text: "Explore talent and connect with people for upcoming projects.", image: runway, icon: Building2, href: "/join" },
  { title: "Photographers", text: "Showcase your visual work and connect with the fashion community.", image: photographer, icon: Camera, href: "/join" },
  { title: "Makeup artists", text: "Present your artistry and meet the people behind creative productions.", image: backstage, icon: Palette, href: "/join" },
  { title: "Stylists", text: "Share your point of view, portfolio and creative direction.", image: stylist, icon: Sparkles, href: "/join" },
];

function PortfolioPage() {
  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(PORTFOLIO_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy the DreamArtz portfolio link:", PORTFOLIO_URL);
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Discover. Connect. Create. Get Discovered."
        title={<>Meet <em className="text-gold-gradient">DreamArtz.</em></>}
        intro="A fashion and talent platform bringing models, brands, agencies, photographers, makeup artists and stylists together — starting in India, built for the world."
      />
      <section className="container-luxe py-12 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="eyebrow text-primary">One creative community</p>
            <h2 className="mt-5 max-w-2xl font-display text-4xl leading-tight md:text-6xl">A place for talent, ideas and <em className="text-gold-gradient">opportunity.</em></h2>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground">DreamArtz is designed to help the fashion and creative industry discover people, present professional portfolios and find meaningful opportunities. Whether you are building your career, creating a campaign or looking for fresh talent, this is where connections can begin.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="luxe" size="xl"><Link to="/join">Become a member <ArrowUpRight className="size-4" /></Link></Button>
              <Button asChild variant="couture" size="xl"><Link to="/about">Explore DreamArtz</Link></Button>
            </div>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden bg-card">
            <img src={hero} alt="Fashion editorial portrait representing DreamArtz" className="size-full object-cover object-[70%_center]" />
            <div className="absolute inset-0 bg-gradient-to-t from-background/75 via-transparent to-transparent" />
            <p className="absolute bottom-6 left-6 font-display text-2xl text-white md:text-3xl">The next creative connection starts here.</p>
          </div>
        </div>
      </section>

      <section className="section-ivory py-16 md:py-24">
        <div className="container-luxe">
          <div className="mx-auto max-w-3xl text-center">
            <p className="eyebrow text-primary">Who we bring together</p>
            <h2 className="mt-4 font-display text-4xl md:text-6xl">Every creative has a <em>place.</em></h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Six communities. One shared space to discover, connect and create.</p>
          </div>
          <div className="mt-12 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
            {COMMUNITIES.map(({ title, text, image, icon: Icon }) => (
              <article key={title} className="group bg-background">
                <div className="aspect-[5/4] overflow-hidden"><img src={image} alt={title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" /></div>
                <div className="p-6 md:p-8">
                  <Icon className="size-5 text-primary" strokeWidth={1.5} />
                  <h3 className="mt-4 font-display text-2xl">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container-luxe py-16 md:py-24">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="border border-border p-7"><Users className="size-6 text-primary" /><h3 className="mt-5 font-display text-2xl">Discover people</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Explore public talent profiles and see the creative people building their presence on DreamArtz.</p><Link to="/discover" className="mt-5 inline-flex items-center gap-2 text-sm text-primary">Discover talent <ArrowUpRight className="size-4" /></Link></div>
          <div className="border border-border p-7"><Megaphone className="size-6 text-primary" /><h3 className="mt-5 font-display text-2xl">Explore opportunities</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Visit the casting board for opportunities published through the DreamArtz platform.</p><Link to="/castings" className="mt-5 inline-flex items-center gap-2 text-sm text-primary">View castings <ArrowUpRight className="size-4" /></Link></div>
          <div className="border border-border p-7"><Globe2 className="size-6 text-primary" /><h3 className="mt-5 font-display text-2xl">Built to connect</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">A community beginning in India, with an international outlook and room for creative connections everywhere.</p><Link to="/about" className="mt-5 inline-flex items-center gap-2 text-sm text-primary">Our story <ArrowUpRight className="size-4" /></Link></div>
        </div>
      </section>

      <section className="bg-foreground py-16 text-background md:py-24">
        <div className="container-luxe text-center">
          <p className="eyebrow text-primary">Your next chapter</p>
          <h2 className="mx-auto mt-5 max-w-4xl font-display text-4xl md:text-6xl">Bring your talent into the <em className="text-gold-gradient">spotlight.</em></h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-background/70">Create your DreamArtz presence, share your work and become part of a growing creative community.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild variant="luxe" size="xl"><Link to="/join">Join DreamArtz</Link></Button>
            <Button asChild variant="couture" size="xl"><Link to="/premium-models">Explore membership</Link></Button>
          </div>
          <div className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-3 border-t border-background/20 pt-8 sm:flex-row sm:justify-center">
            <Button type="button" variant="couture" size="lg" onClick={() => void copyLink()}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Link copied" : "Copy portfolio link"}</Button>
            <Button asChild variant="couture" size="lg"><a href={`https://wa.me/?text=${encodeURIComponent("Discover DreamArtz — a fashion and talent platform: " + PORTFOLIO_URL)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp <ArrowUpRight className="size-4" /></a></Button>
          </div>
          <p className="mt-4 text-xs text-background/50">Share this page on WhatsApp, Instagram, email or with your professional network.</p>
        </div>
      </section>
    </>
  );
}

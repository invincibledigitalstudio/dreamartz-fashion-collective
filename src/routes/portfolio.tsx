import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Camera, Crown, HeartHandshake, Palette, Search, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/PageHero";
import hero from "@/assets/hero-model.jpg";
import maleModel from "@/assets/male-model-home.webp";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";
import runway from "@/assets/runway.jpg";

export const Route = createFileRoute("/portfolio")({
  head: () => ({
    meta: [
      { title: "DREAMARTZ | Fashion, Talent & Creative Collaboration" },
      { name: "description", content: "Meet DREAMARTZ: an international fashion and talent platform connecting models, brands, agencies, photographers, makeup artists and stylists. Starting in India, built for the world." },
      { property: "og:title", content: "DREAMARTZ | Discover. Connect. Create. Get Discovered." },
      { property: "og:description", content: "One platform for fashion talent, creative professionals, brands and opportunities. Starting in India, built for the world." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlatformPortfolio,
});

const COMMUNITIES = [
  { title: "Models", body: "Build a portfolio, get discovered and explore opportunities.", image: hero, icon: Users },
  { title: "Brands & Agencies", body: "Find creative talent and connect with the right people for your next project.", image: runway, icon: Crown },
  { title: "Photographers", body: "Showcase your visual work and connect with talent and collaborators.", image: photographer, icon: Camera },
  { title: "Makeup Artists", body: "Put your artistry in the spotlight and meet teams creating memorable looks.", image: backstage, icon: Sparkles },
  { title: "Stylists", body: "Present your creative eye, portfolio and point of view.", image: stylist, icon: Palette },
  { title: "Creative Collaborators", body: "Meet people across fashion, beauty, campaigns and visual storytelling.", image: maleModel, icon: HeartHandshake },
];

function PlatformPortfolio() {
  return (
    <>
      <PageHero
        eyebrow="DREAMARTZ · The fashion & talent collective"
        title={<>Discover. Connect.<br /><em className="text-gold-gradient">Create. Get discovered.</em></>}
        intro="A creative platform bringing models, brands, agencies and the people behind every great image together. Starting in India, built for the world."
      />
      <section className="container-luxe pb-16 md:pb-24">
        <div className="relative min-h-[420px] overflow-hidden bg-[#171513] md:min-h-[560px]">
          <img src={runway} alt="Fashion runway and creative industry" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/10" />
          <div className="relative flex min-h-[420px] max-w-2xl flex-col justify-end p-7 text-white md:min-h-[560px] md:p-14">
            <p className="eyebrow text-[#E6C77A]">One platform. Many possibilities.</p>
            <h2 className="mt-5 font-display text-4xl leading-tight md:text-6xl">A world of talent, all in one place.</h2>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/80 md:text-base">From first portfolios to the next campaign, DREAMARTZ helps creative people become visible and makes it easier for the industry to discover and connect with talent.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="luxe" size="xl"><Link to="/discover">Discover talent <ArrowUpRight className="ml-2 size-4" /></Link></Button>
              <Button asChild variant="couture" size="xl" className="border-white/60 text-white hover:bg-white hover:text-black"><Link to="/join">Become a member</Link></Button>
            </div>
          </div>
        </div>
      </section>

      <section className="container-luxe py-12 md:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow text-primary">Who we bring together</p>
          <h2 className="mt-4 font-display text-4xl md:text-6xl">A collective built around <em className="text-gold-gradient">creativity.</em></h2>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground md:text-base">DREAMARTZ welcomes different skills, perspectives and experiences. Every role has a place in the creative process.</p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {COMMUNITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="group overflow-hidden border border-border bg-card">
                <div className="aspect-[5/4] overflow-hidden bg-muted">
                  <img src={item.image} alt={item.title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-3 text-primary"><Icon className="size-5" /><p className="eyebrow">{item.title}</p></div>
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-card/50">
        <div className="container-luxe grid gap-10 py-16 md:grid-cols-3 md:py-24">
          {[
            { icon: Search, title: "Discover", body: "Explore public talent profiles and see the creative community taking shape." },
            { icon: HeartHandshake, title: "Connect", body: "Bring models, brands, agencies and creative professionals closer together." },
            { icon: Sparkles, title: "Create", body: "Build your presence, share your work and find new ways to collaborate." },
          ].map((item) => {
            const Icon = item.icon;
            return <div key={item.title}><Icon className="size-7 text-primary" /><h3 className="mt-5 font-display text-3xl">{item.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.body}</p></div>;
          })}
        </div>
      </section>

      <section className="container-luxe py-16 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow text-primary">Explore the platform</p>
            <h2 className="mt-4 font-display text-4xl md:text-6xl">More than a profile. <em className="text-gold-gradient">A starting point.</em></h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground md:text-base">Browse talent, explore casting opportunities, discover fashion and creative stories, and learn how membership can help you build your presence.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="luxe" size="lg"><Link to="/castings">Explore castings</Link></Button>
              <Button asChild variant="couture" size="lg"><Link to="/explore">Visit DREAMARTZ Editorial</Link></Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <img src={hero} alt="Fashion model editorial" className="aspect-[3/4] w-full object-cover" />
            <img src={backstage} alt="Makeup artistry backstage" className="mt-10 aspect-[3/4] w-full object-cover" />
          </div>
        </div>
      </section>

      <section className="container-luxe pb-20 md:pb-28">
        <div className="relative overflow-hidden border border-primary/30 bg-[#171513] px-7 py-14 text-center text-white md:px-16 md:py-20">
          <p className="eyebrow text-[#E6C77A]">Your next chapter starts here</p>
          <h2 className="mx-auto mt-5 max-w-3xl font-display text-4xl md:text-6xl">Be part of the DREAMARTZ community.</h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-white/70">Whether you are talent, a creative professional, a brand or an agency, there is a place for you here.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild variant="luxe" size="xl"><Link to="/join">Join DREAMARTZ <ArrowUpRight className="ml-2 size-4" /></Link></Button>
            <Button asChild variant="couture" size="xl" className="border-white/60 text-white hover:bg-white hover:text-black"><Link to="/about">About DREAMARTZ</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}

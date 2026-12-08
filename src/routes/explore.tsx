import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Camera, Clapperboard, Compass, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/PageHero";
import hero from "@/assets/hero-model.jpg";
import maleModel from "@/assets/male-model-home.webp";
import runway from "@/assets/runway.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

export const Route = createFileRoute("/explore")({
  head: () => ({
    meta: [
      { title: "Explore Fashion, Modelling & Creativity — DREAMARTZ" },
      { name: "description", content: "Explore fashion, modelling, runway, beauty, photography and creative careers on DREAMARTZ." },
      { property: "og:title", content: "Explore DREAMARTZ" },
      { property: "og:description", content: "A world of fashion, modelling and creative inspiration." },
    ],
  }),
  component: ExplorePage,
});

const EDITS = [
  { title: "Runway & Fashion", kicker: "The fashion edit", body: "Explore runway culture, fashion weeks, collections and the ideas shaping what comes next.", image: runway, icon: Clapperboard },
  { title: "Beauty & Grooming", kicker: "The finishing touch", body: "Discover makeup artistry, grooming, hair, skincare and the details behind a finished look.", image: backstage, icon: Sparkles },
  { title: "Photography", kicker: "Behind the lens", body: "Explore portraiture, lighting, creative direction and the art of building a standout portfolio.", image: photographer, icon: Camera },
  { title: "Styling & Creative", kicker: "Make the look", body: "Discover wardrobe ideas, styling inspiration and collaborations across the creative team.", image: stylist, icon: Compass },
];

function ExplorePage() {
  return (
    <>
      <PageHero eyebrow="The DREAMARTZ edit" title={<>Explore the world<br /><em className="text-gold-gradient">behind the look.</em></>} intro="A place to discover fashion, modelling, creative skills and the people who bring every idea to life. Browse first. Join when you are ready." />
      <section className="container-luxe py-14 md:py-20">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative min-h-[420px] overflow-hidden">
            <img src={runway} alt="Fashion runway show" className="absolute inset-0 size-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/10" />
            <div className="absolute inset-x-0 bottom-0 p-7 md:p-10">
              <p className="eyebrow text-primary">Discover. Learn. Get inspired.</p>
              <h2 className="mt-4 max-w-xl font-display text-4xl leading-tight text-white md:text-6xl">Fashion is more than what you wear.</h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/75">Explore the craft, confidence and collaboration behind the fashion industry.</p>
              <Button asChild variant="luxe" size="lg" className="mt-7"><Link to="/discover">Discover the community <ArrowUpRight className="ml-2 size-4" /></Link></Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {EDITS.map((edit) => (
              <Link key={edit.title} to="/about" className="group relative min-h-48 overflow-hidden bg-card sm:min-h-56">
                <img src={edit.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
                  <edit.icon className="mb-3 size-5 text-primary" />
                  <h3 className="font-display text-xl text-white md:text-2xl">{edit.title}</h3>
                  <p className="mt-1 text-[0.68rem] text-white/70">{edit.kicker}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section-ivory py-16 md:py-24">
        <div className="container-luxe">
          <div className="mx-auto max-w-3xl text-center">
            <p className="eyebrow text-primary">Every model belongs</p>
            <h2 className="mt-4 font-display text-4xl md:text-6xl">Two perspectives.<br /><em>One equal stage.</em></h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Explore men's and women's fashion and modelling with equal care, visibility and creative opportunity.</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <article className="group relative min-h-[440px] overflow-hidden bg-ink">
              <img src={maleModel} alt="Male fashion model in a tailored look" loading="lazy" className="absolute inset-0 size-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
              <div className="absolute bottom-0 p-7 text-white md:p-9">
                <p className="eyebrow text-primary">Menswear & modelling</p>
                <h3 className="mt-3 font-display text-4xl md:text-5xl">Make your presence known.</h3>
                <p className="mt-3 max-w-sm text-sm text-white/75">Runway, commercial, editorial and portfolio inspiration for male models.</p>
                <Button asChild variant="luxe" size="lg" className="mt-6"><Link to="/join" search={{ type: "model" }}>Explore as a male model</Link></Button>
              </div>
            </article>
            <article className="group relative min-h-[440px] overflow-hidden bg-ink">
              <img src={hero} alt="Female fashion model in a couture editorial look" loading="lazy" className="absolute inset-0 size-full object-cover object-[70%_center] transition-transform duration-700 group-hover:scale-[1.03]" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
              <div className="absolute bottom-0 p-7 text-white md:p-9">
                <p className="eyebrow text-primary">Womenswear & modelling</p>
                <h3 className="mt-3 font-display text-4xl md:text-5xl">Own your next chapter.</h3>
                <p className="mt-3 max-w-sm text-sm text-white/75">Runway, beauty, commercial, editorial and portfolio inspiration for female models.</p>
                <Button asChild variant="luxe" size="lg" className="mt-6"><Link to="/join" search={{ type: "model" }}>Explore as a female model</Link></Button>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="container-luxe py-16 md:py-24">
        <div className="grid gap-8 border border-border bg-card p-7 md:grid-cols-[1fr_auto] md:items-center md:p-10">
          <div>
            <p className="eyebrow text-primary">For the whole creative team</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl">The best work happens together.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">Models, brands, agencies, photographers, makeup artists and stylists all have a place to connect and create on DREAMARTZ.</p>
          </div>
          <Button asChild variant="luxe" size="xl"><Link to="/join">Find your place <Users className="ml-2 size-4" /></Link></Button>
        </div>
      </section>

      <section className="container-luxe pb-20 md:pb-28">
        <div className="flex flex-col items-center justify-between gap-5 border-t border-border pt-10 text-center sm:flex-row sm:text-left">
          <div><p className="eyebrow text-primary">Your next discovery starts here</p><h2 className="mt-3 font-display text-3xl md:text-4xl">Step into DREAMARTZ.</h2></div>
          <Button asChild variant="couture" size="xl"><Link to="/castings">Explore opportunities <ArrowUpRight className="ml-2 size-4" /></Link></Button>
        </div>
        <div className="mt-8 flex items-start gap-3 border border-border/70 p-4 text-xs leading-relaxed text-muted-foreground">
          <Clapperboard className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>Video features will showcase creator-submitted, licensed or officially embedded content. We will not display invented videos, profiles or casting activity.</p>
        </div>
      </section>
    </>
  );
}

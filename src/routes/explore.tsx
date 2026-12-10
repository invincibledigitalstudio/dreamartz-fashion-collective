import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Camera, Sparkles, Palette } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import runway from "@/assets/runway.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";

export const Route = createFileRoute("/explore")({
  head: () => ({ meta: [
    { title: "DREAMARTZ Editorial — Fashion, Beauty & Creative Stories" },
    { name: "description", content: "Explore fashion, beauty, styling and behind-the-lens inspiration from the DREAMARTZ creative community." },
    { property: "og:site_name", content: "DREAMARTZ" },
    { property: "og:title", content: "DREAMARTZ Editorial" },
    { property: "og:description", content: "Fashion, beauty, styling and creative stories." },
  ] }),
  component: EditorialPage,
});

const stories = [
  { eyebrow: "The fashion edit", title: "Runway, reimagined", description: "Ideas, silhouettes and creative directions shaping the fashion conversation.", image: runway, icon: Sparkles },
  { eyebrow: "Beauty & grooming", title: "The details behind the look", description: "A closer look at the artistry, craft and people behind every finished look.", image: backstage, icon: Palette },
  { eyebrow: "Behind the lens", title: "More than a photograph", description: "Celebrate the photographers and visual storytellers who bring concepts to life.", image: photographer, icon: Camera },
];

function EditorialPage() {
  return <>
    <PageHero eyebrow="DREAMARTZ Editorial" title={<>Stories behind the <em className="text-gold-gradient">spotlight.</em></>} intro="A creative space for fashion, beauty, styling and the people who make every idea visible." />
    <section className="container-luxe py-14 md:py-24">
      <div className="grid gap-8 md:grid-cols-3">
        {stories.map((story) => <article key={story.title} className="group border border-border bg-card">
          <div className="aspect-[4/5] overflow-hidden"><img src={story.image} alt={story.title} className="size-full object-cover transition-transform duration-700 group-hover:scale-105" /></div>
          <div className="p-6">
            <p className="eyebrow text-primary">{story.eyebrow}</p>
            <h2 className="mt-3 font-display text-3xl">{story.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{story.description}</p>
            <p className="mt-5 inline-flex items-center gap-2 text-xs uppercase tracking-wider text-primary">Explore the community <story.icon className="size-4" /></p>
          </div>
        </article>)}
      </div>
      <div className="mt-14 border-t border-border pt-10 text-center">
        <h2 className="font-display text-3xl md:text-4xl">Be part of the story.</h2>
        <p className="mt-3 text-sm text-muted-foreground">Meet the creative community and share your work with DREAMARTZ.</p>
        <Link to="/join" className="mt-6 inline-flex items-center gap-2 text-sm text-primary">Join DREAMARTZ <ArrowUpRight className="size-4" /></Link>
      </div>
    </section>
  </>;
}

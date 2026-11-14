import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Calendar, MapPin } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { SAMPLE_CASTINGS } from "@/lib/sample-data";
import runway from "@/assets/runway.jpg";

export const Route = createFileRoute("/castings")({
  head: () => ({
    meta: [
      { title: "Casting Calls & Jobs — DREAMARTZ" },
      { name: "description", content: "Browse fashion casting calls and creative jobs from brands and agencies across India." },
      { property: "og:title", content: "Casting Calls & Jobs — DREAMARTZ" },
      { property: "og:description", content: "Fashion casting calls and creative jobs from brands and agencies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CastingsPage,
});

function CastingsPage() {
  return (
    <>
      <PageHero
        eyebrow="Casting calls"
        title={
          <>
            Open <em className="text-gold-gradient">castings.</em>
          </>
        }
        intro="Campaigns, runways, editorials and films — posted by brands and agencies. Applications open soon."
        image={runway}
      />
      <section className="container-luxe py-16 md:py-24">
        <div className="grid gap-6 md:grid-cols-2">
          {SAMPLE_CASTINGS.map((c) => (
            <article key={c.title} className="group flex flex-col border border-border bg-card p-8 transition-colors duration-500 hover:border-primary/60 md:p-10">
              <div className="flex items-start justify-between gap-4">
                <span className="eyebrow text-primary">{c.brand}</span>
                <ArrowUpRight className="size-5 text-foreground/50 group-hover:text-primary" strokeWidth={1} />
              </div>
              <h2 className="mt-6 text-3xl md:text-4xl">{c.title}</h2>
              <p className="mt-3 text-sm text-muted-foreground">{c.role}</p>
              <div className="mt-8 flex flex-wrap gap-6 text-xs text-foreground/70">
                <span className="flex items-center gap-2"><MapPin className="size-3.5 text-primary" strokeWidth={1.25} />{c.city}</span>
                <span className="flex items-center gap-2"><Calendar className="size-3.5 text-primary" strokeWidth={1.25} />{c.date}</span>
              </div>
              <Button asChild variant="couture" size="lg" className="mt-10 self-start">
                <Link to="/join">Join to apply</Link>
              </Button>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

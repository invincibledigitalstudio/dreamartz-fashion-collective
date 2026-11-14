import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import backstage from "@/assets/backstage-makeup.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About DREAMARTZ — The Home of Fashion Talent" },
      { name: "description", content: "DREAMARTZ is a premium fashion and talent discovery platform, starting in India and built for the world." },
      { property: "og:title", content: "About DREAMARTZ — The Home of Fashion Talent" },
      { property: "og:description", content: "A premium fashion and talent discovery platform, starting in India." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const VALUES = [
  { title: "Opportunity", body: "Talent from every city deserves to be discovered — not just those with connections." },
  { title: "Professionalism", body: "A polished stage where brands, agencies and creatives work with confidence." },
  { title: "Safety", body: "Verification, reporting and moderation protect every member of the community." },
];

function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title={
          <>
            The home of <em className="text-gold-gradient">fashion talent.</em>
          </>
        }
        intro="DREAMARTZ connects models, brands, agencies, photographers, makeup artists and stylists — starting in India, built for the international fashion world."
      />
      <section className="container-luxe grid gap-12 py-20 md:grid-cols-2 md:py-32">
        <div className="grid grid-cols-2 gap-4">
          <img src={backstage} alt="Makeup artist backstage" loading="lazy" className="aspect-[3/4] w-full object-cover" />
          <img src={stylist} alt="Stylist in an atelier" loading="lazy" className="mt-12 aspect-[3/4] w-full object-cover" />
        </div>
        <div className="flex flex-col justify-center">
          <p className="eyebrow text-primary">Our values</p>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {VALUES.map((v, i) => (
              <li key={v.title} className="flex gap-6 py-8">
                <span className="font-display text-primary">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h2 className="text-3xl">{v.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button asChild variant="luxe" size="xl" className="mt-10 self-start">
            <Link to="/join">Join DREAMARTZ</Link>
          </Button>
        </div>
      </section>
    </>
  );
}

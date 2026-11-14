import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Search } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { SAMPLE_TALENT } from "@/lib/sample-data";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover Talent — DREAMARTZ" },
      { name: "description", content: "Search models, photographers, makeup artists and stylists by role, city and look." },
      { property: "og:title", content: "Discover Talent — DREAMARTZ" },
      { property: "og:description", content: "Search fashion talent by role, city and look on DREAMARTZ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

const FILTERS = ["All", "Models", "Photographers", "Makeup Artists", "Stylists", "Agencies"];

function DiscoverPage() {
  return (
    <>
      <PageHero
        eyebrow="Discover"
        title={
          <>
            Find the <em className="text-gold-gradient">face</em> of your story.
          </>
        }
        intro="Search verified models and creative professionals across India. Full search and filters are coming soon."
      />
      <section className="container-luxe py-16 md:py-24">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <label className="flex w-full max-w-md items-center gap-3 border-b border-input pb-3 focus-within:border-primary">
            <Search className="size-4 text-muted-foreground" strokeWidth={1.25} />
            <input
              type="search"
              placeholder="Search by name, city or style"
              className="w-full bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f, i) => (
              <button
                key={f}
                className={`eyebrow border px-4 py-2 text-[0.6rem] transition-colors ${
                  i === 0 ? "border-primary text-primary" : "border-border text-foreground/70 hover:border-foreground/40"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-8">
          {SAMPLE_TALENT.map((t) => (
            <article key={t.name} className="group">
              <div className="relative aspect-[3/4] overflow-hidden bg-card">
                <img
                  src={t.image}
                  alt={`${t.name}, ${t.role}`}
                  loading="lazy"
                  width={768}
                  height={1024}
                  className="size-full object-cover transition-transform duration-1000 group-hover:scale-105"
                />
                {t.verified && (
                  <span className="absolute left-3 top-3 flex items-center gap-1.5 bg-background/80 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.2em] text-primary backdrop-blur">
                    <BadgeCheck className="size-3" /> Verified
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-xl md:text-2xl">{t.name}</h2>
              <p className="eyebrow mt-1 text-[0.6rem] text-muted-foreground">
                {t.role} · {t.city}
              </p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

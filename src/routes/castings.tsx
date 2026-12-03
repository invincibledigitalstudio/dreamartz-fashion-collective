import { createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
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
        <div className="mx-auto max-w-3xl border border-border bg-card px-6 py-16 text-center md:px-12 md:py-24">
          <p className="font-display text-3xl leading-tight md:text-4xl">No casting calls are available yet.</p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            We will list genuine opportunities here when registered brands and agencies publish them on DREAMARTZ.
          </p>
        </div>
      </section>
    </>
  );
}

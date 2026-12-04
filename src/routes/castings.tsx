import { createFileRoute, Link } from "@tanstack/react-router";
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
        <div className="mx-auto max-w-3xl border border-border bg-card px-8 py-14 text-center md:px-14 md:py-20">
          <p className="eyebrow text-primary">Casting board</p>
          <h2 className="mt-5 font-display text-4xl md:text-5xl">No live casting calls just yet.</h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            We only publish genuine opportunities submitted by registered brands and agencies. Join DREAMARTZ and check back as new castings are approved.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/join" className="inline-flex items-center justify-center border border-primary bg-primary px-6 py-3 text-xs uppercase tracking-[0.16em] text-primary-foreground transition-opacity hover:opacity-90">Join as talent</Link>
            <Link to="/join" className="inline-flex items-center justify-center border border-border px-6 py-3 text-xs uppercase tracking-[0.16em] transition-colors hover:border-primary">Join as a brand</Link>
          </div>
        </div>
      </section>
    </>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import hero from "@/assets/hero-model.jpg";

const canonical = "https://dreamartz.vercel.app/model-portfolio-india";

export const Route = createFileRoute("/model-portfolio-india")({
  head: () => ({
    meta: [
      { title: "Create a Model Portfolio in India | DreamArtz" },
      { name: "description", content: "Build your online model portfolio in India with DreamArtz. Present your photographs, experience and style in one professional profile." },
      { property: "og:title", content: "Create a Model Portfolio in India | DreamArtz" },
      { property: "og:description", content: "A professional online space for aspiring and experienced models to present their work." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "index, follow" },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }),
  component: ModelPortfolioIndiaPage,
});

function ModelPortfolioIndiaPage() {
  return (
    <>
      <PageHero eyebrow="For aspiring and professional models" title={<>Your model portfolio. <em className="text-gold-gradient">Your next chapter.</em></>} intro="Create a professional presence for your modelling journey. DreamArtz gives models a place to present portfolio photographs and introduce their style to the fashion and creative community." image={hero} />
      <section className="container-luxe grid gap-12 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
        <div>
          <p className="eyebrow text-primary">Model portfolio India</p>
          <h2 className="mt-4 font-display text-4xl md:text-5xl">Make your work easier to discover.</h2>
          <p className="mt-6 text-sm leading-7 text-muted-foreground">Whether you are taking your first steps into modelling or already have professional experience, a well-organised portfolio helps others understand your look, range and interests. DreamArtz is being built to connect models with agencies, casting professionals and creative people.</p>
          <h3 className="mt-10 font-display text-2xl">What to include in your profile</h3>
          <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
            <li>Clear headshots and natural-light photographs.</li>
            <li>Full-length images and a range of appropriate looks.</li>
            <li>A short, honest introduction and relevant experience.</li>
            <li>Accurate location and professional details.</li>
            <li>Only photographs you have permission to share.</li>
          </ul>
          <h3 className="mt-10 font-display text-2xl">A platform for different kinds of talent</h3>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">DreamArtz welcomes eligible male and female models and creative professionals. Model profiles are subject to the platform's review and approval process. Agencies and casting accounts can explore approved talent profiles in accordance with platform access rules.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="luxe" size="xl"><Link to="/join" search={{ type: "model" }}>Register as a model</Link></Button>
            <Button asChild variant="couture" size="xl"><Link to="/portfolio">Explore DreamArtz</Link></Button>
          </div>
        </div>
        <aside className="h-fit border border-border bg-card p-7 md:p-9">
          <p className="eyebrow text-primary">Before you register</p>
          <h3 className="mt-4 font-display text-3xl">A few useful reminders</h3>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-muted-foreground">
            <li>Use recent photographs that represent you accurately.</li>
            <li>Never share private documents or personal contact details in public portfolio text.</li>
            <li>Be cautious of anyone promising guaranteed work in exchange for money.</li>
            <li>Review casting details and verify the identity of people contacting you.</li>
            <li>Profiles for anyone under 18 must be managed by a parent or legal guardian through the Child Artists process.</li>
          </ul>
          <Link to="/child-artists" className="mt-6 inline-block text-sm text-primary underline">Information for parents and guardians</Link>
        </aside>
      </section>
      <section className="section-ivory py-16 md:py-20"><div className="container-luxe mx-auto max-w-3xl text-center"><p className="eyebrow text-primary">Prepare with confidence</p><h2 className="mt-4 font-display text-4xl md:text-5xl">Start with a clear, honest portfolio.</h2><p className="mt-5 text-sm leading-7 text-muted-foreground">Read our practical guide to preparing a model portfolio and learn how to take the next steps into modelling.</p><Link to="/model-portfolio-guide" className="mt-6 inline-flex text-sm text-primary underline">Read the model portfolio guide</Link></div></section>
    </>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import runway from "@/assets/runway.jpg";

const canonical = "https://dreamartz.vercel.app/casting-opportunities-for-models";

export const Route = createFileRoute("/casting-opportunities-for-models")({
  head: () => ({
    meta: [
      { title: "Casting Opportunities for Models | DreamArtz" },
      { name: "description", content: "Explore the DreamArtz casting board for fashion and creative briefs. Learn how to review requirements and apply through your model account." },
      { property: "og:title", content: "Casting Opportunities for Models | DreamArtz" },
      { property: "og:description", content: "Understand the casting process and browse opportunities published on DreamArtz." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "index, follow" },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }),
  component: CastingOpportunitiesPage,
});

function CastingOpportunitiesPage() {
  return (
    <>
      <PageHero eyebrow="For models · Casting board" title={<>Explore casting <em className="text-gold-gradient">opportunities.</em></>} intro="Find out how the DreamArtz casting board works, what to check in a brief and how to prepare a thoughtful application." image={runway} />
      <section className="container-luxe mx-auto max-w-4xl py-16 md:py-24">
        <h2 className="font-display text-3xl md:text-4xl">A clearer way to review casting briefs</h2>
        <p className="mt-5 text-sm leading-7 text-muted-foreground">Casting briefs can differ by project, location and creative requirements. The DreamArtz casting board displays opportunities published on the platform. Availability changes, and registration does not guarantee that a suitable casting is currently open or that an application will be selected.</p>
        <h2 className="mt-10 font-display text-3xl">What to check before applying</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Project description, role and eligibility requirements.</li>
          <li>Location, shoot dates and application deadline.</li>
          <li>Compensation details and any usage or licensing terms provided.</li>
          <li>Who is organising the project and how your information will be used.</li>
          <li>Whether the brief is appropriate for your age and experience.</li>
        </ul>
        <h2 className="mt-10 font-display text-3xl">How to apply on DreamArtz</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Create a model account and complete the requested profile details.</li>
          <li>Follow the account verification and approval steps.</li>
          <li>Open the casting board and read the full brief.</li>
          <li>Submit your application through your eligible model account.</li>
          <li>Keep communication professional and never pay someone who promises selection.</li>
        </ol>
        <div className="mt-12 border border-border bg-card p-7 md:p-9"><p className="eyebrow text-primary">Explore DreamArtz</p><h2 className="mt-3 font-display text-3xl">Prepare your profile before applying.</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">A clear portfolio helps you present your work. Browse the casting board for currently published briefs and check each opportunity carefully.</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild variant="luxe" size="lg"><Link to="/castings">View casting board</Link></Button><Button asChild variant="couture" size="lg"><Link to="/join" search={{ type: "model" }}>Register as a model</Link></Button></div></div>
      </section>
    </>
  );
}

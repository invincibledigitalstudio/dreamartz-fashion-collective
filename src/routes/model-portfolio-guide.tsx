import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import hero from "@/assets/hero-model.jpg";

const canonical = "https://dreamartz.vercel.app/model-portfolio-guide";

export const Route = createFileRoute("/model-portfolio-guide")({
  head: () => ({
    meta: [
      { title: "How to Build a Model Portfolio: Photos, Tips & Checklist | DreamArtz" },
      { name: "description", content: "Learn how to build a model portfolio with useful photographs, a short bio, accurate details and a simple checklist for aspiring models." },
      { property: "og:title", content: "How to Build a Model Portfolio | DreamArtz" },
      { property: "og:description", content: "A straightforward guide to preparing photographs and information for a model portfolio." },
      { property: "og:type", content: "article" },
      { name: "robots", content: "index, follow" },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }),
  component: PortfolioGuidePage,
});

function PortfolioGuidePage() {
  return (
    <>
      <PageHero eyebrow="DreamArtz guides · Portfolio basics" title={<>How to build a <em className="text-gold-gradient">model portfolio.</em></>} intro="A useful checklist for creating a clear, professional portfolio without making the process more complicated than it needs to be." image={hero} />
      <article className="container-luxe mx-auto max-w-4xl py-16 md:py-24">
        <p className="text-sm leading-7 text-muted-foreground">A model portfolio is a selected collection of photographs and basic professional information. Its purpose is to help an agency, casting professional or creative team understand your appearance, range and suitability for a brief. Clear and recent images are usually more useful than a large collection of heavily edited photographs.</p>
        <h2 className="mt-10 font-display text-3xl">Photographs to consider</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
          <li><strong>Headshot:</strong> A clear image of your face with natural expression and simple lighting.</li>
          <li><strong>Full-length photograph:</strong> A straightforward image that shows your overall look and posture.</li>
          <li><strong>Profile view:</strong> A natural side view, if relevant to the kind of work you want to pursue.</li>
          <li><strong>Different looks:</strong> A small selection showing variety in styling and expression without disguising your appearance.</li>
          <li><strong>Recent work:</strong> Selected campaign, editorial or catalogue images you have permission to share.</li>
        </ul>
        <h2 className="mt-10 font-display text-3xl">Write a short model bio</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Keep your introduction brief and factual. You may include your preferred modelling categories, city, relevant experience, languages or useful skills. Do not exaggerate experience or publish sensitive personal information.</p>
        <h2 className="mt-10 font-display text-3xl">Choose photographs carefully</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Use good resolution, uncluttered backgrounds and consistent lighting. Avoid filters that substantially change your features. Make sure you own the photographs or have permission from the photographer and anyone else whose work or image appears.</p>
        <h2 className="mt-10 font-display text-3xl">Model portfolio checklist</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Recent headshot and full-length photographs.</li>
          <li>Short introduction written in your own words.</li>
          <li>Accurate location and relevant experience.</li>
          <li>Correct contact and account information kept private where appropriate.</li>
          <li>Permission to use every photograph.</li>
          <li>Review of the platform's privacy, safety and membership information.</li>
        </ul>
        <h2 className="mt-10 font-display text-3xl">A note for parents and guardians</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">For anyone under 18, a parent or legal guardian should manage the portfolio, account, communication and any work arrangements. Use the dedicated <Link to="/child-artists" className="text-primary underline">Child Artists information page</Link> for the DreamArtz process.</p>
        <div className="mt-12 border border-border bg-card p-7 md:p-9"><p className="eyebrow text-primary">Ready to organise your work?</p><h2 className="mt-3 font-display text-3xl">Create your DreamArtz model profile.</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">Present your selected photographs and professional introduction in one place. All profiles are subject to the platform's review process.</p><Button asChild variant="luxe" size="lg" className="mt-6"><Link to="/join" search={{ type: "model" }}>Join as a model</Link></Button></div>
      </article>
    </>
  );
}

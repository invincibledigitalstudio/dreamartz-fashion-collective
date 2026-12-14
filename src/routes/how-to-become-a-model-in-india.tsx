import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import backstage from "@/assets/backstage-makeup.jpg";

const canonical = "https://dreamartz.vercel.app/how-to-become-a-model-in-india";

export const Route = createFileRoute("/how-to-become-a-model-in-india")({
  head: () => ({
    meta: [
      { title: "How to Become a Model in India: A Practical Guide | DreamArtz" },
      { name: "description", content: "Learn how to start modelling in India, prepare photographs, build a portfolio, approach agencies safely and explore legitimate casting opportunities." },
      { property: "og:title", content: "How to Become a Model in India | DreamArtz" },
      { property: "og:description", content: "A practical beginner's guide to starting a modelling journey in India." },
      { property: "og:type", content: "article" },
      { name: "robots", content: "index, follow" },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }),
  component: BecomeModelPage,
});

function BecomeModelPage() {
  return (
    <>
      <PageHero eyebrow="DreamArtz guides · Modelling in India" title={<>How to become a <em className="text-gold-gradient">model in India.</em></>} intro="A practical starting guide for people interested in fashion, commercial, catalogue and creative modelling." image={backstage} />
      <article className="container-luxe mx-auto max-w-4xl py-16 md:py-24">
        <p className="text-sm leading-7 text-muted-foreground">Starting a modelling career can feel confusing when you are new to the industry. You do not need to have everything figured out on day one. Focus on presenting yourself honestly, learning how the industry works and checking opportunities carefully.</p>
        <h2 className="mt-10 font-display text-3xl">1. Understand the kind of modelling you are interested in</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Fashion, commercial, e-commerce, lifestyle, fitness and promotional work can call for different styles and portfolios. Explore the types of work that interest you and look at professional examples to understand the expectations.</p>
        <h2 className="mt-10 font-display text-3xl">2. Prepare simple, current photographs</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Begin with clear headshots, natural expressions and full-length photographs in simple clothing. Use good lighting and avoid heavy editing that changes your appearance. A professional shoot can be useful later, but do not assume you must pay for an expensive portfolio before exploring the industry.</p>
        <h2 className="mt-10 font-display text-3xl">3. Create a concise model profile</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Write a short introduction, add accurate details and mention relevant experience or skills. Keep your information consistent and share only material you have permission to publish. Our <Link to="/model-portfolio-guide" className="text-primary underline">model portfolio guide</Link> explains what to prepare.</p>
        <h2 className="mt-10 font-display text-3xl">4. Research agencies and casting opportunities</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Check the organisation's official website, past work, business identity and contact details. Read each casting brief carefully, including the role, location, dates, compensation, usage rights and application deadline. Ask questions if important details are unclear.</p>
        <h2 className="mt-10 font-display text-3xl">5. Watch for misleading offers</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Be cautious of guaranteed-job promises or pressure to pay immediately.</li>
          <li>Do not send money to personal accounts without independently checking the service and terms.</li>
          <li>Do not share identity documents, banking details or private photographs with unverified contacts.</li>
          <li>For meetings or shoots, verify the organiser, venue and team. Tell someone you trust where you are going.</li>
        </ul>
        <h2 className="mt-10 font-display text-3xl">6. If the model is under 18</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">A parent or legal guardian should manage all enquiries, registration, communication and work arrangements. DreamArtz provides a separate parent/guardian-managed Child Artists process. Children should not create independent accounts or communicate privately with unknown adults.</p>
        <h2 className="mt-10 font-display text-3xl">7. Keep learning and improving</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Practise posing, movement, expression and professional communication. Update your photographs when your look or experience changes. Treat every application as a learning opportunity and never measure your potential by one response.</p>
        <div className="mt-12 border border-border bg-card p-7 md:p-9"><p className="eyebrow text-primary">Take your next step</p><h2 className="mt-3 font-display text-3xl">Build your model presence on DreamArtz.</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">Create a profile to present your portfolio and become part of a growing fashion and creative community. Registration does not guarantee selection or paid work.</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild variant="luxe" size="lg"><Link to="/join" search={{ type: "model" }}>Register as a model</Link></Button><Button asChild variant="couture" size="lg"><Link to="/castings">Explore casting calls</Link></Button></div></div>
      </article>
    </>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { Crown, MessageCircle, Images, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/premium")({
  head: () => ({
    meta: [
      { title: "DREAMARTZ Premium — Model Membership" },
      { name: "description", content: "Explore DREAMARTZ Premium model membership benefits and founding-member recognition." },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: PremiumPage,
});

function PremiumPage() {
  return (
    <main>
      <section className="container-luxe pb-20 pt-36 md:pb-28 md:pt-48">
        <p className="eyebrow text-primary">For models on DREAMARTZ</p>
        <div className="mt-7 max-w-4xl">
          <h1 className="text-5xl leading-[1.02] md:text-8xl">More room to <em className="text-gold-gradient">be seen.</em></h1>
          <p className="mt-7 max-w-2xl text-base leading-relaxed text-muted-foreground">DREAMARTZ Premium is open to approved models of every gender. It helps members present a richer portfolio, connect without daily chat limits and receive greater visibility across the platform.</p>
        </div>
        <div className="mt-12 grid gap-px border border-border bg-border md:grid-cols-2">
          <article className="bg-card p-7 md:p-10">
            <Images className="size-6 text-primary" strokeWidth={1.3} />
            <h2 className="mt-6 font-display text-3xl">A larger portfolio</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Upload up to 20 portfolio photos while your Premium membership is active. Regular members can upload up to 7.</p>
          </article>
          <article className="bg-card p-7 md:p-10">
            <MessageCircle className="size-6 text-primary" strokeWidth={1.3} />
            <h2 className="mt-6 font-display text-3xl">Unlimited chat</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Continue professional conversations with members without the Regular membership daily message limit.</p>
          </article>
          <article className="bg-card p-7 md:p-10">
            <Crown className="size-6 text-primary" strokeWidth={1.3} />
            <h2 className="mt-6 font-display text-3xl">Premium visibility</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Receive a Premium badge and featured placement in the Premium Models areas while your membership is active.</p>
          </article>
          <article className="bg-card p-7 md:p-10">
            <Sparkles className="size-6 text-primary" strokeWidth={1.3} />
            <h2 className="mt-6 font-display text-3xl">Founding recognition</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">The first 20 eligible models approved through the DREAMARTZ review process — regardless of gender — receive a complimentary two-month Premium trial and permanent Founding Member recognition.</p>
          </article>
        </div>
        <div className="mt-12 max-w-3xl border border-primary/40 bg-card p-6 md:p-8">
          <p className="eyebrow text-primary">Membership availability</p>
          <h2 className="mt-4 font-display text-3xl">Premium checkout is not open yet.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Paid subscriptions and payment processing are still being prepared. You cannot purchase Premium at this time. Complimentary Founding Member trials are awarded automatically after an eligible model is approved. All trials and manual grants are non-renewing.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="luxe" size="lg"><Link to="/join">Create an account</Link></Button>
            <Button asChild variant="couture" size="lg"><Link to="/discover">Discover models</Link></Button>
          </div>
        </div>
      </section>
    </main>
  );
}

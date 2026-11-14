import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact DREAMARTZ" },
      { name: "description", content: "Get in touch with the DREAMARTZ team — talent, brands, agencies and press." },
      { property: "og:title", content: "Contact DREAMARTZ" },
      { property: "og:description", content: "Get in touch with the DREAMARTZ team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ContactPage,
});

const TOPICS = [
  { title: "Talent & creatives", body: "Questions about profiles, portfolios and verification." },
  { title: "Brands & agencies", body: "Posting castings and finding the right talent." },
  { title: "Press & partnerships", body: "Media, events and collaborations." },
];

function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Let's <em className="text-gold-gradient">talk.</em>
          </>
        }
        intro="Whether you're a model, brand, agency or creative — we'd love to hear from you."
      />
      <section className="container-luxe grid gap-16 py-16 md:grid-cols-2 md:py-24">
        <ul className="divide-y divide-border border-y border-border self-start">
          {TOPICS.map((t) => (
            <li key={t.title} className="py-8">
              <h2 className="text-3xl">{t.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t.body}</p>
            </li>
          ))}
        </ul>
        <form
          className="space-y-8"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
        >
          {[
            ["Name", "text"],
            ["Email", "email"],
          ].map(([label, type]) => (
            <label key={label} className="block">
              <span className="eyebrow text-[0.6rem] text-muted-foreground">{label}</span>
              <input
                type={type}
                required
                className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none"
              />
            </label>
          ))}
          <label className="block">
            <span className="eyebrow text-[0.6rem] text-muted-foreground">Message</span>
            <textarea
              required
              rows={5}
              className="mt-2 w-full resize-none border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none"
            />
          </label>
          <Button type="submit" variant="luxe" size="xl" className="w-full sm:w-auto">
            Send message
          </Button>
          {sent && (
            <p role="status" className="border border-primary/40 p-4 text-sm text-foreground/80">
              Thank you. Messaging opens soon — we'll be in touch once our inbox is live.
            </p>
          )}
        </form>
      </section>
    </>
  );
}

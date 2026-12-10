import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [
    { title: "Contact DreamArtz" },
    { name: "description", content: "Contact the DreamArtz team for talent, brands, agencies and partnerships." },
    { property: "og:title", content: "Contact DreamArtz" },
    { property: "og:description", content: "Get in touch with the DreamArtz team." },
    { property: "og:type", content: "website" },
  ] }),
  component: ContactPage,
});

const TOPICS = [
  { value: "talent", title: "Talent & creatives", body: "Questions about profiles, portfolios and verification." },
  { value: "brands_agencies", title: "Brands & agencies", body: "Posting castings and finding the right talent." },
  { value: "press_partnerships", title: "Press & partnerships", body: "Media, events and collaborations." },
  { value: "general", title: "General enquiry", body: "Anything else you'd like to ask." },
];

function ContactPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim().toLowerCase(),
      topic: String(form.get("topic") ?? "general"),
      message: String(form.get("message") ?? "").trim(),
    };
    const { error: submitError } = await db.from("platform_enquiries").insert(payload);
    setBusy(false);
    if (submitError) {
      setError("Your message could not be submitted right now. Please try again.");
      return;
    }
    formElement.reset();
    setSent(true);
  }
  return (
    <>
      <PageHero eyebrow="Contact" title={<>Let's <em className="text-gold-gradient">talk.</em></>} intro="Whether you're a model, brand, agency or creative — we'd love to hear from you." />
      <section className="container-luxe grid gap-16 py-16 md:grid-cols-2 md:py-24">
        <ul className="divide-y divide-border border-y border-border self-start">
          {TOPICS.map((topic) => <li key={topic.value} className="py-8"><h2 className="text-3xl">{topic.title}</h2><p className="mt-2 text-sm text-muted-foreground">{topic.body}</p></li>)}
        </ul>
        <form className="space-y-7" onSubmit={submit}>
          <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Name</span><input name="name" required minLength={2} maxLength={120} autoComplete="name" className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
          <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Email</span><input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
          <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Topic</span><select name="topic" className="mt-2 h-12 w-full border-b border-input bg-transparent text-sm focus:border-primary focus:outline-none">{TOPICS.map((topic) => <option key={topic.value} value={topic.value}>{topic.title}</option>)}</select></label>
          <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Message</span><textarea name="message" required minLength={10} maxLength={4000} rows={5} className="mt-2 w-full resize-y border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
          <Button type="submit" variant="luxe" size="xl" className="w-full sm:w-auto" disabled={busy}>{busy ? "Sending…" : "Send message"}</Button>
          {sent && <p role="status" className="border border-primary/40 p-4 text-sm text-foreground/80">Thank you. Your enquiry has been received by the DreamArtz team.</p>}
          {error && <p role="alert" className="border border-destructive/40 p-4 text-sm text-destructive">{error}</p>}
        </form>
      </section>
    </>
  );
}

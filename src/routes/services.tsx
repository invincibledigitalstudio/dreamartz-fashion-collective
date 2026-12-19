import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, BriefcaseBusiness, Camera, Clapperboard, Globe, Palette, Sparkles, Video, WandSparkles, CheckCircle2 } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Creative Services — DreamArtz" },
      { name: "description", content: "Professional portfolios, photography, videography, styling, makeup, branding and digital services for the DreamArtz creative community." },
      { property: "og:title", content: "Creative Services — DreamArtz" },
      { property: "og:description", content: "One place for the services that help creative careers grow." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ServicesPage,
});

const ROLES = [
  { value: "all", label: "Everyone" },
  { value: "model", label: "Models & child artists" },
  { value: "videographer", label: "Cameramen & videographers" },
  { value: "photographer", label: "Photographers" },
  { value: "makeup", label: "Makeup artists" },
  { value: "stylist", label: "Fashion & wardrobe stylists" },
  { value: "agency", label: "Agencies" },
  { value: "casting", label: "Casting professionals" },
  { value: "creative", label: "Other creative professionals" },
] as const;

type Role = typeof ROLES[number]["value"];

const SERVICES: { id: string; title: string; group: string; description: string; audiences: Role[]; icon: typeof Camera }[] = [
  { id: "model-portfolio", title: "Professional Model Portfolio Photoshoot", group: "Model services", description: "Plan a professional studio or outdoor shoot with outfit changes, posing guidance and edited photographs.", audiences: ["model"], icon: Camera },
  { id: "comp-card", title: "Model Comp Card Design", group: "Model services", description: "A polished digital comp card with selected photographs, measurements and professional details.", audiences: ["model"], icon: Palette },
  { id: "audition-video", title: "Audition & Introduction Video", group: "Model services", description: "Create a confident introduction, audition recording or short showreel for casting submissions.", audiences: ["model"], icon: Video },
  { id: "personal-website", title: "Personal Portfolio Website", group: "Digital services", description: "A personal website to present your work, portfolio, services, experience and contact details.", audiences: ["model", "videographer", "photographer", "makeup", "stylist", "creative"], icon: Globe },
  { id: "profile-makeover", title: "Professional Profile Makeover", group: "Profile & branding", description: "Improve your biography, profile presentation, work selection and professional positioning.", audiences: ["model", "videographer", "photographer", "makeup", "stylist", "agency", "casting", "creative"], icon: Sparkles },
  { id: "videography-showreel", title: "Videography Showreel", group: "Camera & video", description: "Edit your best camera and video work into a concise professional showreel.", audiences: ["videographer"], icon: Clapperboard },
  { id: "video-editing", title: "Video Editing & Colour Grading", group: "Camera & video", description: "Editing, sound clean-up, colour correction and delivery for professional video projects.", audiences: ["videographer", "creative"], icon: Video },
  { id: "fashion-film", title: "Fashion Film & Campaign Production", group: "Camera & video", description: "Coordinate a fashion film, promotional video or behind-the-scenes production.", audiences: ["videographer", "agency", "casting", "creative"], icon: Clapperboard },
  { id: "camera-portfolio", title: "Cinematography Portfolio", group: "Camera & video", description: "Present camera work, equipment experience, credits and selected projects in a polished portfolio.", audiences: ["videographer"], icon: Camera },
  { id: "photo-portfolio", title: "Photography Portfolio & Website", group: "Photography", description: "Curate your strongest work into a professional online portfolio and gallery.", audiences: ["photographer"], icon: Camera },
  { id: "photo-retouching", title: "Photo Editing & Retouching", group: "Photography", description: "Professional image selection, colour correction, retouching and delivery.", audiences: ["photographer", "model", "makeup", "stylist"], icon: WandSparkles },
  { id: "editorial-shoot", title: "Fashion Editorial Photoshoot", group: "Photography", description: "Coordinate a creative editorial shoot with a planned concept and production team.", audiences: ["photographer", "model", "stylist", "makeup", "agency"], icon: Camera },
  { id: "product-photography", title: "Product & Commercial Photography", group: "Photography", description: "Product, catalogue and campaign photography for brands and creative businesses.", audiences: ["photographer", "agency", "creative"], icon: Camera },
  { id: "makeup-portfolio", title: "Makeup Artist Portfolio Shoot", group: "Makeup & beauty", description: "Showcase beauty, bridal, editorial and special-effects makeup through a curated shoot.", audiences: ["makeup"], icon: Sparkles },
  { id: "makeup-showreel", title: "Makeup Artist Showreel", group: "Makeup & beauty", description: "A short visual presentation of makeup transformations, techniques and finished looks.", audiences: ["makeup"], icon: Video },
  { id: "makeup-workshop", title: "Makeup & Beauty Workshops", group: "Makeup & beauty", description: "Find or arrange practical workshops and learning sessions with professionals.", audiences: ["makeup", "model", "creative"], icon: WandSparkles },
  { id: "styling-portfolio", title: "Fashion Styling Portfolio", group: "Styling & wardrobe", description: "Create a visual portfolio of editorial looks, wardrobe concepts and styling projects.", audiences: ["stylist"], icon: Palette },
  { id: "wardrobe-coordination", title: "Wardrobe & Shoot Styling", group: "Styling & wardrobe", description: "Arrange wardrobe selection, outfit coordination and styling support for shoots.", audiences: ["stylist", "model", "photographer", "agency"], icon: Sparkles },
  { id: "lookbook", title: "Lookbook & Moodboard Design", group: "Styling & wardrobe", description: "Build visual concepts, moodboards and lookbooks for fashion stories or campaigns.", audiences: ["stylist", "agency", "creative"], icon: Palette },
  { id: "agency-website", title: "Agency Website & Digital Catalogue", group: "Agency & casting", description: "A professional agency website with a structured talent catalogue and enquiry pathway.", audiences: ["agency", "casting"], icon: Globe },
  { id: "casting-campaign", title: "Casting Campaign Design", group: "Agency & casting", description: "Prepare casting announcements, digital creatives and application information.", audiences: ["agency", "casting"], icon: BriefcaseBusiness },
  { id: "audition-coordination", title: "Audition Coordination Support", group: "Agency & casting", description: "Support with audition schedules, applicant communication and shoot-day coordination.", audiences: ["agency", "casting"], icon: BriefcaseBusiness },
  { id: "brand-identity", title: "Brand Identity & Promotional Design", group: "Creative & business", description: "Logo direction, business cards, rate cards, brochures and promotional designs.", audiences: ["agency", "videographer", "photographer", "makeup", "stylist", "creative"], icon: Palette },
  { id: "social-content", title: "Social Media Creative Package", group: "Creative & business", description: "A planned set of promotional graphics and content assets for your professional page.", audiences: ["model", "agency", "videographer", "photographer", "makeup", "stylist", "creative"], icon: Sparkles },
  { id: "career-workshop", title: "Career & Camera Confidence Workshop", group: "Learning & development", description: "Practical sessions on posing, camera confidence, professional presentation and portfolio basics.", audiences: ["model", "videographer", "photographer", "makeup", "stylist", "creative"], icon: BriefcaseBusiness },
];

function ServicesPage() {
  const [role, setRole] = useState<Role>("all");
  const [selectedService, setSelectedService] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const visibleServices = SERVICES.filter((service) => role === "all" || service.audiences.includes(role));

  function requestService(serviceId: string) {
    setSelectedService(serviceId);
    setSent(false);
    document.getElementById("service-request")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const profession = String(form.get("profession") ?? "");
    const serviceId = String(form.get("service") ?? "");
    const location = String(form.get("location") ?? "").trim();
    const brief = String(form.get("brief") ?? "").trim();
    const service = SERVICES.find((item) => item.id === serviceId);
    if (!service) { setError("Please select a service."); return; }
    setBusy(true);
    setError("");
    setSent(false);
    const message = [
      "DREAMARTZ SERVICE REQUEST",
      "Service: " + service.title,
      "Profession: " + profession,
      "Location: " + (location || "Not provided"),
      "",
      "Requirements:",
      brief,
    ].join("\n");
    const { error: submitError } = await db.from("platform_enquiries").insert({
      name, email, topic: "service_request", message,
    });
    setBusy(false);
    if (submitError) {
      setError("Your service request could not be submitted. Please try again.");
      return;
    }
    formElement.reset();
    setSelectedService("");
    setSent(true);
  }

  return (
    <>
      <PageHero
        eyebrow="DreamArtz Services"
        title={<>Your creative career. <em className="text-gold-gradient">One destination.</em></>}
        intro="From portfolios and photoshoots to video production, styling, makeup, websites and branding — find the professional support you need, all through DreamArtz."
      />

      <section className="container-luxe py-12 md:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow text-primary">A one-stop creative marketplace</p>
          <h2 className="mt-4 text-3xl md:text-5xl">Services for every creative professional</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Choose your profession to see relevant services. You can browse the full catalogue at any time. Services are available to guests and members; you do not need a Premium subscription to send a request.</p>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-2" aria-label="Filter services by profession">
          {ROLES.map((item) => (
            <button key={item.value} type="button" onClick={() => setRole(item.value)} aria-pressed={role === item.value}
              className={`rounded-full border px-4 py-2 text-xs transition-colors ${role === item.value ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground/75 hover:border-primary hover:text-primary"}`}>
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-10 flex items-center justify-between border-b border-border pb-4">
          <p className="eyebrow text-muted-foreground">{visibleServices.length} services</p>
          <p className="text-xs text-muted-foreground">Personalised quotations · No fixed prices displayed</p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleServices.map((service) => {
            const Icon = service.icon;
            return (
              <article key={service.id} className="flex flex-col border border-border bg-card p-6 transition-colors hover:border-primary/60">
                <div className="flex size-11 items-center justify-center border border-primary/30 text-primary"><Icon className="size-5" /></div>
                <p className="eyebrow mt-5 text-primary">{service.group}</p>
                <h3 className="mt-2 font-display text-2xl leading-snug">{service.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{service.description}</p>
                <Button type="button" variant="outline" className="mt-6 w-full justify-between" onClick={() => requestService(service.id)}>
                  Request this service <ArrowRight className="size-4" />
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <section id="service-request" className="scroll-mt-32 border-y border-border bg-card/50">
        <div className="container-luxe grid gap-12 py-16 md:grid-cols-[0.8fr_1.2fr] md:py-24">
          <div>
            <p className="eyebrow text-primary">Start a request</p>
            <h2 className="mt-4 font-display text-4xl md:text-5xl">Tell us what you need.</h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Share a few details and the DreamArtz team will review your requirements and contact you with availability, scope, a quotation and next steps. Third-party provider charges, travel and production costs will be explained before you confirm.</p>
            <div className="mt-8 flex items-start gap-3 text-sm text-muted-foreground"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />No payment is collected through this form. Your request is only an enquiry, not a confirmed booking.</div>
          </div>
          <form onSubmit={submitRequest} className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Your name</span><input name="name" required minLength={2} maxLength={120} autoComplete="name" className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
              <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Email address</span><input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
            </div>
            <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">I am a</span><select name="profession" required defaultValue="" className="mt-2 h-12 w-full border-b border-input bg-background text-sm text-foreground focus:border-primary focus:outline-none"><option className="bg-background text-foreground" value="" disabled>Select your profession</option>{ROLES.filter((item) => item.value !== "all").map((item) => <option className="bg-background text-foreground" key={item.value} value={item.label}>{item.label}</option>)}</select></label>
            <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Service required</span><select name="service" required value={selectedService} onChange={(event) => setSelectedService(event.target.value)} className="mt-2 h-12 w-full border-b border-input bg-background text-sm text-foreground focus:border-primary focus:outline-none"><option className="bg-background text-foreground" value="" disabled>Select a service</option>{SERVICES.map((item) => <option className="bg-background text-foreground" key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">City / Country</span><input name="location" maxLength={160} placeholder="Where would you like the service?" className="mt-2 w-full border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
            <label className="block"><span className="eyebrow text-[0.6rem] text-muted-foreground">Tell us about your requirements</span><textarea name="brief" required minLength={10} maxLength={3000} rows={5} placeholder="Share your goals, preferred dates, budget range (optional) and any other details." className="mt-2 w-full resize-y border-b border-input bg-transparent pb-3 focus:border-primary focus:outline-none" /></label>
            <Button type="submit" variant="luxe" size="xl" className="w-full sm:w-auto" disabled={busy}>{busy ? "Submitting…" : "Submit service request"}</Button>
            {sent && <p role="status" className="flex items-center gap-2 border border-primary/40 p-4 text-sm"><CheckCircle2 className="size-5 text-primary" />Thank you. Your service request has been received by DreamArtz.</p>}
            {error && <p role="alert" className="border border-destructive/40 p-4 text-sm text-destructive">{error}</p>}
          </form>
        </div>
      </section>
    </>
  );
}

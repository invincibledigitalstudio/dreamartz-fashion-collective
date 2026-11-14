import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Flag, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/site/SectionHeading";
import { ROLES, SAMPLE_CASTINGS, SAMPLE_TALENT } from "@/lib/sample-data";
import hero from "@/assets/hero-model.jpg";
import runway from "@/assets/runway.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DREAMARTZ — Where Fashion Discovers Its Next Face" },
      {
        name: "description",
        content:
          "A premium fashion and talent discovery platform connecting models, brands, agencies, photographers, makeup artists and stylists — starting in India.",
      },
      { property: "og:title", content: "DREAMARTZ — Where Fashion Discovers Its Next Face" },
      {
        property: "og:description",
        content: "Connecting models, brands, agencies and fashion creatives. Starting in India, built for the world.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MARQUEE = ["Models", "Brands", "Agencies", "Photographers", "Makeup Artists", "Stylists", "Designers", "Casting Directors"];

function Index() {
  return (
    <>
      <Hero />
      <Marquee />
      <Roles />
      <FeaturedTalent />
      <Castings />
      <HowItWorks />
      <Trust />
      <Cities />
      <FinalCta />
    </>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-[100svh] items-end overflow-hidden">
      <img
        src={hero}
        alt="Model in a sculptural black couture gown"
        width={1920}
        height={1088}
        className="absolute inset-0 size-full animate-slow-zoom object-cover object-[70%_center]"
      />
      <div className="absolute inset-0 bg-veil" />
      <div className="absolute inset-0 bg-fade-up" />

      <div className="container-luxe relative pb-16 pt-32 md:pb-24">
        <p className="eyebrow animate-rise text-primary">The Fashion Talent Platform · India</p>
        <h1 className="mt-6 max-w-4xl animate-rise text-[3.25rem] leading-[0.95] sm:text-7xl md:text-8xl lg:text-[8.5rem]">
          Where fashion
          <br />
          discovers its <em className="text-gold-gradient">next face.</em>
        </h1>
        <p className="mt-8 max-w-lg animate-rise text-base leading-relaxed text-foreground/75 md:text-lg">
          DREAMARTZ brings models, brands, agencies and creative professionals onto one elegant stage — to be
          seen, get cast and create together.
        </p>
        <div className="mt-10 flex animate-rise flex-col gap-3 sm:flex-row">
          <Button asChild variant="luxe" size="xl">
            <Link to="/join">Create your profile</Link>
          </Button>
          <Button asChild variant="couture" size="xl">
            <Link to="/discover">Discover talent</Link>
          </Button>
        </div>
      </div>

      <div className="absolute bottom-8 right-8 hidden items-center gap-3 lg:flex">
        <span className="eyebrow text-foreground/60">Scroll</span>
        <span className="h-px w-16 bg-primary" />
      </div>
    </section>
  );
}

function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className="overflow-hidden border-y border-border py-6">
      <div className="flex w-max animate-marquee gap-12">
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-12 font-display text-2xl italic text-foreground/80 md:text-3xl">
            {item}
            <span className="text-primary not-italic">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Roles() {
  return (
    <section className="container-luxe py-24 md:py-36">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading
            eyebrow="One stage"
            title={
              <>
                Every creative
                <br />
                behind the <em className="text-primary">look.</em>
              </>
            }
            intro="Separate, tailored accounts for every part of the fashion world — each with a professional profile and portfolio built to impress."
          />
          <div className="mt-12 grid grid-cols-3 gap-3">
            {[backstage, photographer, stylist].map((src, i) => (
              <div key={i} className="aspect-[3/4] overflow-hidden">
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  width={768}
                  height={1024}
                  className="size-full object-cover grayscale transition-all duration-700 hover:scale-105 hover:grayscale-0"
                />
              </div>
            ))}
          </div>
        </div>

        <ol className="grid gap-px self-start bg-border sm:grid-cols-2 lg:col-span-7">
          {ROLES.map((role, i) => (
            <li key={role.title} className="group bg-background p-8 transition-colors duration-500 hover:bg-card md:p-10">
              <span className="font-display text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 text-3xl transition-colors group-hover:text-primary">{role.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{role.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function FeaturedTalent() {
  return (
    <section className="section-ivory py-24 md:py-36">
      <div className="container-luxe">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Featured faces"
            title={
              <>
                Talent, <em>curated.</em>
              </>
            }
            intro="Browse verified portfolios by role, city and look."
          />
          <Button asChild variant="ink" size="xl">
            <Link to="/discover">View all talent</Link>
          </Button>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
          {SAMPLE_TALENT.slice(0, 4).map((t, i) => (
            <article key={t.name} className={i % 2 === 1 ? "md:translate-y-12" : ""}>
              <div className="group relative aspect-[3/4] overflow-hidden bg-ink">
                <img
                  src={t.image}
                  alt={`${t.name}, ${t.role}`}
                  loading="lazy"
                  width={768}
                  height={1024}
                  className="size-full object-cover transition-transform duration-1000 group-hover:scale-105"
                />
                {t.verified && (
                  <span className="absolute left-3 top-3 flex items-center gap-1.5 bg-ink/80 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.2em] text-gold backdrop-blur">
                    <BadgeCheck className="size-3" /> Verified
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl md:text-2xl">{t.name}</h3>
                  <p className="eyebrow mt-1 text-[0.6rem] text-muted-foreground">
                    {t.role} · {t.city}
                  </p>
                </div>
                <ArrowUpRight className="size-5 shrink-0" strokeWidth={1} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Castings() {
  return (
    <section className="relative overflow-hidden py-24 md:py-36">
      <img src={runway} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-25" />
      <div className="absolute inset-0 bg-fade-up" />
      <div className="container-luxe relative grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading
            eyebrow="Casting calls"
            title={
              <>
                Your next
                <br />
                <em className="text-gold-gradient">booking</em> awaits.
              </>
            }
            intro="Brands and agencies post castings and jobs. Talent applies in a tap — with their portfolio attached."
          />
          <Button asChild variant="couture" size="xl" className="mt-10">
            <Link to="/castings">Browse castings</Link>
          </Button>
        </div>

        <ul className="divide-y divide-border border-y border-border lg:col-span-7">
          {SAMPLE_CASTINGS.map((c) => (
            <li key={c.title}>
              <Link
                to="/castings"
                className="group grid grid-cols-[1fr_auto] items-center gap-4 py-7 transition-colors md:grid-cols-[10rem_1fr_auto]"
              >
                <span className="eyebrow hidden text-primary md:block">{c.brand}</span>
                <div>
                  <span className="eyebrow text-primary md:hidden">{c.brand}</span>
                  <h3 className="mt-1 text-2xl transition-colors group-hover:text-primary md:mt-0 md:text-3xl">{c.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {c.role} · {c.city} · {c.date}
                  </p>
                </div>
                <ArrowUpRight
                  className="size-6 text-foreground/50 transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary"
                  strokeWidth={1}
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Create your profile", body: "Choose your account type — model, brand, agency or creative — and build a portfolio with photos and video." },
  { title: "Get verified", body: "Our team reviews profiles so brands and talent can connect with confidence." },
  { title: "Get discovered", body: "Appear in search, apply to castings, receive messages and grow your career." },
];

function HowItWorks() {
  return (
    <section className="container-luxe py-24 md:py-36">
      <SectionHeading
        align="center"
        eyebrow="How it works"
        title={
          <>
            Three steps to the <em className="text-primary">spotlight.</em>
          </>
        }
      />
      <div className="mt-20 grid gap-12 md:grid-cols-3 md:gap-8">
        {STEPS.map((s, i) => (
          <div key={s.title} className="relative text-center">
            <span className="font-display text-7xl text-gold-gradient md:text-8xl">{i + 1}</span>
            <div className="gold-rule mx-auto my-8 w-24" />
            <h3 className="text-2xl md:text-3xl">{s.title}</h3>
            <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const TRUST = [
  { icon: BadgeCheck, title: "Verified profiles", body: "Identity and portfolio checks for talent, brands and agencies." },
  { icon: ShieldCheck, title: "Active moderation", body: "A dedicated team keeps content professional and respectful." },
  { icon: Flag, title: "Report anything", body: "Flag suspicious castings or messages — we review every report." },
  { icon: Sparkles, title: "Always free to join", body: "Create a profile, apply and connect without paying a rupee." },
];

function Trust() {
  return (
    <section className="border-y border-border bg-card py-24 md:py-32">
      <div className="container-luxe grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading
            eyebrow="Trust & safety"
            title={
              <>
                Safe by <em className="text-primary">design.</em>
              </>
            }
            intro="Fashion should be glamorous, never risky. Safety is built into every part of DREAMARTZ."
          />
        </div>
        <div className="grid gap-px bg-border sm:grid-cols-2 lg:col-span-8">
          {TRUST.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-card p-8 md:p-10">
              <Icon className="size-7 text-primary" strokeWidth={1} />
              <h3 className="mt-6 text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const CITIES = ["Mumbai", "New Delhi", "Bengaluru", "Kolkata", "Chennai", "Hyderabad", "Jaipur", "Goa"];

function Cities() {
  return (
    <section className="container-luxe py-24 text-center md:py-36">
      <p className="eyebrow text-primary">Starting with India</p>
      <h2 className="mx-auto mt-6 max-w-4xl text-4xl leading-[1.05] md:text-6xl">
        Built for India's fashion capitals. <em className="text-muted-foreground">Ready for the world.</em>
      </h2>
      <ul className="mx-auto mt-14 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-4">
        {CITIES.map((c) => (
          <li key={c} className="eyebrow text-foreground/70">
            {c}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="grid md:grid-cols-2">
      <CtaPanel
        eyebrow="For talent"
        title="Be seen by the brands that matter."
        cta="Join as talent"
        className="bg-background"
      />
      <CtaPanel
        eyebrow="For brands & agencies"
        title="Find the perfect face for every campaign."
        cta="Join as a brand"
        className="section-ivory"
        ink
      />
    </section>
  );
}

function CtaPanel({
  eyebrow,
  title,
  cta,
  className,
  ink,
}: {
  eyebrow: string;
  title: string;
  cta: string;
  className?: string;
  ink?: boolean;
}) {
  return (
    <div className={`flex min-h-[26rem] flex-col justify-between gap-10 p-10 md:p-16 lg:p-20 ${className ?? ""}`}>
      <p className={`eyebrow ${ink ? "" : "text-primary"}`}>{eyebrow}</p>
      <h2 className="max-w-md text-4xl leading-[1.05] md:text-5xl">{title}</h2>
      <div>
        <Button asChild variant={ink ? "ink" : "luxe"} size="xl">
          <Link to="/join">{cta}</Link>
        </Button>
      </div>
    </div>
  );
}

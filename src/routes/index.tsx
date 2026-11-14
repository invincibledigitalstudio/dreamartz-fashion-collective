import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Flag, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/site/SectionHeading";
import { CREATIVES, ROLES, SAMPLE_BRANDS, SAMPLE_CASTINGS, SAMPLE_MODELS } from "@/lib/sample-data";
import brandCampaign from "@/assets/brand-campaign.jpg";
import hero from "@/assets/hero-model.jpg";
import runway from "@/assets/runway.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DREAMARTZ — Where Talent Meets Opportunity" },
      {
        name: "description",
        content:
          "A premium fashion and talent discovery platform connecting models, brands, agencies, photographers, makeup artists and stylists — starting in India.",
      },
      { property: "og:title", content: "DREAMARTZ — Where Talent Meets Opportunity" },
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
      <DiscoverModels />
      <Castings />
      <FeaturedBrands />
      <CreativeProfessionals />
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
        <p className="eyebrow animate-rise text-primary">The International Fashion Talent Platform</p>
        <h1 className="mt-6 max-w-5xl animate-rise text-[2.9rem] leading-[0.95] sm:text-7xl md:text-8xl lg:text-[8.5rem]">
          Where talent
          <br />
          meets <em className="text-gold-gradient">opportunity.</em>
        </h1>
        <p className="mt-8 max-w-xl animate-rise text-base leading-relaxed text-foreground/75 md:text-lg">
          DREAMARTZ connects models, brands, agencies and creative professionals — photographers, makeup artists
          and stylists — on one elegant platform built to get you seen, cast and booked.
        </p>
        <div className="mt-10 flex animate-rise flex-col gap-3 sm:flex-row">
          <Button asChild variant="luxe" size="xl">
            <Link to="/castings">Explore Opportunities</Link>
          </Button>
          <Button asChild variant="couture" size="xl">
            <Link to="/join">Join DREAMARTZ</Link>
          </Button>
        </div>
        <dl className="mt-14 hidden animate-rise grid-cols-3 gap-10 border-t border-border pt-8 sm:grid sm:max-w-xl">
          {[
            ["Models", "Discover faces"],
            ["Castings", "Apply in a tap"],
            ["Free", "Always free to join"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-display text-2xl md:text-3xl">{k}</dt>
              <dd className="eyebrow mt-2 text-[0.6rem] text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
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

function DiscoverModels() {
  return (
    <section className="section-ivory py-24 md:py-36">
      <div className="container-luxe">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Discover models"
            title={
              <>
                Faces the world <em>will know.</em>
              </>
            }
            intro="Browse verified model portfolios by look, city and experience — from first-timers to runway regulars."
          />
          <Button asChild variant="ink" size="xl">
            <Link to="/discover">Discover all models</Link>
          </Button>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
          {SAMPLE_MODELS.map((m, i) => (
            <Link to="/discover" key={m.name} className={`group block ${i % 2 === 1 ? "lg:translate-y-12" : ""}`}>
              <div className="relative aspect-[3/4] overflow-hidden bg-ink">
                <img
                  src={m.image}
                  alt={`${m.name}, model`}
                  loading="lazy"
                  width={768}
                  height={1024}
                  className="size-full object-cover transition-transform duration-1000 group-hover:scale-105"
                />
                {m.verified && (
                  <span className="absolute left-3 top-3 flex items-center gap-1.5 bg-ink/80 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.2em] text-gold backdrop-blur">
                    <BadgeCheck className="size-3" /> Verified
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 translate-y-full bg-ink/85 p-4 text-ivory backdrop-blur transition-transform duration-500 group-hover:translate-y-0">
                  <p className="eyebrow text-[0.6rem] text-gold">Height {m.height}</p>
                  <p className="mt-1 text-xs text-ivory/80">{m.look}</p>
                </div>
              </div>
              <div className="mt-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl md:text-2xl">{m.name}</h3>
                  <p className="eyebrow mt-1 text-[0.6rem] text-muted-foreground">Model · {m.city}</p>
                </div>
                <ArrowUpRight className="size-5 shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" strokeWidth={1} />
              </div>
            </Link>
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
            eyebrow="Latest casting calls"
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

function FeaturedBrands() {
  return (
    <section className="py-24 md:py-36">
      <div className="container-luxe grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="relative overflow-hidden lg:col-span-6">
          <img
            src={brandCampaign}
            alt="Luxury handbag, gold jewellery and silk scarf on black marble"
            loading="lazy"
            width={1600}
            height={1008}
            className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]"
          />
          <div className="absolute inset-0 bg-fade-up" />
          <p className="absolute bottom-6 left-6 max-w-xs font-display text-2xl leading-tight md:text-3xl">
            Cast your next campaign with <em className="text-gold-gradient">confidence.</em>
          </p>
        </div>

        <div className="lg:col-span-6">
          <SectionHeading
            eyebrow="Featured brands"
            title={
              <>
                Houses that <em className="text-primary">cast</em> here.
              </>
            }
            intro="Fashion, beauty and jewellery brands use DREAMARTZ to post castings, review portfolios and book talent directly."
          />
          <ul className="mt-12 grid grid-cols-2 gap-px bg-border sm:grid-cols-3">
            {SAMPLE_BRANDS.map((b) => (
              <li
                key={b.name}
                className="group flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-background p-4 text-center transition-colors duration-500 hover:bg-card"
              >
                <span className={`text-lg text-foreground/85 transition-colors group-hover:text-primary md:text-xl ${b.style}`}>
                  {b.name}
                </span>
                <span className="eyebrow text-[0.55rem] text-muted-foreground">{b.category}</span>
              </li>
            ))}
          </ul>
          <Button asChild variant="couture" size="xl" className="mt-10">
            <Link to="/join">Join as a brand</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function CreativeProfessionals() {
  return (
    <section className="section-ivory py-24 md:py-36">
      <div className="container-luxe">
        <SectionHeading
          align="center"
          eyebrow="Creative professionals"
          title={
            <>
              The artists <em>behind every frame.</em>
            </>
          }
          intro="Photographers, makeup artists and stylists showcase their work, get hired for shoots and collaborate with talent and brands."
        />
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {CREATIVES.map((c) => (
            <Link to="/discover" key={c.role} className="group relative block aspect-[3/4] overflow-hidden bg-ink text-ivory">
              <img
                src={c.image}
                alt={c.role}
                loading="lazy"
                width={768}
                height={1024}
                className="absolute inset-0 size-full object-cover transition-transform duration-1000 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                <p className="eyebrow text-[0.6rem] text-gold">{c.count}</p>
                <h3 className="mt-3 flex items-center justify-between text-3xl md:text-4xl">
                  {c.role}
                  <ArrowUpRight className="size-6 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" strokeWidth={1} />
                </h3>
                <p className="mt-2 text-xs text-ivory/60">Featured: {c.sample}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Create your profile", body: "Choose your account — model, brand, agency or creative — and build a portfolio with photos and video." },
  { title: "Get verified", body: "Our team reviews profiles so everyone can connect with confidence." },
  { title: "Discover & connect", body: "Brands post castings and search talent. Talent and creatives apply and message directly." },
  { title: "Get booked", body: "Land campaigns, runways and shoots — and grow a career that travels the world." },
];

function HowItWorks() {
  return (
    <section className="container-luxe py-24 md:py-36">
      <SectionHeading
        align="center"
        eyebrow="How it works"
        title={
          <>
            From profile to <em className="text-primary">booking.</em>
          </>
        }
      />
      <p className="mx-auto mt-6 max-w-xl text-center text-muted-foreground">
        One simple journey for talent, brands, agencies and creative professionals.
      </p>
      <div className="mt-20 grid gap-12 sm:grid-cols-2 md:gap-8 lg:grid-cols-4">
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

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Briefcase, Building2, Camera, Sparkles } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";

export const Route = createFileRoute("/join")({
  head: () => ({
    meta: [
      { title: "Join DREAMARTZ — Create Your Profile" },
      { name: "description", content: "Join DREAMARTZ as a model, brand, agency or creative professional. Free to join." },
      { property: "og:title", content: "Join DREAMARTZ — Create Your Profile" },
      { property: "og:description", content: "Create your profile as a model, brand, agency or creative professional." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JoinPage,
});

const ACCOUNTS = [
  { icon: Sparkles, title: "Model", body: "Build your portfolio, get verified and apply to castings." },
  { icon: Briefcase, title: "Brand", body: "Post castings and discover faces for your campaigns." },
  { icon: Building2, title: "Agency", body: "Manage your roster and scout new talent nationwide." },
  { icon: Camera, title: "Creative", body: "Photographers, makeup artists, stylists and more." },
];

function JoinPage() {
  return (
    <>
      <PageHero
        eyebrow="Join DREAMARTZ"
        title={
          <>
            Choose your <em className="text-gold-gradient">stage.</em>
          </>
        }
        intro="Select the account that fits you. Registration is opening soon — always free to join."
      />
      <section className="container-luxe py-16 md:py-24">
        <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
          {ACCOUNTS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="group flex min-h-80 flex-col bg-background p-8 transition-colors duration-500 hover:bg-card md:p-10">
              <Icon className="size-8 text-primary" strokeWidth={1} />
              <h2 className="mt-10 text-4xl">{title}</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{body}</p>
              <span className="eyebrow mt-auto flex items-center gap-2 pt-10 text-foreground/60 group-hover:text-primary">
                Opening soon <ArrowRight className="size-3.5" />
              </span>
            </div>
          ))}
        </div>
        <p className="mt-10 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </>
  );
}

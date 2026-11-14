import { Link } from "@tanstack/react-router";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="container-luxe grid gap-12 py-16 md:grid-cols-12 md:py-20">
        <div className="md:col-span-5">
          <Wordmark />
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
            The home of fashion talent. Connecting models, brands, agencies and creatives — starting in
            India, built for the world.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:col-span-7">
          <FooterCol title="Platform">
            <Link to="/discover">Discover talent</Link>
            <Link to="/castings">Casting calls</Link>
            <Link to="/join">Create a profile</Link>
          </FooterCol>
          <FooterCol title="Company">
            <Link to="/about">About</Link>
            <Link to="/about">Trust &amp; safety</Link>
            <Link to="/login">Sign in</Link>
          </FooterCol>
          <FooterCol title="Join as">
            <Link to="/join">Model</Link>
            <Link to="/join">Brand</Link>
            <Link to="/join">Agency</Link>
            <Link to="/join">Creative</Link>
          </FooterCol>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-luxe flex flex-col gap-3 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} DREAMARTZ. All rights reserved.</p>
          <p className="eyebrow text-[0.6rem]">Mumbai · Delhi · Bengaluru · The World</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="eyebrow mb-5 text-primary">{title}</h3>
      <div className="flex flex-col gap-3 text-sm text-foreground/75 [&_a:hover]:text-primary [&_a]:transition-colors">
        {children}
      </div>
    </div>
  );
}

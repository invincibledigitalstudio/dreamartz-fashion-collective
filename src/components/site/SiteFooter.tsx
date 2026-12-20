import { Link, useLocation } from "@tanstack/react-router";
import { Wordmark } from "./Wordmark";
import { Button } from "@/components/ui/button";
import { AppInstall } from "./AppInstall";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function SiteFooter() {
  const { pathname } = useLocation();
  const { session } = useAuth();
  async function deleteAccount() {
    if (!window.confirm("Permanently delete your DreamArtz account and associated profile data? This cannot be undone.")) return;
    const { error } = await supabase.functions.invoke("delete-account");
    if (error) { toast.error("Your account could not be deleted. Please try again."); return; }
    await supabase.auth.signOut();
    window.location.assign("/");
  }
  const memberArea = pathname.startsWith("/account") || pathname.startsWith("/model-profile") || pathname.startsWith("/guardian-dashboard") || pathname.startsWith("/chat") || pathname.startsWith("/casting-brief");
  const showJoinCallout = !memberArea;
  return (
    <footer className="border-t border-border bg-background">
      {showJoinCallout && <div className="container-luxe flex flex-col items-start justify-between gap-8 border-b border-border py-14 md:flex-row md:items-center">
        <h2 className="max-w-xl text-3xl leading-tight md:text-5xl">
          Your stage is <em className="text-gold-gradient">waiting.</em>
        </h2>
        <Button asChild variant="luxe" size="xl">
          <Link to="/join">Join DreamArtz</Link>
        </Button>
      </div>}

      <div className="container-luxe grid gap-12 py-16 md:grid-cols-12 md:py-20">
        <div className="md:col-span-4">
          <Wordmark />
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
            The international fashion and talent discovery platform — connecting models, brands, agencies and
            creative professionals. Starting in India, built for the world.
          </p>
          <AppInstall />
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4 md:col-span-8">
          <FooterCol title="Platform">
            <Link to="/">Home</Link>
            <Link to="/discover">Discover</Link>
            <Link to="/premium-models">Premium Models</Link>
            <Link to="/chat">Chat</Link>
            <Link to="/castings">Castings</Link>
            {memberArea ? <Link to="/account">My Account</Link> : <>
              <Link to="/join">Join</Link>
              <Link to="/login">Sign in</Link>
            </>}
          </FooterCol>
          {!memberArea && <FooterCol title="Join as">
            <Link to="/join">Model</Link>
            <Link to="/join">Brand</Link>
            <Link to="/join">Agency</Link>
            <Link to="/join">Creative</Link>
          </FooterCol>}
          <FooterCol title="Company">
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
          </FooterCol>
          <FooterCol title="Legal">
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms</Link>
          </FooterCol>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-luxe flex flex-col gap-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} DreamArtz. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            <Link to="/" className="hover:text-primary">Home</Link>
            <Link to="/about" className="hover:text-primary">About</Link>
            <Link to="/contact" className="hover:text-primary">Contact</Link>
            <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-primary">Terms</Link>
            {session && <button type="button" onClick={() => void deleteAccount()} className="text-left text-muted-foreground/70 transition-colors hover:text-destructive">Delete account</button>}
          </nav>
          <p className="eyebrow text-[0.6rem]">India · International</p>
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

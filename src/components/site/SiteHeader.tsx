import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Wordmark } from "./Wordmark";
import { cn } from "@/lib/utils";
import { useAuth, useSignOut } from "@/hooks/use-auth";

const NAV = [
  { to: "/discover", label: "Discover" },
  { to: "/premium-models", label: "Premium Models" },
  { to: "/castings", label: "Castings" },
  { to: "/about", label: "About" },
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const { session, ready } = useAuth();
  const signOut = useSignOut();
  const adminLinkVisible = Boolean(session);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled ? "border-b border-border bg-background/85 backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="container-luxe flex h-16 items-center justify-between md:h-20">
        <Wordmark />

        <nav className="hidden items-center gap-6 xl:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-xs uppercase tracking-[0.1em] text-foreground/75 transition-colors hover:text-primary"
              activeProps={{ className: "text-primary" }}
            >
              {item.label}
            </Link>
          ))}
          {adminLinkVisible && (
            <Link to="/admin" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.1em] text-primary transition-colors hover:text-foreground">
              <ShieldCheck className="size-4" /> Admin
            </Link>
          )}
        </nav>

        <div className={cn("hidden items-center gap-3 transition-opacity xl:flex", !ready && "opacity-0")}>
          {session ? (
            <>
              <Button variant="quiet" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
              <Button asChild variant="luxe" size="lg">
                <Link to="/account">My account</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="quiet" size="sm">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild variant="luxe" size="lg">
                <Link to="/join">Join</Link>
              </Button>
            </>
          )}
        </div>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="quiet" size="icon" className="text-foreground xl:hidden" aria-label="Open menu">
              <Menu className="size-6" strokeWidth={1.25} />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full overflow-y-auto border-border bg-background sm:max-w-sm">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="flex min-h-full flex-col px-6 pb-10 pt-12">
              <nav className="flex flex-col gap-5" aria-label="Mobile">
                {NAV.map((item) => (
                  <SheetClose asChild key={item.to}>
                    <Link to={item.to} className="font-display text-3xl transition-colors hover:text-primary">
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
                {adminLinkVisible && (
                  <SheetClose asChild>
                    <Link to="/admin" className="inline-flex items-center gap-3 font-display text-3xl text-primary transition-colors hover:text-foreground">
                      <ShieldCheck className="size-6" /> Admin
                    </Link>
                  </SheetClose>
                )}
              </nav>
              <div className="gold-rule my-10" />
              <div className="mt-auto flex flex-col gap-3">
                {session ? (
                  <>
                    <SheetClose asChild>
                      <Button asChild variant="luxe" size="xl">
                        <Link to="/account">My account</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="couture" size="xl" onClick={() => void signOut()}>
                        Sign out
                      </Button>
                    </SheetClose>
                  </>
                ) : (
                  <>
                    <SheetClose asChild>
                      <Button asChild variant="luxe" size="xl">
                        <Link to="/join">Join DREAMARTZ</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button asChild variant="couture" size="xl">
                        <Link to="/login">Sign in</Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
    {session && (
      <Link
        to="/chat"
        aria-label="Open chat"
        title="Chat"
        className="fixed bottom-6 right-6 z-[60] flex size-14 items-center justify-center rounded-full border border-primary/60 bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <MessageCircle className="size-6" strokeWidth={1.8} />
      </Link>
    )}
    </>
  );
}

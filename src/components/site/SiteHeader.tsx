import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, MessageCircle, ShieldCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Wordmark } from "./Wordmark";
import { cn } from "@/lib/utils";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/discover", label: "Discover Talent" },
  { to: "/castings", label: "Castings" },
  { to: "/premium", label: "Premium" },
  { to: "/about", label: "About" },
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const { session, ready } = useAuth();
  const signOut = useSignOut();
  const adminAccess = useQuery({
    queryKey: ["site-header-admin-access", session?.user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_admin_permission", { _permission: "access_admin" });
      if (error) return false;
      return data === true;
    },
    enabled: ready && !!session,
    retry: false,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled ? "border-b border-border bg-background/85 backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="container-luxe flex h-16 items-center justify-between md:h-20">
        <Wordmark />

        <nav className="hidden items-center gap-10 md:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="eyebrow text-foreground/75 transition-colors hover:text-primary"
              activeProps={{ className: "text-primary" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={cn("hidden items-center gap-4 transition-opacity md:flex", !ready && "opacity-0")}>
          {session ? (
            <>
              <Button asChild variant="quiet" size="sm"><Link to="/inbox"><MessageCircle className="mr-2 size-4" />Messages</Link></Button>
              {adminAccess.data === true && <Button asChild variant="quiet" size="sm"><Link to="/admin"><ShieldCheck className="mr-2 size-4" />Admin</Link></Button>}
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
            <button className="p-2 text-foreground md:hidden" aria-label="Open menu">
              <Menu className="size-6" strokeWidth={1.25} />
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full border-border bg-background sm:max-w-sm">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="flex h-full flex-col px-6 pb-10 pt-16">
              <nav className="flex flex-col gap-6" aria-label="Mobile">
                {NAV.map((item) => (
                  <SheetClose asChild key={item.to}>
                    <Link to={item.to} className="font-display text-4xl transition-colors hover:text-primary">
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="gold-rule my-10" />
              <div className="mt-auto flex flex-col gap-3">
                {session ? (
                  <>
                    <SheetClose asChild>
                      <Button asChild variant="couture" size="xl">
                        <Link to="/inbox"><MessageCircle className="mr-2 size-4" />Messages</Link>
                      </Button>
                    </SheetClose>
                    {adminAccess.data === true && (
                      <SheetClose asChild>
                        <Button asChild variant="couture" size="xl">
                          <Link to="/admin"><ShieldCheck className="mr-2 size-4" />Admin Dashboard</Link>
                        </Button>
                      </SheetClose>
                    )}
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
  );
}

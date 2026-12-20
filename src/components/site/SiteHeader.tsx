import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Camera,
  Crown,
  Info,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
  Baby,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark } from "./Wordmark";
import { cn } from "@/lib/utils";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { MessageNotificationControl } from "./MessageNotificationControl";

const NAV = [
  { to: "/discover", label: "Discover", icon: Users },
  { to: "/child-artists", label: "Child Artists", icon: Baby },
  { to: "/premium-models", label: "Premium", icon: Crown },
  { to: "/castings", label: "Castings", icon: Camera },
  { to: "/explore", label: "Editorial", icon: BookOpen },
  { to: "/about", label: "About", icon: Info },
  { to: "/chat", label: "Chat", icon: MessageCircle },
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const { session, ready } = useAuth();
  const signOut = useSignOut();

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
          "sticky inset-x-0 top-0 z-50 border-b transition-all duration-300",
          scrolled
            ? "border-border bg-background/95 shadow-lg shadow-black/10 backdrop-blur-xl"
            : "border-border/70 bg-background/90 backdrop-blur-lg",
        )}
      >
        <div className="container-luxe">
          <div className="flex min-h-16 items-center justify-between gap-3 md:min-h-[4.5rem]">
            <Wordmark />

            <div className={cn("flex shrink-0 items-center gap-2 transition-opacity sm:gap-3", !ready && "opacity-0")}>
              {session ? (
                <>
                  <Link
                    to="/admin"
                    aria-label="Admin Panel"
                    title="Admin Panel"
                    className="inline-flex items-center gap-1.5 rounded-sm px-2 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                  >
                    <ShieldCheck className="size-4" />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                  <MessageNotificationControl userId={session.user.id} />
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => void signOut()}
                    aria-label="Sign out"
                    title="Sign out"
                    className="inline-flex"
                  >
                    <LogOut className="size-4 sm:hidden" />
                    <span className="hidden sm:inline">Sign out</span>
                  </Button>
                  <Button asChild variant="luxe" size="sm">
                    <Link to="/account">My Account</Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="quiet" size="sm">
                    <Link to="/login">Sign in</Link>
                  </Button>
                  <Button asChild variant="luxe" size="sm">
                    <Link to="/join">Join</Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          <nav
            className="grid grid-cols-4 gap-1 border-t border-border/70 py-2 sm:grid-cols-7 sm:gap-2"
            aria-label="Main navigation"
          >
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: true }}
                  className="group flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-sm px-1 py-1.5 text-center text-[10px] font-medium uppercase tracking-[0.04em] text-foreground/70 transition-colors hover:bg-primary/10 hover:text-primary sm:min-h-11 sm:flex-row sm:gap-2 sm:px-2 sm:text-[11px] sm:tracking-[0.06em]"
                  activeProps={{ className: "bg-primary/10 text-primary" }}
                >
                  <Icon className="size-4 shrink-0 sm:size-4" strokeWidth={1.7} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <Link
        to={session ? "/chat" : "/login"}
        aria-label={session ? "Open chat" : "Sign in to chat"}
        title={session ? "Chat" : "Sign in to chat"}
        className="fixed bottom-6 right-6 z-[60] flex size-14 items-center justify-center rounded-full border border-primary/60 bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <MessageCircle className="size-6" strokeWidth={1.8} />
      </Link>
    </>
  );
}

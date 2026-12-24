import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/hooks/use-auth";
import touchIcon from "@/assets/dreamartz-icon-180.png.asset.json";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-8xl text-gold-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route, / included, sets its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DreamArtz — Fashion & Talent Discovery" },
      { name: "description", content: "DreamArtz connects models, brands, agencies and fashion creatives." },
      { name: "author", content: "DreamArtz" },
      { name: "google-site-verification", content: "Esr-ZYYMD-AAem8UjLvnd2QjaDdyEOzOr0CdJWqV_iY" },
      { name: "theme-color", content: "#101010" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black" },
      { name: "apple-mobile-web-app-title", content: "DreamArtz" },
      { property: "og:title", content: "DreamArtz — Fashion & Talent Discovery" },
      { property: "og:description", content: "DreamArtz connects models, brands, agencies and fashion creatives." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: touchIcon.url, sizes: "180x180" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Jost:wght@300;400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    const recordVisit = async () => {
      try {
        const db = supabase as unknown as SupabaseClient;
        const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
        const { data: { user } } = await db.auth.getUser();
        if (cancelled) return;

        if (user) {
          const { data: isAdmin, error: permissionError } = await db.rpc("has_admin_permission", {
            _permission: "access_admin",
          });
          if (cancelled) return;
          if (!permissionError && isAdmin === true) {
            const recordedKey = `dreamartz_admin_visit_recorded_${today}_${user.id}`;
            if (window.localStorage.getItem(recordedKey) !== "1") {
              const { error } = await db.rpc("record_admin_website_visit");
              if (!error) window.localStorage.setItem(recordedKey, "1");
            }
            return;
          }
        }

        const visitorKey = "dreamartz_visitor_id";
        let visitorId = window.localStorage.getItem(visitorKey);
        if (!visitorId) {
          visitorId = window.crypto?.randomUUID?.() ?? "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
          });
          window.localStorage.setItem(visitorKey, visitorId);
        }

        const recordedKey = `dreamartz_visit_recorded_${today}`;
        if (window.localStorage.getItem(recordedKey) !== "1") {
          const { error } = await db.rpc("record_website_visit", { _visitor_id: visitorId });
          if (!error) window.localStorage.setItem(recordedKey, "1");
        }
      } catch {
        // Visit tracking is optional and must never interrupt the website.
      }
    };

    void recordVisit();
    return () => { cancelled = true; };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AuthProvider>
        <div role="status" aria-label="DreamArtz Christmas and New Year greetings" className="relative z-40 overflow-hidden border-b-2 border-amber-300/60 bg-gradient-to-r from-zinc-950 via-rose-950 to-zinc-950 px-4 py-5 text-center shadow-lg shadow-amber-950/30 sm:py-6">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent motion-safe:animate-pulse" />
          <p className="relative mb-1 text-xs font-semibold uppercase tracking-[0.28em] text-amber-300 sm:text-sm">✨ DreamArtz Holiday Greetings ✨</p>
          <div className="relative flex items-center justify-center gap-2 sm:gap-4">
            <span aria-hidden="true" className="text-xl motion-safe:animate-bounce sm:text-2xl">🎄</span>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-wide text-amber-100 drop-shadow-[0_0_12px_rgba(251,191,36,0.35)] sm:text-3xl md:text-4xl">MERRY CHRISTMAS</h2>
            <span aria-hidden="true" className="text-xl motion-safe:animate-bounce sm:text-2xl">✨</span>
          </div>
          <h3 className="relative mt-1 text-xl font-extrabold tracking-wide text-white sm:text-2xl md:text-3xl">HAPPY NEW YEAR 2027!</h3>
          <p className="relative mx-auto mt-2 max-w-4xl text-sm leading-relaxed text-amber-50/95 sm:text-base">Wishing every model, artist, photographer, stylist and creative confidence, inspiring collaborations, exciting opportunities and a year full of success.</p>
        </div><SiteHeader />
        <main>
          <Outlet />
        </main>
        <SiteFooter />
        <Toaster position="top-center" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

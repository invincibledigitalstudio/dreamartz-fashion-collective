import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { AuthField } from "@/components/site/AuthField";
import { GoogleButton, OrDivider, POST_AUTH_KEY } from "@/components/site/GoogleButton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { emailSchema, firstError, type FieldErrors, safeRedirect, signInSchema } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign In — DREAMARTZ" },
      { name: "description", content: "Sign in to your DREAMARTZ account." },
      { property: "og:title", content: "Sign In — DREAMARTZ" },
      { property: "og:description", content: "Sign in to your DREAMARTZ account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { session, ready } = useAuth();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const target = safeRedirect(search.redirect);

  // Signed in (password, Google return, or email confirmation link) → go to the intended page.
  useEffect(() => {
    if (!ready || !session) return;
    const stored = sessionStorage.getItem(POST_AUTH_KEY);
    sessionStorage.removeItem(POST_AUTH_KEY);
    void navigate({ href: search.redirect ? target : safeRedirect(stored), replace: true });
  }, [ready, session, navigate, search.redirect, target]);

  async function handleSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const form = new FormData(e.currentTarget);
    const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) return setErrors(firstError(parsed.error));
    setErrors({});
    if (parsed.data.email.trim().toLowerCase() === "nitinkmr69@gmail.com") {
      setMessage("The Super Admin account now uses email-code sign-in. Please use the Administrator sign-in page.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setBusy(false);
    if (error) {
      setMessage(
        error.message.toLowerCase().includes("not confirmed")
          ? "Please confirm your email first — check your inbox for the link we sent."
          : "That email and password don't match. Please try again.",
      );
    }
  }

  async function handleForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(new FormData(e.currentTarget).get("email"));
    if (!parsed.success) return setErrors({ email: parsed.error.issues[0]?.message ?? "Enter a valid email address" });
    setErrors({});
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setMessage("If an account exists for that email, a reset link is on its way.");
  }

  return (
    <section className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-ink" aria-hidden />
        <div className="absolute inset-12 border border-primary/30" aria-hidden />
        <p className="absolute left-12 top-12 p-6 font-display text-2xl tracking-[0.3em] text-primary">DREAMARTZ</p>
        <p className="absolute bottom-12 left-12 max-w-sm font-display text-4xl leading-tight">
          “Every great career starts with being <em className="text-gold-gradient">seen.</em>”
        </p>
      </div>
      <div className="flex items-center px-6 pb-16 pt-28 md:px-16">
        <div className="mx-auto w-full max-w-sm">
          {mode === "signin" ? (
            <>
              <p className="eyebrow text-primary">Welcome back</p>
              <h1 className="mt-4 text-5xl">Sign in</h1>
              <div className="mt-10">
                <GoogleButton label="Sign in with Google" redirectTo={target} />
              </div>
              <OrDivider />
              <form onSubmit={handleSignIn} noValidate>
                <div className="space-y-8">
                  <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" error={errors.email} />
                  <AuthField
                    id="password"
                    name="password"
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    error={errors.password}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setMessage(null);
                    setErrors({});
                  }}
                  className="mt-4 text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Forgot password?
                </button>
                <Button type="submit" variant="luxe" size="xl" className="mt-10 w-full" disabled={busy}>
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
              </form>
              <p className="mt-6 text-xs text-muted-foreground">Super Admin? <Link to="/admin-login" className="text-primary underline">Sign in with an email code</Link></p>
            </>
          ) : (
            <form onSubmit={handleForgot} noValidate>
              <p className="eyebrow text-primary">Reset password</p>
              <h1 className="mt-4 text-5xl">Forgot it?</h1>
              <p className="mt-4 text-sm text-muted-foreground">
                Enter your email and we'll send you a link to choose a new password.
              </p>
              <div className="mt-10">
                <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" error={errors.email} />
              </div>
              <Button type="submit" variant="luxe" size="xl" className="mt-10 w-full" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setMessage(null);
                }}
                className="mt-6 text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                Back to sign in
              </button>
            </form>
          )}
          {message && (
            <p role="status" className="mt-6 border border-primary/40 p-4 text-sm text-foreground/80">
              {message}
            </p>
          )}
          <p className="mt-8 text-sm text-muted-foreground">
            New to DREAMARTZ?{" "}
            <Link to="/join" className="text-primary underline-offset-4 hover:underline">
              Create a profile
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { AuthField } from "@/components/site/AuthField";
import { POST_AUTH_KEY } from "@/components/site/GoogleButton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { emailSchema, firstError, type FieldErrors, safeRedirect, signInSchema } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign In — DreamArtz" },
      { name: "description", content: "Sign in to your DreamArtz account." },
      { property: "og:title", content: "Sign In — DreamArtz" },
      { property: "og:description", content: "Sign in to your DreamArtz account." },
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

  // After sign-in, take members straight to the correct profile area.
  // Explicit deep links are preserved; otherwise use the account-type destination.
  useEffect(() => {
    if (!ready || !session) return;
    let cancelled = false;
    const go = async () => {
      const stored = sessionStorage.getItem(POST_AUTH_KEY);
      sessionStorage.removeItem(POST_AUTH_KEY);
      if (search.redirect || stored) {
        if (!cancelled) await navigate({ href: search.redirect ? target : safeRedirect(stored), replace: true });
        return;
      }
      const { data } = await supabase.from("profiles").select("account_type").eq("id", session.user.id).maybeSingle();
      const destination = data?.account_type === "model"
        ? "/model-profile"
        : data?.account_type === "guardian"
          ? "/guardian-dashboard"
          : "/account";
      if (!cancelled) await navigate({ href: destination, replace: true });
    };
    void go();
    return () => { cancelled = true; };
  }, [ready, session, navigate, search.redirect, target]);

  async function handleSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const form = new FormData(e.currentTarget);
    const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) return setErrors(firstError(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      if (error) {
        const code = (error as { code?: string }).code;
        const detail = error.message.toLowerCase();
        if (code === "email_not_confirmed" || detail.includes("email not confirmed") || detail.includes("not confirmed")) {
          setMessage("Your email is not confirmed yet. Open the latest confirmation email from DreamArtz, or return to registration to request another link.");
        } else if (code === "invalid_credentials" || detail.includes("invalid login credentials")) {
          setMessage("The email address or password is incorrect. Check your details, or use “Forgot password?” to create a new password.");
        } else if (error.status === 429) {
          setMessage("There have been too many sign-in attempts. Please wait a little and try again.");
        } else {
          setMessage("We couldn't sign you in right now. Please try again in a moment.");
        }
      }
    } catch {
      setMessage("We couldn't connect to DreamArtz. Please check your internet connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(new FormData(e.currentTarget).get("email"));
    if (!parsed.success) return setErrors({ email: parsed.error.issues[0]?.message ?? "Enter a valid email address" });
    setErrors({});
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setMessage(error
        ? "We couldn't request a password-reset email right now. Please wait a moment and try again."
        : "If an account exists for that email, a reset link is on its way.");
    } catch {
      setMessage("We couldn't connect to DreamArtz. Please check your internet connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-ink" aria-hidden />
        <div className="absolute inset-12 border border-primary/30" aria-hidden />
        <p className="absolute left-12 top-12 p-6 font-display text-2xl tracking-[0.3em] text-primary">DreamArtz</p>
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
              <p className="mt-6 text-xs text-muted-foreground">Administrator? <Link to="/admin-login" className="text-primary underline">Sign in here</Link></p>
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
            New to DreamArtz?{" "}
            <Link to="/join" className="text-primary underline-offset-4 hover:underline">
              Create a profile
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";
import { passwordSchema } from "@/lib/auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a New Password — DreamArtz" },
      { name: "description", content: "Set a new password for your DreamArtz account." },
      { property: "og:title", content: "Choose a New Password — DreamArtz" },
      { property: "og:description", content: "Set a new password for your DreamArtz account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [canReset, setCanReset] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setCanReset(true);
    });
    void supabase.auth.getSession().then(({ data: { session } }) => setCanReset(fromLink || !!session));
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Choose a stronger password");
    if (password !== form.get("confirm")) return setError("The two passwords don't match");
    setError(null);
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) return setError("We couldn't update your password. Please request a new reset link.");
    void navigate({ to: "/account", replace: true });
  }

  return (
    <section className="flex min-h-[100svh] items-center px-6 pb-16 pt-28">
      <div className="mx-auto w-full max-w-sm">
        <p className="eyebrow text-primary">Reset password</p>
        <h1 className="mt-4 text-5xl">New password</h1>
        {canReset === false ? (
          <p className="mt-8 text-sm text-muted-foreground">
            This reset link has expired or was already used.{" "}
            <Link to="/login" className="text-primary underline-offset-4 hover:underline">
              Request a new one
            </Link>
            .
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-10">
            <div className="space-y-8">
              <AuthField id="password" name="password" label="New password" type="password" autoComplete="new-password" />
              <AuthField id="confirm" name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
            </div>
            <p className="mt-4 text-xs text-muted-foreground">At least 8 characters, with a letter and a number.</p>
            {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
            <Button type="submit" variant="luxe" size="xl" className="mt-10 w-full" disabled={busy || !canReset}>
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

const SUPER_ADMIN_EMAIL = "nitinkmr69@gmail.com";

export const Route = createFileRoute("/admin-login")({
  head: () => ({ meta: [
    { title: "Administrator Sign In — DreamArtz" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "description", content: "Secure DreamArtz administrator sign in." },
    { property: "og:title", content: "Administrator Sign In — DreamArtz" },
    { property: "og:description", content: "Secure DreamArtz administrator sign in." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(SUPER_ADMIN_EMAIL);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function signInAdmin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      setBusy(false);
      setMessage("The email or password is incorrect. Please try again.");
      return;
    }

    const { data, error: permissionError } = await db.rpc("has_admin_permission", {
      _permission: "access_admin",
    });

    if (permissionError || data !== true) {
      await supabase.auth.signOut();
      setBusy(false);
      setMessage("This account does not have administrator access. Please contact the Super Admin.");
      return;
    }

    await navigate({ href: "/admin", replace: true });
  }

  return (
    <section className="container-luxe flex min-h-[75vh] items-center justify-center pb-24 pt-32 md:pt-40">
      <div className="w-full max-w-lg border border-border bg-card p-6 md:p-9">
        <p className="eyebrow text-primary">DreamArtz control room</p>
        <h1 className="mt-4 font-display text-4xl md:text-5xl">Administrator <em className="text-gold-gradient">sign in.</em></h1>
        <p className="mt-4 text-sm text-muted-foreground">Sign in with your authorised administrator email and password.</p>
        <form onSubmit={signInAdmin} autoComplete="off" className="mt-7 space-y-5">
          <label className="block text-sm">Administrator email
            <input type="email" name="admin-email" required autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full border border-border bg-background px-3 text-sm" />
          </label>
          <label className="block text-sm">Password
            <input type="password" name="admin-password-entry" required autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full border border-border bg-background px-3 text-sm" />
          </label>
          <Button type="submit" variant="luxe" size="xl" className="w-full" disabled={busy || !email.trim() || !password}>{busy ? "Signing in…" : "Sign in"}</Button>
        </form>
        {message && <p role="status" className="mt-5 border border-border p-4 text-sm text-muted-foreground">{message}</p>}
        <p className="mt-8 text-xs text-muted-foreground"><Link to="/" className="text-primary underline">Return to DreamArtz</Link></p>
      </div>
    </section>
  );
}

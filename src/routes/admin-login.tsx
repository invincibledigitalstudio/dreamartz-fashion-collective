import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const SUPER_ADMIN_EMAIL = "nitinkmr69@gmail.com";

export const Route = createFileRoute("/admin-login")({
  head: () => [
    { title: "Administrator Sign In — DREAMARTZ" },
    { name: "robots", content: "noindex, nofollow" },
  ],
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const [method, setMethod] = useState<"otp" | "password">("otp");
  const [email, setEmail] = useState(SUPER_ADMIN_EMAIL);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function confirmAdministrator() {
    const { data, error } = await supabase.rpc("has_admin_permission", {
      _permission: "access_admin",
    });
    if (error || data !== true) {
      await supabase.auth.signOut();
      throw new Error("This account does not have administrator access. Please contact the Super Admin.");
    }
    await navigate({ href: "/admin", replace: true });
  }

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const normalized = email.trim().toLowerCase();
    if (normalized !== SUPER_ADMIN_EMAIL) {
      setBusy(false);
      setMessage("Email-code sign-in is reserved for the Super Admin account.");
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: { shouldCreateUser: false },
    });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setSent(true);
    setMessage("A six-digit sign-in code has been sent to the Super Admin email address. Check your inbox and spam folder.");
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setMessage("Enter the six-digit code from your email.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code,
      type: "email",
    });
    if (error) {
      setBusy(false);
      setMessage(error.message);
      return;
    }
    const { error: cleanupError } = await supabase.functions.invoke("remove-super-admin-totp");
    if (cleanupError) {
      setBusy(false);
      setMessage("Email verification succeeded, but the old authenticator could not yet be removed: " + cleanupError.message);
      return;
    }
    try {
      await confirmAdministrator();
    } catch (error) {
      setBusy(false);
      setMessage(error instanceof Error ? error.message : "Administrator verification failed.");
    }
  }

  async function signInAdmin(event: FormEvent) {
    event.preventDefault();
    if (email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
      setMessage("The Super Admin account must use email-code sign-in.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      setBusy(false);
      setMessage("The email or password is incorrect.");
      return;
    }
    try {
      await confirmAdministrator();
    } catch (error) {
      setBusy(false);
      setMessage(error instanceof Error ? error.message : "Administrator verification failed.");
    }
  }

  return (
    <section className="container-luxe flex min-h-[75vh] items-center justify-center pb-24 pt-32 md:pt-40">
      <div className="w-full max-w-lg border border-border bg-card p-6 md:p-9">
        <p className="eyebrow text-primary">DREAMARTZ control room</p>
        <h1 className="mt-4 font-display text-4xl md:text-5xl">Administrator <em className="text-gold-gradient">sign in.</em></h1>
        <p className="mt-4 text-sm text-muted-foreground">Super Admin access uses a six-digit email code. Other authorised administrators sign in with their assigned email and password.</p>
        <div className="mt-8 flex gap-2 border-b border-border pb-3">
          <button type="button" onClick={() => { setMethod("otp"); setSent(false); setMessage(""); }} className={`px-3 py-2 text-xs uppercase tracking-wider ${method === "otp" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>Super Admin · Email code</button>
          <button type="button" onClick={() => { setMethod("password"); setSent(false); setMessage(""); }} className={`px-3 py-2 text-xs uppercase tracking-wider ${method === "password" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>Administrator · Password</button>
        </div>
        {method === "otp" ? (
          <form onSubmit={sent ? verifyCode : sendCode} className="mt-7 space-y-5">
            <label className="block text-sm">Super Admin email
              <input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full border border-border bg-background px-3 text-sm" />
            </label>
            {sent && <label className="block text-sm">Six-digit email code
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-2 h-12 w-full border border-border bg-background px-3 text-lg tracking-[0.35em]" />
            </label>}
            <Button type="submit" variant="luxe" size="xl" className="w-full" disabled={busy || (sent && code.length !== 6)}>{busy ? "Please wait…" : sent ? "Verify code and continue" : "Send six-digit code"}</Button>
            {sent && <button type="button" onClick={() => { setSent(false); setCode(""); setMessage(""); }} className="text-xs text-muted-foreground underline">Send a new code</button>}
          </form>
        ) : (
          <form onSubmit={signInAdmin} className="mt-7 space-y-5">
            <label className="block text-sm">Administrator email
              <input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full border border-border bg-background px-3 text-sm" />
            </label>
            <label className="block text-sm">Password
              <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full border border-border bg-background px-3 text-sm" />
            </label>
            <Button type="submit" variant="luxe" size="xl" className="w-full" disabled={busy || !email.trim() || !password}>{busy ? "Signing in…" : "Sign in"}</Button>
          </form>
        )}
        {message && <p role="status" className="mt-5 border border-border p-4 text-sm text-muted-foreground">{message}</p>}
        <p className="mt-8 text-xs text-muted-foreground"><Link to="/" className="text-primary underline">Return to DREAMARTZ</Link></p>
      </div>
    </section>
  );
}

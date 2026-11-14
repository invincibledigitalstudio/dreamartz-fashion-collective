import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import heroFemale from "@/assets/talent-female.jpg";

export const Route = createFileRoute("/login")({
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
  const [notice, setNotice] = useState(false);

  return (
    <section className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={heroFemale} alt="Model in an ivory blazer" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-fade-up" />
        <p className="absolute bottom-12 left-12 max-w-sm font-display text-4xl leading-tight">
          “Every great career starts with being <em className="text-gold-gradient">seen.</em>”
        </p>
      </div>
      <div className="flex items-center px-6 pb-16 pt-28 md:px-16">
        <form
          className="mx-auto w-full max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            setNotice(true);
          }}
        >
          <p className="eyebrow text-primary">Welcome back</p>
          <h1 className="mt-4 text-5xl">Sign in</h1>
          <div className="mt-12 space-y-8">
            <Field label="Email" type="email" />
            <Field label="Password" type="password" />
          </div>
          <Button type="submit" variant="luxe" size="xl" className="mt-12 w-full">
            Sign in
          </Button>
          {notice && (
            <p role="status" className="mt-6 border border-primary/40 p-4 text-sm text-foreground/80">
              Accounts are launching soon. We'll let you know when sign-in opens.
            </p>
          )}
          <p className="mt-8 text-sm text-muted-foreground">
            New to DREAMARTZ?{" "}
            <Link to="/join" className="text-primary underline-offset-4 hover:underline">
              Create a profile
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}

function Field({ label, type }: { label: string; type: string }) {
  return (
    <label className="block">
      <span className="eyebrow text-[0.6rem] text-muted-foreground">{label}</span>
      <input
        type={type}
        required
        className="mt-2 w-full border-b border-input bg-transparent pb-3 text-base focus:border-primary focus:outline-none"
      />
    </label>
  );
}

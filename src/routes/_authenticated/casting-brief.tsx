import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { createCastingBrief } from "@/lib/casting-brief.functions";
import { briefToText, roughDetailsSchema, type CastingBrief } from "@/lib/casting-brief";

const accountTypeQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId, "account_type"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("account_type").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data?.account_type ?? null;
    },
  });

export const Route = createFileRoute("/_authenticated/casting-brief")({
  head: () => ({
    meta: [
      { title: "AI Casting Brief Writer — DreamArtz" },
      { name: "description", content: "Turn rough casting notes into a polished, structured casting brief with AI." },
      { property: "og:title", content: "AI Casting Brief Writer — DreamArtz" },
      { property: "og:description", content: "Turn rough casting notes into a polished, structured casting brief with AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountTypeQuery(context.user.id)),
  component: CastingBriefPage,
});

const EXAMPLE =
  "need 2 female models + 1 male for our festive kurta lookbook, mumbai studio, early dec (2 days). age 20-30, 5'7+ for girls. comfortable with saree draping. 25k per day each, usage 1 yr digital + instagram. send digitals and insta handle by 25 nov";

function CastingBriefPage() {
  const { user } = Route.useRouteContext();
  const { data: accountType } = useSuspenseQuery(accountTypeQuery(user.id));
  const generate = useServerFn(createCastingBrief);
  const [details, setDetails] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [brief, setBrief] = useState<CastingBrief | null>(null);
  const [copied, setCopied] = useState(false);

  const mutation = useMutation({
    mutationFn: (text: string) => generate({ data: { details: text } }),
    onSuccess: (result) => {
      if (result.ok) {
        setBrief(result.brief);
        setCopied(false);
      } else toast.error(result.error);
    },
    onError: () => toast.error("Something went wrong writing your brief. Please try again."),
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = roughDetailsSchema.safeParse({ details });
    if (!parsed.success) return setInputError(parsed.error.issues[0]?.message ?? "Add more detail");
    setInputError(null);
    mutation.mutate(parsed.data.details);
  }

  async function copyBrief() {
    if (!brief) return;
    await navigator.clipboard.writeText(briefToText(brief));
    setCopied(true);
    toast.success("Brief copied");
  }

  if (accountType !== "brand") {
    return (
      <section className="container-luxe pb-24 pt-32 md:pt-44">
        <p className="eyebrow text-primary">Casting brief writer</p>
        <h1 className="mt-6 max-w-3xl text-5xl md:text-6xl">For brand accounts</h1>
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted-foreground">
          This tool helps brands write casting calls. If you represent a brand, set your account type to Brand on your
          account page.
        </p>
        <Button asChild variant="couture" size="lg" className="mt-8">
          <Link to="/account">Go to your account</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Casting brief writer</p>
      <h1 className="mt-6 max-w-4xl text-5xl leading-[1] md:text-7xl">
        Rough notes in. <em className="text-gold-gradient">Polished brief</em> out.
      </h1>
      <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
        Jot down what you need — roles, looks, dates, fees, usage. Our AI shapes it into a clear, structured casting brief
        and flags anything missing.
      </p>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={handleSubmit} noValidate className="lg:sticky lg:top-28 lg:self-start">
          <label htmlFor="details" className="eyebrow text-[0.6rem] text-muted-foreground">
            Your rough casting details
          </label>
          <textarea
            id="details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={12}
            maxLength={4000}
            placeholder={EXAMPLE}
            aria-invalid={inputError ? true : undefined}
            className="mt-3 w-full resize-y border border-input bg-card p-4 text-sm leading-relaxed placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <button type="button" onClick={() => setDetails(EXAMPLE)} className="underline-offset-4 hover:text-primary hover:underline">
              Use an example
            </button>
            <span>{details.length.toLocaleString()} / 4,000</span>
          </div>
          {inputError && <p className="mt-2 text-xs text-destructive">{inputError}</p>}
          <Button type="submit" variant="luxe" size="xl" className="mt-8 w-full" disabled={mutation.isPending}>
            <Sparkles />
            {mutation.isPending ? "Writing your brief…" : brief ? "Rewrite brief" : "Write my brief"}
          </Button>
          <p className="mt-4 text-xs text-muted-foreground">AI can make mistakes — review the brief before you share it.</p>
        </form>

        <div aria-live="polite">
          {mutation.isPending && !brief ? (
            <div className="flex min-h-96 items-center justify-center border border-border p-10 text-center">
              <p className="eyebrow animate-pulse text-primary">Composing your brief…</p>
            </div>
          ) : brief ? (
            <BriefView brief={brief} onCopy={copyBrief} copied={copied} dimmed={mutation.isPending} />
          ) : (
            <div className="flex min-h-96 items-center justify-center border border-dashed border-border p-10 text-center">
              <p className="max-w-xs text-sm text-muted-foreground">Your polished casting brief will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function BriefView({
  brief,
  onCopy,
  copied,
  dimmed,
}: {
  brief: CastingBrief;
  onCopy: () => void;
  copied: boolean;
  dimmed: boolean;
}) {
  const facts = [
    ["Project", brief.project_type],
    ["Brand", brief.brand_name],
    ["Location", brief.location],
    ["Shoot dates", brief.shoot_dates],
    ["Apply by", brief.application_deadline],
    ["Compensation", brief.compensation],
    ["Usage", brief.usage_rights],
  ] as const;

  return (
    <article className={`border border-border bg-card p-8 transition-opacity md:p-12 ${dimmed ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-6">
        <p className="eyebrow text-primary">Casting call</p>
        <Button type="button" variant="quiet" size="sm" onClick={onCopy}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <h2 className="mt-4 text-4xl leading-tight md:text-5xl">{brief.title}</h2>
      <p className="mt-6 text-sm leading-relaxed text-foreground/80 md:text-base">{brief.summary}</p>

      <dl className="mt-10 grid gap-px bg-border sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-card py-4 sm:pr-6">
            <dt className="eyebrow text-[0.6rem] text-muted-foreground">{label}</dt>
            <dd className={`mt-1 text-sm ${value ? "" : "text-muted-foreground/60 italic"}`}>{value ?? "Not specified"}</dd>
          </div>
        ))}
      </dl>

      <h3 className="eyebrow mt-12 text-primary">Roles</h3>
      <ul className="mt-4 space-y-6">
        {brief.roles.map((role, i) => (
          <li key={i} className="border-l border-primary/50 pl-5">
            <p className="font-display text-2xl">{role.title}</p>
            {(role.gender || role.age_range) && (
              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {[role.gender, role.age_range].filter(Boolean).join(" · ")}
              </p>
            )}
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">{role.look}</p>
            {role.requirements.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/80 marker:text-primary">
                {role.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {brief.application_requirements.length > 0 && (
        <>
          <h3 className="eyebrow mt-12 text-primary">How to apply</h3>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-foreground/80 marker:text-primary">
            {brief.application_requirements.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      )}

      {brief.notes_for_talent && (
        <p className="mt-10 border-t border-border pt-6 text-sm italic leading-relaxed text-foreground/70">{brief.notes_for_talent}</p>
      )}

      {brief.missing_details.length > 0 && (
        <div className="mt-10 border border-primary/40 p-5">
          <p className="eyebrow text-[0.6rem] text-primary">Worth adding before you post</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/80">
            {brief.missing_details.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

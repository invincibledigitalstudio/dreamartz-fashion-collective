
import { useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Briefcase,
  Brush,
  Building2,
  Camera,
  MailCheck,
  Loader2,
  Scissors,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { AuthField } from "@/components/site/AuthField";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  ACCOUNT_TYPES,
  firstError,
  type FieldErrors,
  signUpSchema,
  type AccountType,
} from "@/lib/auth";
import { cn } from "@/lib/utils";
import { focusFirstInvalidField, registrationAccepted, safeRegistrationError } from "@/lib/registration";

export const Route = createFileRoute("/join")({
  validateSearch: (search: Record<string, unknown>): { type?: AccountType } => {
    const t = search["type"];
    return ACCOUNT_TYPES.some((a) => a.value === t)
      ? { type: t as AccountType }
      : {};
  },
  head: () => ({
    meta: [
      { title: "Join DreamArtz — Create Your Profile" },
      {
        name: "description",
        content:
          "Join DreamArtz as a model, brand, agency or creative professional. Parents and guardians can also manage child artist profiles.",
      },
      {
        property: "og:title",
        content: "Join DreamArtz — Create Your Profile",
      },
      {
        property: "og:description",
        content:
          "Create your profile as a model, brand, agency or creative professional.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JoinPage,
});

const ICONS: Record<AccountType, typeof Sparkles> = {
  model: Sparkles,
  brand: Briefcase,
  agency: Building2,
  photographer: Camera,
  makeup_artist: Brush,
  stylist: Scissors,
  guardian: UsersRound,
};

export function JoinPage() {
  const { session } = useAuth();
  const { type: preselected } = Route.useSearch();

  const [accountType, setAccountType] = useState<AccountType | null>(
    preselected ?? null
  );
  const [gender, setGender] = useState<"female" | "male" | "non_binary" | "other" | "">("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wasResubmitted, setWasResubmitted] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const submitting = useRef(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  const resendLock = useRef(false);

  async function resendConfirmation() {
    if (!sentTo || resendLock.current) return;
    resendLock.current = true;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: sentTo, options: { emailRedirectTo: `${window.location.origin}/login` } });
      setResendNotice(error ? "The resend request couldn't be accepted. Please wait before trying again, or contact DreamArtz." : "Confirmation-email request accepted again. Please check spam or junk; inbox delivery cannot be confirmed.");
    } catch { setResendNotice("The resend request failed. Please try again later or contact DreamArtz."); }
    finally { resendLock.current = false; setResending(false); }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFailure(null);

    const form = new FormData(e.currentTarget);

    const parsed = signUpSchema.safeParse({
      full_name: form.get("full_name"),
      account_type: accountType ?? undefined,
      birth_date: accountType === "model" ? form.get("birth_date") ?? "" : "",
      gender: accountType === "model" && gender ? gender : undefined,
      contact_phone: accountType === "model" ? `${form.get("country_code")}${String(form.get("mobile_number") ?? "").replace(/\\D/g, "")}` : "",
      email: form.get("email"),
      password: form.get("password"),
    });

    if (!parsed.success) {
      setErrors(firstError(parsed.error));
      focusFirstInvalidField(e.currentTarget, String(parsed.error.issues[0]?.path[0] ?? "full_name"));
      submitting.current = false;
      setBusy(false);
      return;
    }

    setErrors({});
    setBusy(true);

    const { email } = parsed.data;

    try {
      const { data, error } = await supabase.functions.invoke("register-member", {
        body: parsed.data,
      });

      if (!registrationAccepted(data, error)) {
        let message = safeRegistrationError(data);
        try {
          const context = (error as { context?: Response }).context;
          if (context) {
            message = safeRegistrationError(await context.clone().json());
          }
        } catch {
          // Keep the safe fallback message.
        }
        setFailure(message);
        return;
      }

      setWasResubmitted(data?.user_created === false);
      setSentTo(email);
      requestAnimationFrame(() => document.getElementById("registration-success")?.focus());
    } catch {
      setFailure("Registration is temporarily unavailable. Please try again later.");
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Join DreamArtz"
        title={
          <>
            Choose your <em className="text-gold-gradient">stage.</em>
          </>
        }
        intro="Choose the account that fits your role and create your DreamArtz profile."
      />

      <section className="container-luxe py-16 md:py-24">
        {session ? (
          <div className="max-w-xl border border-primary/40 p-8">
            <p className="text-lg">You're already a member.</p>
            <Button asChild variant="luxe" size="lg" className="mt-6">
              <Link to="/account">Continue Building Profile</Link>
            </Button>
          </div>
        ) : sentTo ? (
          <div
            id="registration-success"
            tabIndex={-1}
            className="max-w-xl border border-primary/40 p-8 md:p-12"
            role="status"
          >
            <MailCheck className="size-8 text-primary" strokeWidth={1} />
            <h2 className="mt-6 text-4xl">{wasResubmitted ? "Welcome back to DreamArtz." : "Welcome to DreamArtz."}</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {wasResubmitted ? <>Your application has been resubmitted for <span className="break-all text-foreground">{sentTo}</span>. Sign in using the new password you entered. If your email still needs verification, use the confirmation link previously sent to you.</> : <>Your account was created and the confirmation-email request was accepted for <span className="break-all text-foreground">{sentTo}</span>. We cannot confirm inbox delivery. Check your inbox and spam folder. If you requested a new confirmation email, use the newest link only; an older link may have expired. Open the link once to verify your email.</>}
            </p>
            <div className="mt-6 border-y border-border py-5">
              <>
                <p className="eyebrow text-primary">Your first 24 hours</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">After verifying your email, you can use DreamArtz member services for 24 hours while an administrator reviews your account. If your account is still pending after 24 hours, access to member services will pause automatically. Your account and profile will remain saved, and access will resume as soon as an administrator approves it. Your public profile will become visible only after approval.</p>
              </>
            </div>
            <Button asChild variant="couture" size="lg" className="mt-8">
              <Link to="/login" search={{ redirect: accountType === "model" ? "/model-profile" : "/account" }}>Continue Building Profile</Link>
            </Button>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button type="button" variant="quiet" disabled={resending} onClick={() => void resendConfirmation()}>{resending ? "Requesting…" : "Resend confirmation email"}</Button>
              <Button asChild variant="quiet"><Link to="/contact">Get help</Link></Button>
            </div>
            {resendNotice && <p role="status" className="mt-4 text-sm text-muted-foreground">{resendNotice}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-busy={busy}>
            <fieldset>
              <legend className="eyebrow text-primary">
                1 · I am a
              </legend>

              <div className="mt-6 max-w-2xl">
                <label htmlFor="account_type" className="mb-2 block text-sm font-medium">
                  What would you like to join as?
                </label>
                <select
                  id="account_type"
                  value={accountType ?? ""}
                  onChange={(event) => setAccountType((event.target.value || null) as AccountType | null)}
                  required
                  aria-invalid={!!errors.account_type}
                  aria-describedby={errors.account_type ? "account_type-error" : "account_type-help"}
                  className="h-14 w-full border border-border bg-background px-4 text-sm text-foreground outline-none transition-colors focus:border-primary"
                >
                  <option value="">Select your membership type</option>
                  {ACCOUNT_TYPES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <p id="account_type-help" className="mt-2 text-xs text-muted-foreground">
                  {accountType === "guardian"
                    ? "You will create your own account and manage your child artist’s profile from it."
                    : "Choose the role that best describes you. Parents and legal guardians should select Parent / Guardian to manage a child artist profile."}
                </p>
              </div>

              {errors.account_type && (
                <p id="account_type-error" role="alert" className="mt-3 text-xs text-destructive">
                  {errors.account_type}
                </p>
              )}
            </fieldset>

            <div id="registration-details" className="mt-16 max-w-2xl scroll-mt-28">
              <p className="eyebrow text-primary">2 · Your details</p>

              <div className="mt-8 space-y-8">
                <AuthField
                  id="full_name"
                  name="full_name"
                  label={
                    accountType === "brand" || accountType === "agency"
                      ? "Your name"
                      : "Full name"
                  }
                  autoComplete="name"
                  error={errors.full_name}
                />

                {accountType === "model" && (
                  <div className="space-y-8 border border-border p-6">
                    <div>
                      <p className="eyebrow text-primary">Date of birth</p>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Your date of birth is private and is used only to confirm age and eligibility. It will not appear on your public profile.</p>
                      <AuthField id="birth_date" name="birth_date" label="Date of birth" type="date" error={errors.birth_date} />
                    </div>
                    <div>
                      <label htmlFor="gender" className="mb-2 block text-sm">Gender</label>
                      <select id="gender" name="gender" value={gender} onChange={(event) => setGender(event.target.value as typeof gender)} required aria-invalid={!!errors.gender} aria-describedby={errors.gender ? "gender-error" : undefined} className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary">
                        <option value="">Select your gender</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="non_binary">Non-binary</option>
                        <option value="other">Other / Prefer to self-describe</option>
                      </select>
                      {errors.gender && <p id="gender-error" role="alert" className="mt-2 text-xs text-destructive">{errors.gender}</p>}
                    </div>
                    <div>
                      <label htmlFor="mobile_number" className="mb-2 block text-sm">Mobile number <span className="text-destructive">*</span></label>
                      <div className="grid grid-cols-[120px_1fr] gap-2">
                        <select id="country_code" name="country_code" aria-label="Country calling code" defaultValue="+91" className="h-12 border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary">
                          <option value="+91">India (+91)</option><option value="+1">US/Canada (+1)</option><option value="+44">UK (+44)</option><option value="+971">UAE (+971)</option><option value="+61">Australia (+61)</option><option value="+65">Singapore (+65)</option>
                        </select>
                        <input id="mobile_number" name="mobile_number" type="tel" inputMode="numeric" autoComplete="tel-national" required aria-invalid={!!errors.contact_phone} aria-describedby={errors.contact_phone ? "contact_phone-error" : "contact_phone-help"} placeholder="98765 43210" className="h-12 min-w-0 border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />
                      </div>
                      <p id="contact_phone-help" className="mt-2 text-xs text-muted-foreground">Required so our team can contact you about your account. Your number is stored privately and is never shown on your public profile.</p>
                      {errors.contact_phone && <p id="contact_phone-error" role="alert" className="mt-2 text-xs text-destructive">{errors.contact_phone}</p>}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">WhatsApp is optional. You can add it later in your private contact details. You can complete your measurements and portfolio after joining DreamArtz.</p>
                  </div>
                )}

                <AuthField
                  id="email"
                  name="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  error={errors.email}
                />

                <AuthField
                  id="password"
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  error={errors.password}
                />

                <p className="-mt-4 text-xs text-muted-foreground">
                  At least 8 characters, with a letter and a number.
                </p>
              </div>

              <Button
                type="submit"
                variant="luxe"
                size="xl"
                className="mt-12 w-full sm:w-auto"
                disabled={busy}
              >
                {busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {busy ? "Creating account…" : "Create my account"}
              </Button>
              {busy && <p role="status" className="mt-4 text-sm text-muted-foreground">Creating your account and requesting a confirmation email…</p>}

              {failure && (
                <p
                  role="alert"
                  className="mt-6 border border-destructive/50 p-4 text-sm text-foreground/80"
                >
                  {failure}
                </p>
              )}

              <p className="mt-10 text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </form>
        )}
      </section>
    </>
  );
}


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
import { COUNTRIES, INDIAN_STATES } from "@/lib/locations";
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
      { title: "Join DREAMARTZ — Create Your Profile" },
      {
        name: "description",
        content:
          "Join DREAMARTZ as a model, brand, agency, creative professional or parent/guardian. Free to join.",
      },
      {
        property: "og:title",
        content: "Join DREAMARTZ — Create Your Profile",
      },
      {
        property: "og:description",
        content:
          "Create your profile as a model, brand, agency, creative professional or parent/guardian.",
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
  const [country, setCountry] = useState("India");
  const [gender, setGender] = useState<"female" | "male" | "non_binary" | "other" | "">("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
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
      const { error } = await supabase.auth.resend({ type: "signup", email: sentTo, options: { emailRedirectTo: window.location.origin } });
      setResendNotice(error ? "The resend request couldn't be accepted. Please wait before trying again, or contact DREAMARTZ." : "Confirmation-email request accepted again. Please check spam or junk; inbox delivery cannot be confirmed.");
    } catch { setResendNotice("The resend request failed. Please try again later or contact DREAMARTZ."); }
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
      date_of_birth: form.get("date_of_birth"),
      account_type: accountType ?? undefined,
      birth_date: form.get("birth_date") ?? "",
      city: form.get("city"),
      state: form.get("state"),
      country: form.get("country"),
      contact_phone: form.get("contact_phone") ?? "",
      whatsapp_number: form.get("whatsapp_number") ?? "",
      gender: accountType === "model" && gender ? gender : undefined,
      height_cm: form.get("height_cm") ?? "",
      bust_cm: form.get("bust_cm") ?? "",
      chest_cm: form.get("chest_cm") ?? "",
      waist_cm: form.get("waist_cm") ?? "",
      hips_cm: form.get("hips_cm") ?? "",
      clothing_size: form.get("clothing_size") ?? "",
      hair_colour: form.get("hair_colour") ?? "",
      eye_colour: form.get("eye_colour") ?? "",
      experience_years: form.get("experience_years") ?? "",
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
        eyebrow="Join DREAMARTZ"
        title={
          <>
            Choose your <em className="text-gold-gradient">stage.</em>
          </>
        }
        intro="Select the account that fits you and create your profile. Free to join."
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
            <h2 className="mt-6 text-4xl">Welcome to DREAMARTZ.</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Your account was created and the confirmation-email request was accepted for{" "}
              <span className="break-all text-foreground">{sentTo}</span>. We cannot confirm inbox delivery. Check your inbox and spam folder, then follow the link to verify your email.
            </p>
            <div className="mt-6 border-y border-border py-5">
              <p className="eyebrow text-primary">Next · Admin review</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Email verification and Admin approval are separate. After verifying your email, sign in to build your profile and upload private photos. Public visibility, chat, likes, comments and casting applications remain unavailable until approval. Review status will appear in your account when available.</p>
            </div>
            <Button asChild variant="couture" size="lg" className="mt-8">
              <Link to="/login" search={{ redirect: "/account" }}>Continue Building Profile</Link>
            </Button>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button type="button" variant="quiet" disabled={resending} onClick={() => void resendConfirmation()}>{resending ? "Requesting…" : "Resend confirmation email"}</Button>
              <Button asChild variant="quiet"><Link to="/contact">Get help</Link></Button>
            </div>
            {resendNotice && <p role="status" className="mt-4 text-sm text-muted-foreground">{resendNotice}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-busy={busy}>
            <div className="mb-10 flex flex-col gap-4 border border-primary/50 bg-card p-6 md:flex-row md:items-center md:justify-between md:p-8">
              <div className="max-w-xl">
                <p className="eyebrow text-primary">For parents & legal guardians</p>
                <h2 className="mt-3 font-display text-3xl">Register a child artist</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Create your own Parent / Guardian account first. You can then add and manage child artist profiles from your account. Children do not need separate accounts.</p>
              </div>
              <Button type="button" variant="luxe" size="lg" className="shrink-0" onClick={() => { setAccountType("guardian"); document.getElementById("registration-details")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                Register as Parent / Guardian
              </Button>
            </div>
            <fieldset>
              <legend className="eyebrow text-primary">
                1 · I am a
              </legend>

              <div
                id="account_type"
                aria-invalid={!!errors.account_type}
                aria-describedby={errors.account_type ? "account_type-error" : undefined}
                className="mt-6 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3"
                role="radiogroup"
                aria-label="Choose your account type"
              >
                {ACCOUNT_TYPES.map(({ value, label, blurb }) => {
                  const Icon = ICONS[value];
                  const selected = accountType === value;

                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setAccountType(value)}
                      className={cn(
                        "group flex min-h-48 flex-col bg-background p-8 text-left transition-colors duration-500 hover:bg-card",
                        selected &&
                          "bg-card outline outline-1 -outline-offset-1 outline-primary"
                      )}
                    >
                      <Icon
                        className="size-7 text-primary"
                        strokeWidth={1}
                      />
                      <span className="mt-8 font-display text-3xl">
                        {label}
                      </span>
                      <span className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {blurb}
                      </span>
                    </button>
                  );
                })}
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

                <div className="space-y-2">
                  <label htmlFor="date_of_birth" className="block text-sm">
                    Date of birth <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="date_of_birth"
                    name="date_of_birth"
                    type="date"
                    required
                    max={new Date().toISOString().slice(0, 10)}
                    aria-invalid={!!errors.date_of_birth}
                    className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                  {errors.date_of_birth && <p className="text-xs text-destructive">{errors.date_of_birth}</p>}
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Your date of birth is private and will not appear on your public profile. Individual accounts are for people aged 18 or above. For a child artist, a parent or legal guardian must create the account and manage the child profile.
                  </p>
                </div>

                {accountType === "model" && (
                  <div className="space-y-8 border border-border p-6">
                    <div>
                      <p className="eyebrow text-primary">Date of birth</p>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Your date of birth is private and is used only to confirm age and eligibility. It will not appear on your public profile.</p>
                      <AuthField id="birth_date" name="birth_date" label="Date of birth" type="date" error={errors.birth_date} />
                    </div>
                    <div>
                      <p className="eyebrow text-primary">Model details</p>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        Choose the form that best describes your modelling profile. Measurements and appearance details are optional and are not displayed publicly by default.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="gender" className="mb-2 block text-sm">Gender</label>
                      <select
                        id="gender"
                        name="gender"
                        value={gender}
                        onChange={(event) => setGender(event.target.value as typeof gender)}
                        required
                        aria-invalid={!!errors.gender}
                        aria-describedby={errors.gender ? "gender-error" : undefined}
                        className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                      >
                        <option value="">Select your gender</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="non_binary">Non-binary</option>
                        <option value="other">Other / Prefer to self-describe</option>
                      </select>
                      {errors.gender && <p id="gender-error" role="alert" className="mt-2 text-xs text-destructive">{errors.gender}</p>}
                    </div>

                    {gender && (
                      <>
                        <div className="grid gap-8 sm:grid-cols-2">
                          <AuthField id="height_cm" name="height_cm" label="Height (cm) — optional" type="number" inputMode="numeric" placeholder="e.g. 175" error={errors.height_cm} />
                          <AuthField id="experience_years" name="experience_years" label="Modelling experience (years) — optional" type="number" inputMode="numeric" placeholder="e.g. 2" error={errors.experience_years} />
                        </div>

                        {gender === "female" && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Female model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-3">
                              <AuthField id="bust_cm" name="bust_cm" label="Bust (cm)" type="number" inputMode="numeric" error={errors.bust_cm} />
                              <AuthField id="waist_cm" name="waist_cm" label="Waist (cm)" type="number" inputMode="numeric" error={errors.waist_cm} />
                              <AuthField id="hips_cm" name="hips_cm" label="Hips (cm)" type="number" inputMode="numeric" error={errors.hips_cm} />
                            </div>
                          </div>
                        )}

                        {gender === "male" && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Male model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-3">
                              <AuthField id="chest_cm" name="chest_cm" label="Chest (cm)" type="number" inputMode="numeric" error={errors.chest_cm} />
                              <AuthField id="waist_cm" name="waist_cm" label="Waist (cm)" type="number" inputMode="numeric" error={errors.waist_cm} />
                              <AuthField id="hips_cm" name="hips_cm" label="Hips (cm)" type="number" inputMode="numeric" error={errors.hips_cm} />
                            </div>
                          </div>
                        )}

                        {(gender === "non_binary" || gender === "other") && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Additional model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-2">
                              <AuthField id="bust_cm" name="bust_cm" label="Bust measurement (cm)" type="number" inputMode="numeric" error={errors.bust_cm} />
                              <AuthField id="chest_cm" name="chest_cm" label="Chest measurement (cm)" type="number" inputMode="numeric" error={errors.chest_cm} />
                              <AuthField id="waist_cm" name="waist_cm" label="Waist (cm)" type="number" inputMode="numeric" error={errors.waist_cm} />
                              <AuthField id="hips_cm" name="hips_cm" label="Hips (cm)" type="number" inputMode="numeric" error={errors.hips_cm} />
                            </div>
                          </div>
                        )}

                        <div className="grid gap-8 sm:grid-cols-3">
                          <AuthField id="clothing_size" name="clothing_size" label="Clothing / dress size — optional" error={errors.clothing_size} />
                          <AuthField id="hair_colour" name="hair_colour" label="Hair colour — optional" error={errors.hair_colour} />
                          <AuthField id="eye_colour" name="eye_colour" label="Eye colour — optional" error={errors.eye_colour} />
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="grid gap-8 sm:grid-cols-2">
                  <AuthField
                    id="city"
                    name="city"
                    label="City"
                    autoComplete="address-level2"
                    error={errors.city}
                  />

                  <div>
                    <label htmlFor="country" className="mb-2 block text-sm">
                      Country
                    </label>
                    <select
                      id="country"
                      name="country"
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      required
                      aria-invalid={!!errors.country}
                      aria-describedby={errors.country ? "country-error" : undefined}
                      autoComplete="country-name"
                      className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                    >
                      {COUNTRIES.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                    {errors.country && (
                      <p id="country-error" role="alert" className="mt-2 text-xs text-destructive">{errors.country}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="state" className="mb-2 block text-sm">
                    {country === "India" ? "State / Union Territory" : "State / Province / Region"}
                  </label>
                  {country === "India" ? (
                    <select
                      id="state"
                      name="state"
                      defaultValue=""
                      required
                      aria-invalid={!!errors.state}
                      aria-describedby={errors.state ? "state-error" : undefined}
                      className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                    >
                      <option value="" disabled>Select your state or union territory</option>
                      {INDIAN_STATES.map((state) => (
                        <option key={state} value={state}>{state}</option>
                      ))}
                    </select>
                  ) : (
                    <AuthField
                      id="state"
                      name="state"
                      label="Enter your state, province or region"
                      error={errors.state}
                    />
                  )}
                  {errors.state && country === "India" && (
                    <p id="state-error" role="alert" className="mt-2 text-xs text-destructive">{errors.state}</p>
                  )}
                </div>

                {(accountType === "model" || accountType === "agency") && (
                  <div className="space-y-8 border border-border p-6">
                    <div>
                      <p className="eyebrow text-primary">
                        Private contact details
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        These details are collected for account administration
                        and will not be displayed on your public model profile.
                        Access will be restricted to specifically authorised
                        administrators. Enter numbers in international format, starting with + and your country calling code.
                      </p>
                    </div>

                    <AuthField
                      id="contact_phone"
                      name="contact_phone"
                      label="Contact Phone Number (include country code)"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+919876543210"
                      inputMode="tel"
                      error={errors.contact_phone}
                    />

                    <AuthField
                      id="whatsapp_number"
                      name="whatsapp_number"
                      label="WhatsApp Number (include country code)"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+919876543210"
                      inputMode="tel"
                      error={errors.whatsapp_number}
                    />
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

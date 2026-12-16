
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
  const [country, setCountry] = useState("India");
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
      birth_date: form.get("birth_date") ?? "",
      city: form.get("city"),
      state: form.get("state"),
      country: form.get("country"),
      contact_phone: form.get("contact_phone") ?? "",
      whatsapp_number: form.get("whatsapp_number") ?? "",
      gender: accountType === "model" && gender ? gender : undefined,
      height_in: form.get("height_in") ?? "",
      bust_in: form.get("bust_in") ?? "",
      chest_in: form.get("chest_in") ?? "",
      waist_in: form.get("waist_in") ?? "",
      hips_in: form.get("hips_in") ?? "",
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
      const toCm = (value: string) => value === "" ? null : Math.round(Number(value) * 2.54);
      const { data, error } = await supabase.functions.invoke("register-member", {
        body: {
          ...parsed.data,
          height_cm: toCm(parsed.data.height_in),
          bust_cm: toCm(parsed.data.bust_in),
          chest_cm: toCm(parsed.data.chest_in),
          waist_cm: toCm(parsed.data.waist_in),
          hips_cm: toCm(parsed.data.hips_in),
          height_in: undefined,
          bust_in: undefined,
          chest_in: undefined,
          waist_in: undefined,
          hips_in: undefined,
        },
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
              {accountType === "model" ? (
                <>
                  <p className="eyebrow text-primary">Your DreamArtz profile is ready</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">For the next month, adult model accounts are activated automatically after email verification. You can complete your profile, publish your portfolio and use member features without waiting for account approval. Profile photos and portfolio uploads may still undergo separate content moderation.</p>
                </>
              ) : (
                <>
                  <p className="eyebrow text-primary">Your first 24 hours</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">After verifying your email, sign in to use the features available to your account category during the first 24 hours, while your application is reviewed. If approval is still pending after 24 hours, member-only features pause until an administrator completes the review.</p>
                </>
              )}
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
                  You can choose one option now. You can complete the details for your profile after selecting it.
                </p>
              </div>

              {errors.account_type && (
                <p id="account_type-error" role="alert" className="mt-3 text-xs text-destructive">
                  {errors.account_type}
                </p>
              )}
            </fieldset>

            <aside className="mt-8 max-w-2xl border border-primary/40 bg-card/50 p-6 md:p-8" aria-labelledby="parent-guardian-heading">
              <div className="flex items-start gap-4">
                <UsersRound className="mt-1 size-7 shrink-0 text-primary" strokeWidth={1} />
                <div>
                  <p className="eyebrow text-primary">For families</p>
                  <h2 id="parent-guardian-heading" className="mt-2 font-display text-2xl">
                    Parent or Guardian?
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Create your own DreamArtz account using the membership selector above. Once signed in, you can manage your child artist’s profile, photos and activity from your account. Children under 18 must be represented by a parent or legal guardian.
                  </p>
                  <Link to="/child-artists" className="mt-4 inline-flex text-sm text-primary underline-offset-4 hover:underline">
                    Learn how child artist profiles work
                  </Link>
                </div>
              </div>
            </aside>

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
                          <AuthField id="height_in" name="height_in" label="Height (inches) — optional" type="number" inputMode="decimal" step="0.1" min="39.4" max="90.6" placeholder="e.g. 69" error={errors.height_in} />
                          <AuthField id="experience_years" name="experience_years" label="Modelling experience (years) — optional" type="number" inputMode="numeric" placeholder="e.g. 2" error={errors.experience_years} />
                        </div>

                        {gender === "female" && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Female model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-3">
                              <AuthField id="bust_in" name="bust_in" label="Bust (inches)" type="number" inputMode="decimal" step="0.1" min="15.7" max="70.9" error={errors.bust_in} />
                              <AuthField id="waist_in" name="waist_in" label="Waist (inches)" type="number" inputMode="decimal" step="0.1" min="13.8" max="63" error={errors.waist_in} />
                              <AuthField id="hips_in" name="hips_in" label="Hips (inches)" type="number" inputMode="decimal" step="0.1" min="19.7" max="70.9" error={errors.hips_in} />
                            </div>
                          </div>
                        )}

                        {gender === "male" && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Male model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-3">
                              <AuthField id="chest_in" name="chest_in" label="Chest (inches)" type="number" inputMode="decimal" step="0.1" min="15.7" max="70.9" error={errors.chest_in} />
                              <AuthField id="waist_in" name="waist_in" label="Waist (inches)" type="number" inputMode="decimal" step="0.1" min="13.8" max="63" error={errors.waist_in} />
                              <AuthField id="hips_in" name="hips_in" label="Hips (inches)" type="number" inputMode="decimal" step="0.1" min="19.7" max="70.9" error={errors.hips_in} />
                            </div>
                          </div>
                        )}

                        {(gender === "non_binary" || gender === "other") && (
                          <div className="space-y-6">
                            <p className="text-sm font-medium">Additional model details <span className="text-muted-foreground">(all optional)</span></p>
                            <div className="grid gap-6 sm:grid-cols-2">
                              <AuthField id="bust_in" name="bust_in" label="Bust measurement (inches)" type="number" inputMode="decimal" step="0.1" min="15.7" max="70.9" error={errors.bust_in} />
                              <AuthField id="chest_in" name="chest_in" label="Chest measurement (inches)" type="number" inputMode="decimal" step="0.1" min="15.7" max="70.9" error={errors.chest_in} />
                              <AuthField id="waist_in" name="waist_in" label="Waist (inches)" type="number" inputMode="decimal" step="0.1" min="13.8" max="63" error={errors.waist_in} />
                              <AuthField id="hips_in" name="hips_in" label="Hips (inches)" type="number" inputMode="decimal" step="0.1" min="19.7" max="70.9" error={errors.hips_in} />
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

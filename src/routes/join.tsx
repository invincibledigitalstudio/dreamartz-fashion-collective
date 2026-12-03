
import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Briefcase,
  Brush,
  Building2,
  Camera,
  MailCheck,
  Scissors,
  Sparkles,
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
          "Join DREAMARTZ as a model, brand, agency or creative professional. Free to join.",
      },
      {
        property: "og:title",
        content: "Join DREAMARTZ — Create Your Profile",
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
};

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan",
  "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi",
  "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czechia",
  "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica", "Dominican Republic",
  "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia",
  "Fiji", "Finland", "France",
  "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana",
  "Haiti", "Honduras", "Hungary",
  "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Ivory Coast",
  "Jamaica", "Japan", "Jordan",
  "Kazakhstan", "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan",
  "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
  "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar",
  "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway",
  "Oman",
  "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal",
  "Qatar",
  "Romania", "Russia", "Rwanda",
  "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria",
  "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu",
  "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan",
  "Vanuatu", "Vatican City", "Venezuela", "Vietnam",
  "Yemen",
  "Zambia", "Zimbabwe",
] as const;

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

function JoinPage() {
  const { session } = useAuth();
  const { type: preselected } = Route.useSearch();

  const [accountType, setAccountType] = useState<AccountType | null>(
    preselected ?? null
  );
  const [country, setCountry] = useState("India");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFailure(null);

    const form = new FormData(e.currentTarget);

    const parsed = signUpSchema.safeParse({
      full_name: form.get("full_name"),
      account_type: accountType ?? undefined,
      city: form.get("city"),
      state: form.get("state"),
      country: form.get("country"),
      contact_phone: form.get("contact_phone") ?? "",
      whatsapp_number: form.get("whatsapp_number") ?? "",
      email: form.get("email"),
      password: form.get("password"),
    });

    if (!parsed.success) {
      setErrors(firstError(parsed.error));
      return;
    }

    setErrors({});
    setBusy(true);

    const { email } = parsed.data;

    try {
      const { error } = await supabase.functions.invoke("register-member", {
        body: parsed.data,
      });

      if (error) {
        setFailure(
          "We couldn't create your account just now. Please check your details and try again."
        );
        return;
      }

      setSentTo(email);
    } catch {
      setFailure("Registration is temporarily unavailable. Please try again later.");
    } finally {
      setBusy(false);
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
              <Link to="/account">Go to your account</Link>
            </Button>
          </div>
        ) : sentTo ? (
          <div
            className="max-w-xl border border-primary/40 p-8 md:p-12"
            role="status"
          >
            <MailCheck className="size-8 text-primary" strokeWidth={1} />
            <h2 className="mt-6 text-4xl">Check your email</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              We sent a confirmation link to{" "}
              <span className="text-foreground">{sentTo}</span>. Open it to
              activate your DREAMARTZ account, then sign in.
            </p>
            <Button asChild variant="couture" size="lg" className="mt-8">
              <Link to="/login">Go to sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend className="eyebrow text-primary">
                1 · I am a
              </legend>

              <div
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
                <p className="mt-3 text-xs text-destructive">
                  {errors.account_type}
                </p>
              )}
            </fieldset>

            <div className="mt-16 max-w-2xl">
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
                      autoComplete="country-name"
                      className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                    >
                      {COUNTRIES.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                    {errors.country && (
                      <p className="mt-2 text-xs text-destructive">{errors.country}</p>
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
                    <p className="mt-2 text-xs text-destructive">{errors.state}</p>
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
                        administrators.
                      </p>
                    </div>

                    <AuthField
                      id="contact_phone"
                      name="contact_phone"
                      label="Contact Phone Number"
                      type="tel"
                      autoComplete="tel"
                      error={errors.contact_phone}
                    />

                    <AuthField
                      id="whatsapp_number"
                      name="whatsapp_number"
                      label="WhatsApp Number"
                      type="tel"
                      autoComplete="tel"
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
                {busy ? "Creating account…" : "Create my account"}
              </Button>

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

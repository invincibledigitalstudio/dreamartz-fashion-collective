
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Crown } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";
import { useSignOut } from "@/hooks/use-auth";
import { ACCOUNT_TYPES, accountTypeLabel, firstError, type FieldErrors, accountDetailsSchema, type AccountType, type Profile } from "@/lib/auth";
import { COUNTRIES, INDIAN_STATES } from "@/lib/locations";

const premiumDb = supabase as unknown as SupabaseClient;
type PremiumStatus = { is_active: boolean; is_founding_member: boolean; membership_status: string | null; source: string | null; starts_at: string | null; ends_at: string | null; auto_renew: boolean };

const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your Account — DREAMARTZ" },
      { name: "description", content: "Manage your DREAMARTZ profile details." },
      { property: "og:title", content: "Your Account — DREAMARTZ" },
      { property: "og:description", content: "Manage your DREAMARTZ profile details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.user.id)),
  component: AccountPage,
});

function PremiumMembershipPanel({ userId }: { userId: string }) {
  const membership = useQuery({
    queryKey: ["my-premium-membership", userId],
    queryFn: async () => {
      const { data, error } = await premiumDb.rpc("get_my_premium_status");
      if (error) throw error;
      return ((data ?? []) as unknown as PremiumStatus[])[0] ?? null;
    },
    refetchInterval: 60_000,
  });
  const status = membership.data;
  const date = status?.ends_at ? new Date(status.ends_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : null;

  return (
    <section className="mt-10 max-w-2xl border border-border bg-card p-6 md:p-8">
      <div className="flex items-center gap-3">
        <Crown className="size-5 text-primary" />
        <p className="eyebrow text-primary">Model membership</p>
      </div>
      <h2 className="mt-4 font-display text-3xl">Your Premium status.</h2>
      {membership.isPending ? <p className="mt-4 text-sm text-muted-foreground">Checking your membership…</p> : membership.isError ? <p role="status" className="mt-4 text-sm text-muted-foreground">Membership details are not available until the DREAMARTZ membership database is configured.</p> : (
        <>
          <p className="mt-4 text-sm">{status?.is_active ? "Premium is active on your account." : "You currently have a Regular membership."}</p>
          {status?.is_active && date && <p className="mt-2 text-sm text-muted-foreground">Your current Premium access ends on {date}. It does not renew automatically.</p>}
          {status?.is_founding_member && <p className="mt-4 inline-flex border border-primary/40 px-3 py-2 text-xs uppercase tracking-wider text-primary">Founding Member status</p>}
          <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
            <li>Regular portfolio: up to 7 photos</li>
            <li>Active Premium portfolio: up to 20 photos</li>
            <li>Active Premium: unlimited member chat</li>
            <li>Active Premium: featured model visibility and Premium badge</li>
          </ul>
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{status?.is_founding_member ? "Your Founding Member recognition remains on your profile after the complimentary trial ends." : "The first 20 models approved through DREAMARTZ receive a complimentary two-month Premium trial. The trial is awarded after approval and does not auto-renew."}</p>
          <Button asChild variant="couture" size="lg" className="mt-6"><Link to="/premium">View Premium benefits</Link></Button>
        </>
      )}
    </section>
  );
}

function PrivateContactSettings({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const contact = useQuery({
    queryKey: ["my-private-contact", userId],
    queryFn: async () => {
      const { data, error } = await premiumDb.rpc("get_my_private_contact");
      if (error) throw error;
      return ((data ?? []) as unknown as { contact_phone: string; whatsapp_number: string }[])[0] ?? null;
    },
  });
  useEffect(() => {
    if (contact.data) {
      setPhone(contact.data.contact_phone ?? "");
      setWhatsapp(contact.data.whatsapp_number ?? "");
    }
  }, [contact.data]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await premiumDb.rpc("update_my_private_contact", {
        _contact_phone: phone.trim(),
        _whatsapp_number: whatsapp.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Private contact details saved");
      await queryClient.invalidateQueries({ queryKey: ["my-private-contact", userId] });
    },
    onError: (error) => toast.error(error.message || "Private contact details could not be saved."),
  });
  return (
    <section className="mt-10 max-w-2xl border border-border bg-card p-6 md:p-8">
      <p className="eyebrow text-primary">Private account details</p>
      <h2 className="mt-4 font-display text-3xl">Contact & WhatsApp.</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">These numbers are not shown on your public profile. Only authorised DREAMARTZ administrators with private-contact permission can view them, and each administrator lookup is recorded.</p>
      {contact.isPending ? <p className="mt-5 text-sm text-muted-foreground">Loading your private contact details…</p> : contact.isError ? <p role="status" className="mt-5 text-sm text-muted-foreground">Your private contact details are not available yet. Please try again after the membership database is configured.</p> : (
        <form className="mt-6 space-y-5" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
          <div><label htmlFor="private-contact-phone" className="mb-2 block text-sm">Contact phone number</label><input id="private-contact-phone" type="tel" autoComplete="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+919876543210" className="h-12 w-full border border-border bg-background px-4 text-sm" /></div>
          <div><label htmlFor="private-contact-whatsapp" className="mb-2 block text-sm">WhatsApp number</label><input id="private-contact-whatsapp" type="tel" autoComplete="tel" required value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} placeholder="+91 98765 43210" className="h-12 w-full border border-border bg-background px-4 text-sm" /></div>
          <p className="text-xs text-muted-foreground">Use international format with + and your country calling code (for example, +919876543210). Your contact details remain private.</p>
          <Button type="submit" variant="luxe" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save private contact details"}</Button>
        </form>
      )}
    </section>
  );
}

function AccountPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  const [errors, setErrors] = useState<FieldErrors>({});
  const [country, setCountry] = useState(profile?.country ?? "India");

  const incomplete =
    !profile?.account_type ||
    !profile?.city ||
    !profile?.state ||
    !profile?.full_name;

  const save = useMutation({
    mutationFn: async (values: {
      full_name: string;
      city: string;
      state: string;
      country: string;
      account_type?: AccountType;
    }) => {
      const updateValues = {
        id: user.id,
        full_name: values.full_name,
        city: values.city,
        state: values.state,
        country: values.country,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .update(
          values.account_type
            ? { ...updateValues, account_type: values.account_type }
            : updateValues,
        )
        .eq("id", user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved");
      void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    },
    onError: () => toast.error("We couldn't save your profile. Please try again."),
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = new FormData(e.currentTarget);

    const values = {
      full_name: form.get("full_name"),
      city: form.get("city"),
      state: form.get("state"),
      country: form.get("country"),
      account_type: profile?.account_type
        ? undefined
        : form.get("account_type"),
    };

    const parsed = accountDetailsSchema.safeParse({
      ...values,
      account_type: profile?.account_type ?? values.account_type,
    });

    if (!parsed.success) {
      setErrors(firstError(parsed.error));
      return;
    }

    setErrors({});
    save.mutate(parsed.data);
  }

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Your account</p>

      <h1 className="mt-6 text-5xl md:text-7xl">
        {profile?.full_name ? (
          <>
            Welcome, <em className="text-gold-gradient">{profile.full_name.split(" ")[0]}.</em>
          </>
        ) : (
          "Welcome."
        )}
      </h1>

      <p className="mt-6 text-sm text-muted-foreground">
        {user.email} · {accountTypeLabel(profile?.account_type)}
      </p>

      {profile?.account_type === "model" && (
        <div className="mt-10 flex max-w-2xl flex-wrap items-center justify-between gap-4 border border-border bg-card p-6">
          <div>
            <p className="font-display text-2xl">Model profile</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Edit your biography, portfolio photos and what's shown publicly.
            </p>
          </div>
          <Button asChild variant="luxe" size="lg">
            <Link to="/model-profile">Edit profile</Link>
          </Button>
        </div>
      )}

      {(profile?.account_type === "model" || profile?.account_type === "agency") && <PrivateContactSettings userId={user.id} />}
      {profile?.account_type === "model" && <PremiumMembershipPanel userId={user.id} />}

      {profile?.account_type === "brand" && (
        <div className="mt-10 flex max-w-2xl flex-wrap items-center justify-between gap-4 border border-border bg-card p-6">
          <div>
            <p className="font-display text-2xl">Casting brief writer</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Turn rough notes into a polished casting brief with AI.
            </p>
          </div>
          <Button asChild variant="luxe" size="lg">
            <Link to="/casting-brief">Write a brief</Link>
          </Button>
        </div>
      )}

      {incomplete && (
        <p role="status" className="mt-10 max-w-2xl border border-primary/40 p-4 text-sm text-foreground/80">
          Complete your profile so you can continue setting up your DREAMARTZ account.
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-14 max-w-2xl">
        <div className="space-y-8">
          <AuthField
            id="full_name"
            name="full_name"
            label="Full name"
            defaultValue={profile?.full_name ?? ""}
            error={errors.full_name}
          />

          {!profile?.account_type && (
            <div>
              <span className="eyebrow text-[0.6rem] text-muted-foreground">Choose account type</span>
              <Select name="account_type">
                <SelectTrigger aria-label="Account type" className="mt-2 h-12 rounded-none border-0 border-b border-input bg-transparent px-0 text-base shadow-none focus:ring-0">
                  <SelectValue placeholder="Choose one" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.account_type && (
                <span className="mt-2 block text-xs text-destructive">{errors.account_type}</span>
              )}
            </div>
          )}

          <div className="grid gap-8 sm:grid-cols-2">
            <AuthField
              id="city"
              name="city"
              label="City"
              defaultValue={profile?.city ?? ""}
              error={errors.city}
            />
            <div><label htmlFor="country" className="mb-2 block text-sm">Country</label><select id="country" name="country" value={country} onChange={(event) => setCountry(event.target.value)} required aria-invalid={!!errors.country} autoComplete="country-name" className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary">{COUNTRIES.map((name) => <option key={name} value={name}>{name}</option>)}</select>{errors.country && <p className="mt-2 text-xs text-destructive">{errors.country}</p>}</div>
          </div>

          <div>
            <label htmlFor="state" className="mb-2 block text-sm">
              {country === "India" ? "State / Union Territory" : "State / Province / Region"}
            </label>
            {country === "India" ? (
              <select id="state" name="state" defaultValue={profile?.state ?? ""} required aria-invalid={!!errors.state} className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary">
                <option value="" disabled>Select your state or union territory</option>
                {INDIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            ) : (
              <AuthField id="state" name="state" label="Enter your state, province or region" defaultValue={profile?.state ?? ""} error={errors.state} />
            )}
            {errors.state && country === "India" && <p className="mt-2 text-xs text-destructive">{errors.state}</p>}
          </div>
        </div>

        <div className="mt-12 flex flex-wrap gap-4">
          <Button type="submit" variant="luxe" size="xl" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save profile"}
          </Button>
          <Button type="button" variant="couture" size="xl" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </form>
    </section>
  );
}

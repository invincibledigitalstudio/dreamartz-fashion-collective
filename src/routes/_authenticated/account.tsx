
import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";
import { useSignOut } from "@/hooks/use-auth";
import { ACCOUNT_TYPES, accountTypeLabel, firstError, type FieldErrors, profileSchema, type AccountType, type Profile } from "@/lib/auth";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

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

function AccountPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  // Identify administrator accounts independently of MFA. Sensitive admin pages
  // still require the MFA-protected has_admin_permission() checks.
  const adminPermission = useQuery({
    queryKey: ["account-admin-account", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_admin_account");
      if (error) throw error;
      return data === true;
    },
    retry: false,
  });
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  const [errors, setErrors] = useState<FieldErrors>({});

  const incomplete =
    !adminPermission.data && (
      !profile?.account_type ||
      !profile?.city ||
      !(profile as { state?: string | null } | null)?.state ||
      !profile?.full_name
    );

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
        .upsert(
          // `state` comes from the pending account-security database change (0005), which isn't in the generated types yet
          (values.account_type
            ? { ...updateValues, account_type: values.account_type }
            : updateValues) as never,
        );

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

    const parsed = profileSchema.safeParse({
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
        {user.email} · {adminPermission.data ? "Super Admin" : accountTypeLabel(profile?.account_type)}
      </p>

      {adminPermission.data === true && (
        <div className="mt-10 max-w-2xl border border-primary/40 bg-card p-6">
          <p className="eyebrow text-primary">Super Admin account</p>
          <h2 className="mt-3 font-display text-2xl">Your administrator account is ready.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not need to choose a member account type or complete a model, brand or creative profile.
            Open the secure Admin Panel to continue. Authenticator verification may be required.
          </p>
          <Button asChild variant="luxe" size="lg" className="mt-5">
            <Link to="/admin">Open Admin Dashboard</Link>
          </Button>
        </div>
      )}

      {adminPermission.isLoading && (
        <p className="mt-8 text-sm text-muted-foreground">Checking account permissions…</p>
      )}

      {adminPermission.data !== true && profile?.account_type === "model" && (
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

      {adminPermission.data !== true && profile?.account_type === "guardian" && (
        <div className="mt-10 flex max-w-2xl flex-wrap items-center justify-between gap-4 border border-primary/40 bg-card p-6">
          <div>
            <p className="font-display text-2xl">Child artist profiles</p>
            <p className="mt-1 text-sm text-muted-foreground">Create and manage profiles for children under your care.</p>
          </div>
          <Button asChild variant="luxe" size="lg">
            <Link to="/guardian-dashboard">Manage child artists</Link>
          </Button>
        </div>
      )}

      {adminPermission.data !== true && profile?.account_type === "brand" && (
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

      {!adminPermission.isLoading && adminPermission.data !== true && incomplete && (
        <p role="status" className="mt-10 max-w-2xl border border-primary/40 p-4 text-sm text-foreground/80">
          Complete your profile so you can continue setting up your DREAMARTZ account.
        </p>
      )}

      {adminPermission.data !== true && <form onSubmit={handleSubmit} noValidate className="mt-14 max-w-2xl">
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
            <AuthField
              id="country"
              name="country"
              label="Country"
              defaultValue={profile?.country ?? "India"}
              error={errors.country}
            />
          </div>

          <div>
            <label htmlFor="state" className="mb-2 block text-sm">
              Indian State / Union Territory
            </label>
            <select
              id="state"
              name="state"
              defaultValue={(profile as { state?: string | null } | null)?.state ?? ""}
              required
              aria-invalid={!!errors.state}
              className="h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
            >
              <option value="" disabled>Select your state or union territory</option>
              {INDIAN_STATES.map((state) => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
            {errors.state && (
              <p className="mt-2 text-xs text-destructive">{errors.state}</p>
            )}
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
      </form>}
    </section>
  );
}

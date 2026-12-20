
import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";
import { useSignOut } from "@/hooks/use-auth";
import { useMemberApproval } from "@/hooks/use-member-approval";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACCOUNT_TYPES, accountTypeLabel, firstError, type FieldErrors, accountDetailsSchema, type AccountType, type Profile } from "@/lib/auth";
import { modelProfileSchema } from "@/lib/model-profile";

const db = supabase as unknown as SupabaseClient;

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
      { title: "Your Account — DreamArtz" },
      { name: "description", content: "Manage your DreamArtz profile details." },
      { property: "og:title", content: "Your Account — DreamArtz" },
      { property: "og:description", content: "Manage your DreamArtz profile details." },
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
  const approval = useMemberApproval(user.id);
  const foundingMembership = useQuery({
    queryKey: ["founding-membership", user.id],
    enabled: profile?.account_type === "model",
    queryFn: async () => {
      const { data, error } = await db.rpc("get_my_premium_status");
      if (error) throw error;
      return ((data ?? []) as { is_active: boolean; is_founding_member: boolean; ends_at: string | null }[])[0] ?? null;
    }, retry: false,
  });
  const modelCompletion = useQuery({
    queryKey: ["model-profile-completion", user.id],
    enabled: profile?.account_type === "model",
    retry: false,
    queryFn: async () => {
      const [{ data: model, error: modelError }, { data: contacts, error: contactsError }, { count, error: photosError }] = await Promise.all([
        supabase.from("model_profiles").select("bio,experience_years,categories,skills,gender,show_gender,birth_date,show_age,height_in,show_height,bust_in,chest_in,waist_in,hips_in,clothing_size,hair_colour,eye_colour,instagram_url,website_url,avatar_path").eq("id", user.id).maybeSingle(),
        db.rpc("get_my_model_private_contacts"),
        supabase.from("model_photos").select("id", { count: "exact", head: true }).eq("model_id", user.id),
      ]);
      if (modelError) throw modelError;
      if (contactsError) throw contactsError;
      if (photosError) throw photosError;
      const privateContact = ((contacts ?? []) as { contact_phone?: string | null; whatsapp_number?: string | null; birth_date?: string | null }[])[0];
      if (!model || !privateContact || !model.avatar_path || (count ?? 0) < 1) return false;
      const numberOrNull = (value: unknown) => value == null ? null : Number(value);
      return modelProfileSchema.safeParse({
        bio: model.bio ?? "",
        city: profile?.city ?? "",
        state: (profile as (Profile & { state?: string | null }) | null)?.state ?? "",
        country: profile?.country ?? "India",
        contact_phone: privateContact.contact_phone ?? "",
        whatsapp_number: privateContact.whatsapp_number ?? "",
        experience_years: model.experience_years,
        categories: model.categories ?? [],
        skills: model.skills ?? [],
        gender: model.gender,
        show_gender: model.show_gender,
        birth_date: privateContact.birth_date ?? "",
        show_age: model.show_age,
        height_in: numberOrNull(model.height_in),
        show_height: model.show_height,
        bust_in: numberOrNull(model.bust_in),
        chest_in: numberOrNull(model.chest_in),
        waist_in: numberOrNull(model.waist_in),
        hips_in: numberOrNull(model.hips_in),
        clothing_size: model.clothing_size ?? "",
        hair_colour: model.hair_colour ?? "",
        eye_colour: model.eye_colour ?? "",
        instagram_url: model.instagram_url ?? null,
        website_url: model.website_url ?? null,
      }).success;
    },
  });
  const supportsState = !!profile && "state" in profile;
  // Identify administrator accounts independently of MFA. Sensitive admin pages
  // still require the MFA-protected has_admin_permission() checks.
  const adminPermission = useQuery({
    queryKey: ["account-admin-account", user.id],
    queryFn: async () => {
      const { data, error } = await db.rpc("is_admin_account");
      if (error) throw error;
      return data === true;
    },
    retry: false,
  });
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const [deletingAccount, setDeletingAccount] = useState(false);
  async function deleteMyAccount() {
    if (!window.confirm("Permanently delete your DreamArtz account and associated profile data? This cannot be undone.")) return;
    setDeletingAccount(true);
    try {
      const { error } = await supabase.functions.invoke("delete-account");
      if (error) throw error;
      toast.success("Your account has been deleted.");
      await supabase.auth.signOut();
      window.location.assign("/");
    } catch (error) {
      console.error("Account deletion failed", error);
      toast.error(error instanceof Error ? error.message : "Your account could not be deleted. Please try again.");
      setDeletingAccount(false);
    }
  }

  const [errors, setErrors] = useState<FieldErrors>({});
  const [agencyLogoFile, setAgencyLogoFile] = useState<File | null>(null);
  const [agencySaving, setAgencySaving] = useState(false);
  const agencyProfile = profile as (Profile & { agency_logo_path?: string | null; agency_website_url?: string | null; agency_instagram_url?: string | null }) | null;

  async function saveAgencyDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || profile.account_type !== "agency") return;
    const form = new FormData(event.currentTarget);
    const websiteRaw = String(form.get("agency_website_url") ?? "").trim();
    const instagramRaw = String(form.get("agency_instagram_url") ?? "").trim();
    if (!websiteRaw && !instagramRaw) { toast.error("Add at least one official website or Instagram link."); return; }
    const normalise = (value: string) => {
      if (!value) return null;
      const candidate = /^https?:\/\//i.test(value) ? value : "https://" + value;
      try { const parsed = new URL(candidate); return ["https:", "http:"].includes(parsed.protocol) ? parsed.toString() : null; }
      catch { return null; }
    };
    const website = normalise(websiteRaw);
    const instagram = normalise(instagramRaw);
    if ((websiteRaw && !website) || (instagramRaw && !instagram)) { toast.error("Enter valid website and Instagram links."); return; }
    if (!agencyLogoFile && !agencyProfile?.agency_logo_path) { toast.error("Please upload your agency logo."); return; }
    if (agencyLogoFile && (!agencyLogoFile.type.startsWith("image/") || agencyLogoFile.size > 5 * 1024 * 1024)) { toast.error("Upload a JPG, PNG or WebP logo up to 5 MB."); return; }
    setAgencySaving(true);
    try {
      let logoPath = agencyProfile?.agency_logo_path ?? null;
      if (agencyLogoFile) {
        const extension = agencyLogoFile.name.split(".").pop()?.toLowerCase() || "png";
        logoPath = user.id + "/agency-logo." + extension;
        const { error: uploadError } = await supabase.storage.from("agency-logos").upload(logoPath, agencyLogoFile, { upsert: true, contentType: agencyLogoFile.type });
        if (uploadError) throw uploadError;
      }
      const { error } = await supabase.from("profiles").update({ agency_logo_path: logoPath, agency_website_url: website, agency_instagram_url: instagram, updated_at: new Date().toISOString() } as never).eq("id", user.id);
      if (error) throw error;
      setAgencyLogoFile(null);
      toast.success("Agency / Casting profile saved. Model search is now available.");
      void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    } catch (error) { console.error("Agency profile save failed", error); toast.error("We couldn’t save your agency details. Please try again."); }
    finally { setAgencySaving(false); }
  }


  const incomplete =
    !adminPermission.data && (
      !profile?.account_type ||
      !profile?.city ||
      (supportsState && !(profile as { state?: string | null } | null)?.state) ||
      !profile?.full_name
    );

  const save = useMutation({
    mutationFn: async (values: {
      full_name: string;
      city: string;
      state?: string;
      country: string;
      account_type?: AccountType;
    }) => {
      const updateValues = {
        id: user.id,
        full_name: values.full_name,
        city: values.city,
        ...(supportsState ? { state: values.state } : {}),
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

    const parsed = (supportsState ? accountDetailsSchema : accountDetailsSchema.omit({ state: true })).safeParse({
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

      {adminPermission.data !== true && profile?.account_type === "model" && foundingMembership.data?.is_founding_member === true && (
        <div className="mt-8 max-w-2xl border border-primary/50 bg-card p-6 md:p-8" role="status">
          <p className="eyebrow text-primary">A special DreamArtz welcome</p>
          <h2 className="mt-3 font-display text-3xl">You are one of our Founding Members.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Welcome to the DreamArtz family. Founding Member recognition celebrates your contribution and is separate from Premium access. {foundingMembership.data.is_active && foundingMembership.data.ends_at ? `Your Premium membership is active until ${new Date(foundingMembership.data.ends_at).toLocaleDateString()}.` : "No active Premium membership is confirmed."}
          </p>
          <p className="mt-4 text-xs text-primary">Founding Member recognition</p>
        </div>
      )}

      {adminPermission.data !== true && <div role="status" className="mt-8 max-w-2xl border-y border-primary/40 py-6">
        <p className="eyebrow text-primary">{approval.data?.approval_status === "approved" ? (profile?.account_type === "model" ? (approval.data.model_is_public ? "Account approved · Public profile visible" : "Account approved · Profile not public") : "Account approved") : approval.data?.approval_status === "pending" ? (approval.access.provisional ? "Pending review · 24-hour member access" : "Pending account review") : "Account status needs attention"}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{approval.data?.approval_status === "approved" ? (profile?.account_type === "model" ? (approval.data.model_is_public ? "Your account is approved and your model profile is public. Portfolio photos and videos may still be reviewed separately." : "Your account is approved and member services are available. Your model profile is not currently visible. Profile visibility is managed by DreamArtz and does not require you to switch it on yourself.") : "Your account is approved and member services are available.") : approval.access.provisional ? `You can use DreamArtz member services for the first 24 hours while your account is reviewed. Approximately ${Math.ceil(approval.access.remainingMs / 60000)} minutes remain. Your public profile stays hidden until approval.` : "Your 24-hour access period has ended. Your account and profile are still saved, but member services are paused until an administrator approves your account. You can still sign in and edit your private profile."}</p>
      </div>}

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
            <p className="font-display text-2xl">
              {modelCompletion.isLoading ? "Checking your model profile…" : modelCompletion.data === true ? "Your model profile is complete" : modelCompletion.isError ? "Review your model profile" : "Complete your model profile"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {modelCompletion.isLoading
                ? "We’re checking your saved details and photographs."
                : modelCompletion.data === true
                  ? "Your required details and photographs are saved. You can update your profile or portfolio whenever you need to."
                  : modelCompletion.isError
                    ? "We couldn’t check your profile right now. You can still review your saved details."
                    : "Add your required personal details, measurements, private contact information, modelling details, profile photograph and at least one portfolio photo. Once complete, your profile can be reviewed by DreamArtz Admin."}
            </p>
          </div>
          <Button asChild variant="luxe" size="lg">
            <Link to="/model-profile">{modelCompletion.data === true ? "Manage model profile" : "Review model profile"}</Link>
          </Button>
        </div>
      )}

      {adminPermission.data !== true && profile?.account_type === "agency" && (
        <div className="mt-10 max-w-2xl border border-primary/40 bg-card p-6">
          <p className="eyebrow text-primary">Agency / Casting profile</p>
          <h2 className="mt-3 font-display text-2xl">Complete your agency details</h2>
          <p className="mt-2 text-sm text-muted-foreground">A professional logo and at least one official link (website or Instagram) are required before you can search approved models. Your logo is stored privately.</p>
          <form onSubmit={saveAgencyDetails} className="mt-6 space-y-5">
            <div>
              <label htmlFor="agency-logo" className="mb-2 block text-sm">Agency logo <span className="text-destructive">*</span></label>
              <input id="agency-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setAgencyLogoFile(event.target.files?.[0] ?? null)} className="block w-full text-sm text-muted-foreground file:mr-4 file:border file:border-border file:bg-background file:px-4 file:py-2 file:text-sm file:text-foreground" />
              <p className="mt-2 text-xs text-muted-foreground">{agencyProfile?.agency_logo_path ? "A logo is already saved. Upload a new file only if you want to replace it." : "JPG, PNG or WebP · Maximum 5 MB."}</p>
            </div>
            <AuthField id="agency_website_url" name="agency_website_url" label="Official website (optional if Instagram is provided)" defaultValue={agencyProfile?.agency_website_url ?? ""} placeholder="https://youragency.com" />
            <AuthField id="agency_instagram_url" name="agency_instagram_url" label="Official Instagram page (optional if website is provided)" defaultValue={agencyProfile?.agency_instagram_url ?? ""} placeholder="https://instagram.com/youragency" />
            <p className="text-xs text-muted-foreground">At least one of these two links is required.</p>
            <Button type="submit" variant="luxe" size="lg" disabled={agencySaving}>{agencySaving ? "Saving…" : "Save agency details"}</Button>
          </form>
        </div>
      )}

      {adminPermission.data !== true && (profile?.account_type as string | undefined) === "guardian" && (
        <div className="mt-10 flex max-w-2xl flex-wrap items-center justify-between gap-4 border border-primary/40 bg-card p-6">
          <div>
            <p className="font-display text-2xl">Child artist profiles</p>
            <p className="mt-1 text-sm text-muted-foreground">Parents and legal guardians can add and manage child profiles from this member account.</p>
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

      {!adminPermission.isLoading && adminPermission.data !== true && profile?.account_type !== "model" && incomplete && (
        <p role="status" className="mt-10 max-w-2xl border border-primary/40 p-4 text-sm text-foreground/80">
          Complete your basic account details. Your model measurements, contact details and portfolio are managed separately under Model profile.
        </p>
      )}

      {adminPermission.data !== true && profile?.account_type !== "model" && <form onSubmit={handleSubmit} noValidate className="mt-14 max-w-2xl">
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

          {supportsState && <div>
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
          </div>}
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
      <div className="mt-16 max-w-2xl border border-destructive/40 p-6">
        <p className="eyebrow text-destructive">Profile and account deletion</p>
        <h2 className="mt-3 font-display text-2xl">Delete your profile and account</h2>
        <p className="mt-2 text-sm text-muted-foreground">You can permanently remove your public model profile (or other member profile) and close your DreamArtz account at any time. Your profile, uploaded account files and account access will be removed. This cannot be undone.</p>
        <Button type="button" variant="destructive" className="mt-5" disabled={deletingAccount} onClick={() => void deleteMyAccount()}>{deletingAccount ? "Deleting account…" : "Delete my account"}</Button>
      </div>
    </section>
  );
}

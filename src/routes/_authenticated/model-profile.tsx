import { useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Loader2, Trash2, Upload, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AuthField } from "@/components/site/AuthField";
import { supabase } from "@/integrations/supabase/client";
import {
  ALLOWED_PHOTO_TYPES,
  GENDERS,
  MAX_PORTFOLIO_PHOTOS,
  PREMIUM_PORTFOLIO_PHOTOS,
  MODEL_CATEGORIES,
  MODEL_PHOTOS_BUCKET,
  portfolioLimitMessage,
  captionSchema,
  fitToRemainingSlots,
  isPortfolioLimitError,
  modelProfileSchema,
  movePhoto,
  normalizeInstagram,
  normalizeWebsite,
  parseTags,
  photoFileError,
  portfolioCounter,
  type ModelPhotoRow,
  type ModelProfileInput,
  type ModelProfileRow,
} from "@/lib/model-profile";
import { AVATAR_IMAGE, PORTFOLIO_IMAGE, imageErrorMessage, optimiseImage, optimisedPaths, type OptimisedImage } from "@/lib/image-optimise";
import { pendingAccess } from "@/lib/registration";

type EditorPhoto = ModelPhotoRow & { url: string | null };
type EditorData = {
  accountType: string | null;
  premiumActive: boolean;
  fullName: string;
  city: string;
  state: string;
  country: string;
  contactPhone: string;
  whatsappNumber: string;
  privateBirthDate: string | null;
  model: ModelProfileRow | null;
  photos: EditorPhoto[];
  avatarUrl: string | null;
};

const SIGNED_URL_SECONDS = 60 * 60;
const roundMeasurement = (value: number | null) => value == null ? null : Math.round(value * 100) / 100;
const heightFeet = (value: number | null | undefined) => value == null ? "" : Math.floor(value / 12);
const formatMeasurementNumber = (value: number) => String(Number(value.toFixed(2)));
const heightRemainderInches = (value: number | null | undefined) => value == null ? "" : formatMeasurementNumber(value % 12);
const measurementInput = (value: number | null | undefined) => value == null ? "" : formatMeasurementNumber(value);
const db = supabase as unknown as SupabaseClient;

const editorQuery = (userId: string) =>
  queryOptions({
    queryKey: ["model-editor", userId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<EditorData> => {
      const { data: profileRow, error: profileError } = await db
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) throw profileError;
      const profile = profileRow as { full_name: string; account_type: string | null; city: string | null; state?: string | null; country: string } | null;
      const base = { accountType: profile?.account_type ?? null, fullName: profile?.full_name ?? "", city: profile?.city ?? "", state: profile?.state ?? "", country: profile?.country ?? "India" };
      if (profile?.account_type !== "model") return { ...base, contactPhone: "", whatsappNumber: "", privateBirthDate: null, premiumActive: false, model: null, photos: [], avatarUrl: null };
      const { data: premiumRows, error: premiumError } = await db.rpc("get_my_premium_status");
      if (premiumError && !["PGRST202", "42883"].includes(premiumError.code)) throw premiumError;
      const premiumActive = !premiumError && ((premiumRows ?? []) as { is_active: boolean }[])[0]?.is_active === true;
      const { data: privateContactRows, error: privateContactError } = await db.rpc("get_my_model_private_contacts");
      if (privateContactError) throw privateContactError;
      const privateContact = privateContactRows?.[0] ?? null;

      // Every model gets a (hidden) profile row the first time they open the editor.
      let { data: model, error } = await supabase.from("model_profiles").select("*").eq("id", userId).maybeSingle();
      if (error) throw error;
      if (!model) {
        const created = await supabase
          .from("model_profiles")
          .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true })
          .select("*")
          .maybeSingle();
        if (created.error) throw created.error;
        model = created.data ?? (await supabase.from("model_profiles").select("*").eq("id", userId).single()).data;
      }

      const { data: photos, error: photosError } = await supabase
        .from("model_photos")
        .select("*")
        .eq("model_id", userId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (photosError) throw photosError;

      // The editor only shows small previews, so sign thumbnails (older photos without one fall back to the full image)
      const photoPreview = (p: ModelPhotoRow) => p.thumb_path ?? p.storage_path;
      const avatarPreview = model?.avatar_thumb_path ?? model?.avatar_path ?? null;
      const paths = [...(photos ?? []).map(photoPreview), ...(avatarPreview ? [avatarPreview] : [])];
      const urls = new Map<string, string>();
      if (paths.length) {
        const { data: signed } = await supabase.storage.from(MODEL_PHOTOS_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
        for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
      }
      return {
        ...base,
        premiumActive,
        contactPhone: privateContact?.contact_phone ?? "",
        whatsappNumber: privateContact?.whatsapp_number ?? "",
        privateBirthDate: privateContact?.birth_date ?? null,
        model,
        photos: (photos ?? []).map((p) => ({ ...p, url: urls.get(photoPreview(p)) ?? null })),
        avatarUrl: avatarPreview ? (urls.get(avatarPreview) ?? null) : null,
      };
    },
  });

export const Route = createFileRoute("/_authenticated/model-profile")({
  head: () => ({
    meta: [
      { title: "Model Profile Editor — DreamArtz" },
      { name: "description", content: "Edit your DreamArtz model profile, portfolio photos and privacy settings." },
      { property: "og:title", content: "Model Profile Editor — DreamArtz" },
      { property: "og:description", content: "Edit your DreamArtz model profile and portfolio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(editorQuery(context.user.id)),
  component: ModelProfileEditor,
  errorComponent: EditorError,
});

function EditorError() {
  const router = useRouter();
  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <h1 className="text-4xl md:text-6xl">We couldn't load your model profile.</h1>
      <Button variant="couture" size="xl" className="mt-10" onClick={() => void router.invalidate()}>
        Try again
      </Button>
    </section>
  );
}

function useRefreshProfile(userId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["model-editor", userId] }),
      queryClient.invalidateQueries({ queryKey: ["public-model", userId] }),
    ]);
}

function ModelProfileEditor() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(editorQuery(user.id));

  if (data.accountType !== "model" || !data.model) {
    return (
      <section className="container-luxe pb-24 pt-32 md:pt-44">
        <p className="eyebrow text-primary">Model profile</p>
        <h1 className="mt-6 max-w-3xl text-4xl md:text-6xl">Model profiles are for Model accounts.</h1>
        <p className="mt-6 max-w-xl text-muted-foreground">
          If you're a model, set your account type to Model on your account page, then come back here.
        </p>
        <Button asChild variant="luxe" size="xl" className="mt-10">
          <Link to="/account">Go to my account</Link>
        </Button>
      </section>
    );
  }

  const profileDetailsComplete = modelProfileSchema.safeParse({
    bio: data.model.bio ?? "",
    city: data.city,
    state: data.state,
    country: data.country,
    contact_phone: data.contactPhone,
    whatsapp_number: data.whatsappNumber,
    experience_years: data.model.experience_years,
    categories: data.model.categories ?? [],
    skills: data.model.skills ?? [],
    gender: data.model.gender,
    show_gender: data.model.show_gender,
    birth_date: data.model.birth_date ?? data.privateBirthDate ?? "",
    show_age: data.model.show_age,
    height_in: data.model.height_in,
    show_height: data.model.show_height,
    bust_in: data.model.bust_in,
    chest_in: data.model.chest_in,
    waist_in: data.model.waist_in,
    hips_in: data.model.hips_in,
    clothing_size: data.model.clothing_size ?? "",
    hair_colour: data.model.hair_colour ?? "",
    eye_colour: data.model.eye_colour ?? "",
    instagram_url: normalizeInstagram(data.model.instagram_url ?? ""),
    website_url: normalizeWebsite(data.model.website_url ?? ""),
  }).success && !!data.model.avatar_path && data.photos.length > 0;

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Model profile</p>
      <h1 className="mt-6 text-5xl md:text-7xl">
        Complete your <em className="text-gold-gradient">model profile.</em>
      </h1>
      <p className="mt-6 max-w-xl text-muted-foreground">
        Complete the details below once. Your saved name and location are taken from your account and will not be requested again.
      </p>

      <div className="mt-8 border border-primary/40 bg-card p-6">
          <p className="eyebrow text-primary">Your DreamArtz portfolio link</p>
          <h2 className="mt-3 font-display text-2xl">Share your DreamArtz portfolio</h2>
          {data.model.approval_status === "approved" && data.model.is_public ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">Copy your personal portfolio link and share it with clients, casting teams and collaborators.</p>
              <Button type="button" variant="luxe" className="mt-5" onClick={async () => {
                const portfolioUrl = window.location.origin + "/models/" + user.id;
                try {
                  await navigator.clipboard.writeText(portfolioUrl);
                  toast.success("Your portfolio link has been copied.");
                } catch {
                  toast.error("Could not copy the link. Please open your public profile and copy its address.");
                }
              }}>
                <Link2 className="mr-2 size-4" /> Copy portfolio link
              </Button>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Your shareable link will be available once your model profile is approved and set to public.</p>
          )}
      </div>

      <div className="mt-14 space-y-12">
        <DetailsForm userId={user.id} model={data.model} photos={data.photos} avatarPath={data.model.avatar_path} location={{ city: data.city, state: data.state, country: data.country }} privateContact={{ contactPhone: data.contactPhone, whatsappNumber: data.whatsappNumber, birthDate: data.privateBirthDate }} />
        <AvatarPanel userId={user.id} model={data.model} avatarUrl={data.avatarUrl} fullName={data.fullName} />
        <PortfolioPanel userId={user.id} photos={data.photos} maxPhotos={data.premiumActive ? PREMIUM_PORTFOLIO_PHOTOS : MAX_PORTFOLIO_PHOTOS} />
        <VisibilityPanel userId={user.id} model={data.model} isComplete={profileDetailsComplete} />
        <div className="border-t border-border pt-10">
          <Button type="submit" form="model-details-form" variant="luxe" size="xl">
            Save completed profile
          </Button>
          <p className="mt-3 text-sm text-muted-foreground">After completing your details and uploading your photographs, save your profile here.</p>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border pt-10">
      <h2 className="font-display text-3xl md:text-4xl">{title}</h2>
      {intro && <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{intro}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

function VisibilityPanel({ userId, model, isComplete }: { userId: string; model: ModelProfileRow; isComplete: boolean }) {
  const refresh = useRefreshProfile(userId);
  const access = pendingAccess(model.approval_status);
  const toggle = useMutation({
    mutationFn: async (isPublic: boolean) => {
      if (isPublic && !access.publish) throw new Error("Admin approval is required.");
      if (isPublic && !isComplete) throw new Error("Complete all required model details and upload your profile photograph and at least one portfolio photo before making your profile public.");
      const { error } = await supabase.from("model_profiles").update({ is_public: isPublic }).eq("id", userId);
      if (error) throw error;
      return isPublic;
    },
    onSuccess: async (isPublic) => {
      await refresh();
      toast.success(isPublic ? "Your profile is now public" : "Your profile is now hidden");
    },
    onError: () => toast.error("We couldn't change your profile visibility. Please try again."),
  });

  return (
    <div className="flex flex-col gap-6 border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
      <div>
        <p className="font-display text-2xl">{!access.publish ? (model.approval_status === "pending" ? "Pending Admin review" : "Admin approval not confirmed") : model.is_public ? "Your profile is public" : "Your profile is hidden"}</p>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          {!access.publish ? "Your account must be approved by Admin before your profile can be made public. You can complete all details and upload photos while waiting."
            : !isComplete ? "Complete every required field, add your profile photograph and upload at least one portfolio photo. The public profile switch will remain locked until everything is complete. Biography is optional."
            : model.is_public
            ? "Your complete model profile is public. Anyone with the link can see your profile and portfolio photos."
            : "Your required details and photographs are complete. You can now make your profile public when you are ready."}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-3 text-sm">
          <Switch
            checked={access.publish && model.is_public}
            disabled={toggle.isPending || !access.publish}
            onCheckedChange={(v) => {
              if (v && !isComplete) {
                toast.error("Your profile is incomplete. Please save all required details and upload your profile photograph and at least one portfolio photo before making it public.");
                return;
              }
              toggle.mutate(v);
            }}
            aria-label="Show my profile publicly"
          />
          Public profile
        </label>
        {access.publish && model.is_public && (
          <Button asChild variant="couture" size="lg">
            <Link to="/models/$modelId" params={{ modelId: userId }}>
              View public page <ExternalLink />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

/** Upload an optimised photo and its thumbnail; if either fails nothing is left behind. */
async function uploadOptimised(userId: string, image: OptimisedImage, prefix = "") {
  const { path, thumbPath } = optimisedPaths(userId, crypto.randomUUID(), image.full.type, prefix);
  const bucket = supabase.storage.from(MODEL_PHOTOS_BUCKET);
  const options = { contentType: image.full.type, cacheControl: "3600", upsert: false };
  const full = await bucket.upload(path, image.full.blob, options);
  if (full.error) throw full.error;
  const thumb = await bucket.upload(thumbPath, image.thumb.blob, options);
  if (thumb.error) {
    await bucket.remove([path]);
    throw thumb.error;
  }
  return { path, thumbPath };
}

const ownFiles = (...paths: (string | null | undefined)[]) => paths.filter((p): p is string => Boolean(p));

function AvatarPanel({
  userId,
  model,
  avatarUrl,
  fullName,
}: {
  userId: string;
  model: ModelProfileRow;
  avatarUrl: string | null;
  fullName: string;
}) {
  const refresh = useRefreshProfile(userId);
  const inputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<"optimising" | "uploading" | null>(null);

  const replace = useMutation({
    mutationFn: async (file: File | null) => {
      const old = ownFiles(model.avatar_path, model.avatar_thumb_path);
      let uploaded: { path: string; thumbPath: string } | null = null;
      if (file) {
        setStage("optimising");
        let image: OptimisedImage;
        try {
          image = await optimiseImage(file, AVATAR_IMAGE);
        } catch (e) {
          throw new Error(imageErrorMessage(file.name, e));
        }
        setStage("uploading");
        uploaded = await uploadOptimised(userId, image, "avatar-");
      }
      const { error } = await supabase
        .from("model_profiles")
        .update({ avatar_path: uploaded?.path ?? null, avatar_thumb_path: uploaded?.thumbPath ?? null })
        .eq("id", userId);
      if (error) {
        if (uploaded) await supabase.storage.from(MODEL_PHOTOS_BUCKET).remove([uploaded.path, uploaded.thumbPath]);
        throw error;
      }
      if (old.length) await supabase.storage.from(MODEL_PHOTOS_BUCKET).remove(old);
      return Boolean(file);
    },
    onSuccess: async (added) => {
      await refresh();
      toast.success(added ? "Profile photograph updated" : "Profile photograph removed");
    },
    onError: (e) =>
      toast.error(e instanceof Error && e.message.startsWith("We couldn't optimise") ? e.message : "We couldn't update your profile photograph. Please try again."),
    onSettled: () => setStage(null),
  });

  function pick(files: FileList | null) {
    const file = files?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (!file || replace.isPending) return;
    const problem = photoFileError(file);
    if (problem) return void toast.error(problem);
    replace.mutate(file);
  }

  return (
    <Panel title="Profile photograph" intro="Your main headshot, shown at the top of your public page. JPG, PNG or WebP, up to 10 MB.">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <div className="aspect-[3/4] w-40 overflow-hidden bg-card">
          {avatarUrl ? (
            <img src={avatarUrl} alt={`${fullName || "Your"} profile photograph`} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-xs uppercase tracking-[0.2em] text-muted-foreground">
              No photo
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_PHOTO_TYPES.join(",")}
            className="sr-only"
            id="avatar-input"
            aria-label="Upload profile photograph"
            onChange={(e) => pick(e.target.files)}
          />
          <Button variant="luxe" size="lg" disabled={replace.isPending} onClick={() => inputRef.current?.click()}>
            {replace.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
            {stage === "optimising"
              ? "Optimising…"
              : stage === "uploading"
                ? "Uploading…"
                : replace.isPending
                  ? "Saving…"
                  : model.avatar_path
                    ? "Replace photo"
                    : "Upload photo"}
          </Button>
          {model.avatar_path && (
            <Button variant="quiet" size="lg" disabled={replace.isPending} onClick={() => replace.mutate(null)}>
              Remove
            </Button>
          )}
        </div>
      </div>
    </Panel>
  );
}

type DetailErrors = Partial<Record<keyof ModelProfileInput | "form", string>>;

function DetailsForm({ userId, model, photos, avatarPath, location, privateContact }: { userId: string; model: ModelProfileRow; photos: EditorPhoto[]; avatarPath: string | null; location: { city: string; state: string; country: string }; privateContact: { contactPhone: string; whatsappNumber: string; birthDate: string | null } }) {
  const refresh = useRefreshProfile(userId);
  const [categories, setCategories] = useState<string[]>(model.categories ?? []);
  const [gender, setGender] = useState<string>(model.gender ?? "");
  const [showGender, setShowGender] = useState(model.show_gender);
  const [showAge, setShowAge] = useState(model.show_age);
  const [showHeight, setShowHeight] = useState(model.show_height);
  const [errors, setErrors] = useState<DetailErrors>({});

  const save = useMutation({
    mutationFn: async (values: ModelProfileInput) => {
      const { height_in, bust_in, chest_in, waist_in, hips_in, city, state, country, contact_phone, whatsapp_number, ...profileValues } = values;
      const { error: modelError } = await db.from("model_profiles").update({
        ...profileValues,
        height_in,
        bust_in,
        chest_in,
        waist_in,
        hips_in,
      }).eq("id", userId);
      if (modelError) throw modelError;
      const { error: contactError } = await db.rpc("save_my_model_private_contacts", {
        _contact_phone: contact_phone,
        _whatsapp_number: whatsapp_number,
      });
      if (contactError) throw contactError;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Your model profile details have been saved.");
    },
    onError: (error) => toast.error(error instanceof Error && error.message ? `Profile could not be saved: ${error.message}` : "We couldn't save your profile details. Please try again."),
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!avatarPath || photos.length < 1) {
      toast.error("Upload your profile photograph and at least one portfolio photograph before saving your completed profile.");
      return;
    }
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "").trim();
    const numeric = (k: string) => str(k) === "" ? null : Number(str(k));
    const parsed = modelProfileSchema.safeParse({
      bio: str("bio"),
      city: location.city,
      state: location.state,
      country: location.country,
      contact_phone: str("contact_phone"),
      whatsapp_number: str("whatsapp_number"),
      experience_years: str("experience_years"),
      categories,
      skills: parseTags(str("skills")),
      gender: gender || undefined,
      show_gender: showGender,
      birth_date: str("birth_date"),
      show_age: showAge,
      height_in: numeric("height_ft") == null || numeric("height_inches") == null ? null : roundMeasurement(numeric("height_ft")! * 12 + numeric("height_inches")!),
      show_height: showHeight,
      bust_in: roundMeasurement(numeric("bust_in")),
      chest_in: roundMeasurement(numeric("chest_in")),
      waist_in: roundMeasurement(numeric("waist_in")),
      hips_in: roundMeasurement(numeric("hips_in")),
      clothing_size: str("clothing_size"),
      hair_colour: str("hair_colour"),
      eye_colour: str("eye_colour"),
      instagram_url: normalizeInstagram(str("instagram_url")),
      website_url: normalizeWebsite(str("website_url")),
    });
    if (!parsed.success) {
      const out: DetailErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form") as keyof DetailErrors;
        out[key] ??= issue.message;
      }
      setErrors(out);
      const fieldNames: Record<string, string> = {
        city: "City", state: "State", country: "Country", contact_phone: "Phone number",
        whatsapp_number: "WhatsApp number", experience_years: "Modelling experience",
        categories: "Modelling category", skills: "Skills", gender: "Gender", birth_date: "Date of birth",
        height_in: "Height", bust_in: "Bust measurement", chest_in: "Chest measurement",
        waist_in: "Waist measurement", hips_in: "Hips measurement", clothing_size: "Clothing / dress size",
        hair_colour: "Hair colour", eye_colour: "Eye colour", bio: "Biography",
        instagram_url: "Instagram profile", website_url: "Website or online portfolio",
      };
      const missing = [...new Set(parsed.error.issues.map((issue) => fieldNames[String(issue.path[0])] ?? issue.message))];
      toast.error(missing.length
        ? `Please check these fields: ${missing.join(", ")}. Instagram and website links are optional; biography is optional.`
        : "Please check the highlighted fields. Instagram and website links are optional; biography is optional.");
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  }

  const toggleCategory = (category: string) =>
    setCategories((prev) => (prev.includes(category) ? prev.filter((x) => x !== category) : [...prev, category]));

  return (
    <form id="model-details-form" onSubmit={handleSubmit} noValidate className="space-y-16">
      <Panel title="Personal details and contact" intro="Your saved city, district and state are reused from your account. Phone and WhatsApp numbers remain private.">
        <div className="grid max-w-3xl gap-8 sm:grid-cols-2">
          <AuthField id="contact_phone" name="contact_phone" label="Phone number (include country code)" type="tel" placeholder="+919876543210" defaultValue={privateContact.contactPhone} error={errors.contact_phone} />
          <AuthField id="whatsapp_number" name="whatsapp_number" label="WhatsApp number (include country code)" type="tel" placeholder="+919876543210" defaultValue={privateContact.whatsappNumber} error={errors.whatsapp_number} />
        </div>
      </Panel>

      <Panel title="Personal details" intro="All personal and measurement details below are required. Your date of birth and contact numbers remain private.">
        <div className="max-w-3xl space-y-8">
          <div>
            <label className="mb-2 block text-sm" htmlFor="profile-gender">Gender</label>
            <Select value={gender || "unset"} onValueChange={(value) => setGender(value === "unset" ? "" : value)}>
              <SelectTrigger id="profile-gender" aria-label="Gender" className="h-12 rounded-none border-0 border-b border-input bg-transparent px-0 text-base shadow-none focus:ring-0">
                <SelectValue placeholder="Select gender" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Select gender</SelectItem>
                {GENDERS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.gender && <p className="mt-2 text-xs text-destructive">{errors.gender}</p>}
          </div>
          <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
            <AuthField id="birth_date" name="birth_date" label="Date of birth" type="date" defaultValue={model.birth_date ?? privateContact.birthDate ?? ""} error={errors.birth_date} />
            <ShowToggle label="Show age" checked={showAge} onChange={setShowAge} />
          </div>
          <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
            <div className="grid gap-4 sm:grid-cols-2">
              <AuthField id="height_ft" name="height_ft" label="Height (feet)" type="number" inputMode="numeric" step="1" min={3} max={7} defaultValue={heightFeet(model.height_in)} />
              <AuthField id="height_inches" name="height_inches" label="Additional inches" type="number" inputMode="decimal" step="0.01" min={0} max={11.99} defaultValue={heightRemainderInches(model.height_in)} error={errors.height_in} />
            </div>
            <ShowToggle label="Show height" checked={showHeight} onChange={setShowHeight} />
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
{gender === "female" ? (
              <AuthField id="bust_in" name="bust_in" label="Bust (inches)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.bust_in)} error={errors.bust_in} />
            ) : gender === "male" ? (
              <AuthField id="chest_in" name="chest_in" label="Chest (inches)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.chest_in)} error={errors.chest_in} />
            ) : (
              <>
                <AuthField id="bust_in" name="bust_in" label="Bust (inches, if applicable)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.bust_in)} error={errors.bust_in} />
                <AuthField id="chest_in" name="chest_in" label="Chest (inches, if applicable)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.chest_in)} error={errors.chest_in} />
              </>
            )}
            <AuthField id="waist_in" name="waist_in" label="Waist (inches)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.waist_in)} error={errors.waist_in} />
            <AuthField id="hips_in" name="hips_in" label="Hips (inches)" type="number" inputMode="decimal" step="0.01" defaultValue={measurementInput(model.hips_in)} error={errors.hips_in} />
            <AuthField id="clothing_size" name="clothing_size" label="Clothing / dress size" defaultValue={model.clothing_size ?? ""} error={errors.clothing_size} />
            <AuthField id="hair_colour" name="hair_colour" label="Hair colour" defaultValue={model.hair_colour ?? ""} error={errors.hair_colour} />
            <AuthField id="eye_colour" name="eye_colour" label="Eye colour" defaultValue={model.eye_colour ?? ""} error={errors.eye_colour} />
          </div>
        </div>
      </Panel>

      <Panel title="Modelling experience and portfolio details">
        <div className="max-w-3xl space-y-10">
          <AuthField id="experience_years" name="experience_years" label="Modelling experience (years)" type="number" inputMode="numeric" min={0} max={80} defaultValue={model.experience_years} error={errors.experience_years} />
          <fieldset>
            <legend className="eyebrow text-[0.6rem] text-muted-foreground">Modelling categories — select at least one</legend>
            <div className="mt-4 flex flex-wrap gap-2">
              {MODEL_CATEGORIES.map((category) => {
                const selected = categories.includes(category);
                return <button key={category} type="button" aria-pressed={selected} onClick={() => toggleCategory(category)} className={`eyebrow border px-4 py-2 text-[0.6rem] transition-colors ${selected ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground/70 hover:border-foreground/40"}`}>{category}</button>;
              })}
            </div>
            {errors.categories && <p className="mt-2 text-xs text-destructive">{errors.categories}</p>}
          </fieldset>
          <AuthField id="skills" name="skills" label="Skills (separate with commas)" placeholder="Catwalk, Acting, Classical dance" defaultValue={(model.skills ?? []).join(", ")} error={errors.skills} />
          <div className="grid gap-8 sm:grid-cols-2">
            <AuthField id="instagram_url" name="instagram_url" label="Instagram profile (optional)" placeholder="@yourhandle or link" defaultValue={model.instagram_url ?? ""} error={errors.instagram_url} />
            <AuthField id="website_url" name="website_url" label="Website or online portfolio (optional)" placeholder="yourname.com" defaultValue={model.website_url ?? ""} error={errors.website_url} />
          </div>
        </div>
      </Panel>

      <Panel title="Biography (optional)">
        <label htmlFor="bio" className="block max-w-3xl">
          <span className="eyebrow text-[0.6rem] text-muted-foreground">Biography</span>
          <textarea id="bio" name="bio" rows={5} maxLength={2000} defaultValue={model.bio} aria-invalid={errors.bio ? true : undefined} placeholder="Tell brands about your look, your work and what you love to shoot." className="mt-3 w-full resize-y border border-input bg-transparent p-4 text-base leading-relaxed placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
          {errors.bio && <span className="mt-2 block text-xs text-destructive">{errors.bio}</span>}
        </label>
      </Panel>

    </form>
  );
}

function ShowToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 pb-3 text-sm text-foreground/80">
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
      {label}
    </label>
  );
}

function PortfolioPanel({ userId, photos, maxPhotos }: { userId: string; photos: EditorPhoto[]; maxPhotos: number }) {
  const refresh = useRefreshProfile(userId);
  const inputRef = useRef<HTMLInputElement>(null);
  const remaining = maxPhotos - photos.length;
  const limitMessage = portfolioLimitMessage(maxPhotos);
  const [progress, setProgress] = useState<{ stage: "optimising" | "uploading"; index: number; total: number } | null>(null);

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      // Re-check the live count so another tab or device can't push the portfolio past the limit
      const { count, error: countError } = await supabase
        .from("model_photos")
        .select("id", { count: "exact", head: true })
        .eq("model_id", userId);
      if (countError) throw countError;
      const { accepted, skipped } = fitToRemainingSlots(files, count ?? photos.length, maxPhotos);
      let next = photos.reduce((m, p) => Math.max(m, p.sort_order), -1) + 1;
      let added = 0;
      let limitHit = skipped > 0;
      const failed: string[] = [];
      for (const [i, file] of accepted.entries()) {
        setProgress({ stage: "optimising", index: i + 1, total: accepted.length });
        let image: OptimisedImage;
        try {
          image = await optimiseImage(file, PORTFOLIO_IMAGE);
        } catch (e) {
          failed.push(imageErrorMessage(file.name, e));
          continue;
        }
        setProgress({ stage: "uploading", index: i + 1, total: accepted.length });
        const { path, thumbPath } = await uploadOptimised(userId, image);
        const { error } = await supabase.from("model_photos").insert({
          model_id: userId,
          storage_path: path,
          thumb_path: thumbPath,
          width: image.full.width,
          height: image.full.height,
          sort_order: next,
        });
        if (error) {
          await supabase.storage.from(MODEL_PHOTOS_BUCKET).remove([path, thumbPath]);
          if (isPortfolioLimitError(error)) {
            limitHit = true;
            break;
          }
          throw error;
        }
        next += 1;
        added += 1;
      }
      return { added, notAdded: files.length - added - failed.length, limitHit, failed };
    },
    onSuccess: ({ added, notAdded, limitHit, failed }) => {
      if (added > 0) toast.success(`${added} ${added === 1 ? "photo" : "photos"} added`);
      for (const message of failed) toast.error(message);
      if (limitHit && added === 0) toast.error(limitMessage);
      else if (limitHit)
        toast.warning(
          `${notAdded} ${notAdded === 1 ? "photo was" : "photos were"} not added because your portfolio is limited to ${maxPhotos} photos.`,
        );
    },
    onError: () => toast.error("Some photos couldn't be uploaded. Please try again."),
    onSettled: () => {
      setProgress(null);
      return refresh();
    },
  });

  function pick(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (!files.length || upload.isPending) return;
    if (remaining <= 0) return void toast.error(limitMessage);
    const bad = files.map(photoFileError).find(Boolean);
    if (bad) return void toast.error(bad);
    upload.mutate(files);
  }

  return (
    <Panel
      title="Portfolio"
      intro={`Upload up to ${maxPhotos} photos. JPG, PNG or WebP, up to 10 MB each — photos are optimised automatically. Use the arrows to set the order they appear in.`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ALLOWED_PHOTO_TYPES.join(",")}
        className="sr-only"
        aria-label="Upload portfolio photos"
        onChange={(e) => pick(e.target.files)}
      />
      <Button variant="luxe" size="lg" disabled={upload.isPending || remaining <= 0} onClick={() => inputRef.current?.click()}>
        {upload.isPending ? <Loader2 className="animate-spin" /> : <ImagePlus />} {upload.isPending ? "Working…" : "Add photos"}
      </Button>
      {progress && (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-foreground/80">
          <Loader2 className="size-4 animate-spin text-primary" />
          {progress.stage === "optimising" ? "Optimising" : "Uploading"} photo {progress.index} of {progress.total}…
        </p>
      )}
      <p className="mt-4 text-xs uppercase tracking-[0.2em] text-primary" aria-live="polite">
        {portfolioCounter(photos.length, maxPhotos)}
      </p>
      {remaining <= 0 && (
        <p role="status" className="mt-3 max-w-xl border-l-2 border-primary pl-4 text-sm text-foreground/80">
          {limitMessage}
        </p>
      )}

      {photos.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">No portfolio photos yet.</p>
      ) : (
        <ol className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p, i) => (
            <PhotoCard key={p.id} userId={userId} photo={p} photos={photos} index={i} />
          ))}
        </ol>
      )}
    </Panel>
  );
}

function PhotoCard({ userId, photo, photos, index }: { userId: string; photo: EditorPhoto; photos: EditorPhoto[]; index: number }) {
  const refresh = useRefreshProfile(userId);
  const [caption, setCaption] = useState(photo.caption);
  const [error, setError] = useState<string>();

  const saveCaption = useMutation({
    mutationFn: async (value: string) => {
      const { error } = await supabase.from("model_photos").update({ caption: value }).eq("id", photo.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Caption saved");
    },
    onError: () => toast.error("We couldn't save the caption. Please try again."),
  });

  const move = useMutation({
    mutationFn: async (direction: -1 | 1) => {
      for (const change of movePhoto(photos, photo.id, direction)) {
        const { error } = await supabase.from("model_photos").update({ sort_order: change.sort_order }).eq("id", change.id);
        if (error) throw error;
      }
    },
    onError: () => toast.error("We couldn't change the order. Please try again."),
    onSettled: () => refresh(),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("model_photos").delete().eq("id", photo.id);
      if (error) throw error;
      await supabase.storage.from(MODEL_PHOTOS_BUCKET).remove(ownFiles(photo.storage_path, photo.thumb_path));
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Photo deleted");
    },
    onError: () => toast.error("We couldn't delete the photo. Please try again."),
  });

  function submitCaption() {
    const parsed = captionSchema.safeParse(caption);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setError(undefined);
    saveCaption.mutate(parsed.data);
  }

  const busy = move.isPending || remove.isPending;

  return (
    <li className="flex flex-col">
      <div className="relative aspect-[3/4] overflow-hidden bg-card">
        {photo.url ? (
          <img
            src={photo.url}
            alt={photo.caption || `Portfolio photo ${index + 1}`}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">Photo unavailable</div>
        )}
        <span className="absolute left-3 top-3 bg-background/80 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.2em] text-primary backdrop-blur">
          {index + 1}
        </span>
      </div>
      <div className="mt-4 flex gap-3">
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={200}
          placeholder="Add a caption"
          aria-label={`Caption for photo ${index + 1}`}
          className="w-full border-b border-input bg-transparent pb-2 text-sm focus:border-primary focus:outline-none"
        />
        <Button
          variant="quiet"
          size="sm"
          disabled={saveCaption.isPending || caption.trim() === photo.caption}
          onClick={submitCaption}
        >
          Save
        </Button>
      </div>
      {error && <span className="mt-2 text-xs text-destructive">{error}</span>}
      <div className="mt-3 flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label={`Move photo ${index + 1} earlier`} disabled={busy || index === 0} onClick={() => move.mutate(-1)}>
          <ArrowUp />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Move photo ${index + 1} later`}
          disabled={busy || index === photos.length - 1}
          onClick={() => move.mutate(1)}
        >
          <ArrowDown />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-auto text-destructive" aria-label={`Delete photo ${index + 1}`} disabled={busy}>
              <Trash2 />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
              <AlertDialogDescription>It will be removed from your portfolio permanently.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => remove.mutate()}>Delete photo</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

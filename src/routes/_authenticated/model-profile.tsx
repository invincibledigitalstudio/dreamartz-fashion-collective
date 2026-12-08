import { useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Loader2, Trash2, Upload, Link2, Sparkles, Compass, Clapperboard, Users } from "lucide-react";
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
  model: ModelProfileRow | null;
  photos: EditorPhoto[];
  avatarUrl: string | null;
};

const SIGNED_URL_SECONDS = 60 * 60;
const db = supabase as unknown as SupabaseClient;

const editorQuery = (userId: string) =>
  queryOptions({
    queryKey: ["model-editor", userId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<EditorData> => {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, account_type")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) throw profileError;
      const base = { accountType: profile?.account_type ?? null, fullName: profile?.full_name ?? "" };
      if (profile?.account_type !== "model") return { ...base, premiumActive: false, model: null, photos: [], avatarUrl: null };
      const { data: premiumRows, error: premiumError } = await db.rpc("get_my_premium_status");
      if (premiumError && !["PGRST202", "42883"].includes(premiumError.code)) throw premiumError;
      const premiumActive = !premiumError && ((premiumRows ?? []) as { is_active: boolean }[])[0]?.is_active === true;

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
        model,
        photos: (photos ?? []).map((p) => ({ ...p, url: urls.get(photoPreview(p)) ?? null })),
        avatarUrl: avatarPreview ? (urls.get(avatarPreview) ?? null) : null,
      };
    },
  });

export const Route = createFileRoute("/_authenticated/model-profile")({
  head: () => ({
    meta: [
      { title: "Model Profile Editor — DREAMARTZ" },
      { name: "description", content: "Edit your DREAMARTZ model profile, portfolio photos and privacy settings." },
      { property: "og:title", content: "Model Profile Editor — DREAMARTZ" },
      { property: "og:description", content: "Edit your DREAMARTZ model profile and portfolio." },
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

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Model profile</p>
      <h1 className="mt-6 text-5xl md:text-7xl">
        Your <em className="text-gold-gradient">portfolio.</em>
      </h1>
      <p className="mt-6 max-w-xl text-muted-foreground">
        Your name and city come from your{" "}
        <Link to="/account" className="text-primary underline-offset-4 hover:underline">
          account details
        </Link>
        .
      </p>

      {data.premiumActive && (
        <div className="mt-8 border border-primary/40 bg-card p-6">
          <p className="eyebrow text-primary">Premium portfolio sharing</p>
          <h2 className="mt-3 font-display text-2xl">Share your DREAMARTZ portfolio</h2>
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
      )}

      <div className="mt-14 space-y-16">
        <VisibilityPanel userId={user.id} model={data.model} />
        <AvatarPanel userId={user.id} model={data.model} avatarUrl={data.avatarUrl} fullName={data.fullName} />
        <DetailsForm userId={user.id} model={data.model} />
        <PortfolioPanel userId={user.id} photos={data.photos} maxPhotos={data.premiumActive ? PREMIUM_PORTFOLIO_PHOTOS : MAX_PORTFOLIO_PHOTOS} />
        <section className="border border-primary/30 bg-card p-6 md:p-9">
          <p className="eyebrow text-primary">Your DREAMARTZ journey</p>
          <h2 className="mt-3 font-display text-3xl md:text-4xl">Your profile is the beginning, not the finish line.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">While the community is growing, there are useful ways to build your presence, learn the industry and prepare for your next opportunity — even before your first message arrives.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <Link to="/explore" className="group border border-border p-5 transition-colors hover:border-primary/60"><Compass className="size-5 text-primary" /><h3 className="mt-3 font-display text-xl">Explore fashion & modelling</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Browse runway, portfolio, beauty, styling and behind-the-scenes inspiration.</p><span className="mt-4 block text-xs uppercase tracking-wider text-primary">Explore now ↗</span></Link>
            <Link to="/castings" className="group border border-border p-5 transition-colors hover:border-primary/60"><Clapperboard className="size-5 text-primary" /><h3 className="mt-3 font-display text-xl">Prepare for opportunities</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Check verified casting calls and learn what details to prepare before applying.</p><span className="mt-4 block text-xs uppercase tracking-wider text-primary">View opportunities ↗</span></Link>
            <Link to="/discover" className="group border border-border p-5 transition-colors hover:border-primary/60"><Users className="size-5 text-primary" /><h3 className="mt-3 font-display text-xl">Discover the community</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Find the brands, agencies and creative professionals joining DREAMARTZ.</p><span className="mt-4 block text-xs uppercase tracking-wider text-primary">Discover members ↗</span></Link>
            <Link to="/premium-models" className="group border border-border p-5 transition-colors hover:border-primary/60"><Sparkles className="size-5 text-primary" /><h3 className="mt-3 font-display text-xl">See Premium benefits</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Explore the founding offer, portfolio benefits and membership options.</p><span className="mt-4 block text-xs uppercase tracking-wider text-primary">Explore Premium ↗</span></Link>
          </div>
        </section>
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

function VisibilityPanel({ userId, model }: { userId: string; model: ModelProfileRow }) {
  const refresh = useRefreshProfile(userId);
  const access = pendingAccess(model.approval_status);
  const toggle = useMutation({
    mutationFn: async (isPublic: boolean) => {
      if (isPublic && !access.publish) throw new Error("Admin approval is required.");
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
          {!access.publish ? "Email verification is separate from Admin approval. You can edit your profile and upload private photos now. Publishing and member interactions stay unavailable until approval."
            : model.is_public
            ? "Anyone with the link can see your profile and portfolio photos."
            : "Only you can see your profile and photos. Turn this on when you're ready to be seen."}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-3 text-sm">
          <Switch
            checked={access.publish && model.is_public}
            disabled={toggle.isPending || !access.publish}
            onCheckedChange={(v) => toggle.mutate(v)}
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

function DetailsForm({ userId, model }: { userId: string; model: ModelProfileRow }) {
  const refresh = useRefreshProfile(userId);
  const [categories, setCategories] = useState<string[]>(model.categories ?? []);
  const [gender, setGender] = useState<string>(model.gender ?? "");
  const [showGender, setShowGender] = useState(model.show_gender);
  const [showAge, setShowAge] = useState(model.show_age);
  const [showHeight, setShowHeight] = useState(model.show_height);
  const [errors, setErrors] = useState<DetailErrors>({});

  const save = useMutation({
    mutationFn: async (values: ModelProfileInput) => {
      const { error } = await supabase.from("model_profiles").update(values).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Profile details saved");
    },
    onError: () => toast.error("We couldn't save your details. Please try again."),
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "").trim();
    const parsed = modelProfileSchema.safeParse({
      bio: str("bio"),
      experience_years: str("experience_years") || 0,
      categories,
      skills: parseTags(str("skills")),
      gender: gender || null,
      show_gender: showGender,
      birth_date: str("birth_date") || null,
      show_age: showAge,
      height_cm: str("height_cm") || null,
      show_height: showHeight,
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
      toast.error("Please check the highlighted fields");
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  }

  const toggleCategory = (c: string) =>
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-16">
      <Panel title="About you">
        <div className="max-w-3xl space-y-10">
          <label htmlFor="bio" className="block">
            <span className="eyebrow text-[0.6rem] text-muted-foreground">Biography</span>
            <textarea
              id="bio"
              name="bio"
              rows={6}
              maxLength={2000}
              defaultValue={model.bio}
              aria-invalid={errors.bio ? true : undefined}
              placeholder="Tell brands about your look, your work and what you love to shoot."
              className="mt-3 w-full resize-y border border-input bg-transparent p-4 text-base leading-relaxed placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            {errors.bio && <span className="mt-2 block text-xs text-destructive">{errors.bio}</span>}
          </label>

          <fieldset>
            <legend className="eyebrow text-[0.6rem] text-muted-foreground">Categories</legend>
            <div className="mt-4 flex flex-wrap gap-2">
              {MODEL_CATEGORIES.map((c) => {
                const on = categories.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleCategory(c)}
                    className={`eyebrow border px-4 py-2 text-[0.6rem] transition-colors ${
                      on ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground/70 hover:border-foreground/40"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-10 sm:grid-cols-2">
            <AuthField
              id="skills"
              name="skills"
              label="Skills (separate with commas)"
              placeholder="Catwalk, Acting, Classical dance"
              defaultValue={(model.skills ?? []).join(", ")}
              error={errors.skills}
            />
            <AuthField
              id="experience_years"
              name="experience_years"
              label="Years of experience"
              type="number"
              inputMode="numeric"
              min={0}
              max={80}
              defaultValue={model.experience_years}
              error={errors.experience_years}
            />
          </div>
        </div>
      </Panel>

      <Panel title="Personal details" intro="Choose what appears on your public page. Your birth date is never shown — only your age, if you allow it.">
        <div className="max-w-3xl space-y-10">
          <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
            <div>
              <span className="eyebrow text-[0.6rem] text-muted-foreground">Gender</span>
              <Select value={gender || "unset"} onValueChange={(v) => setGender(v === "unset" ? "" : v)}>
                <SelectTrigger aria-label="Gender" className="mt-2 h-12 rounded-none border-0 border-b border-input bg-transparent px-0 text-base shadow-none focus:ring-0">
                  <SelectValue placeholder="Prefer not to say" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unset">Prefer not to say</SelectItem>
                  {GENDERS.map((g) => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ShowToggle label="Show gender" checked={showGender} onChange={setShowGender} />
          </div>

          <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
            <AuthField id="birth_date" name="birth_date" label="Birth date" type="date" defaultValue={model.birth_date ?? ""} error={errors.birth_date} />
            <ShowToggle label="Show age" checked={showAge} onChange={setShowAge} />
          </div>

          <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
            <AuthField
              id="height_cm"
              name="height_cm"
              label="Height (cm)"
              type="number"
              inputMode="numeric"
              min={100}
              max={230}
              defaultValue={model.height_cm ?? ""}
              error={errors.height_cm}
            />
            <ShowToggle label="Show height" checked={showHeight} onChange={setShowHeight} />
          </div>
        </div>
      </Panel>

      <Panel title="Links" intro="Shown on your public page when provided.">
        <div className="grid max-w-3xl gap-10 sm:grid-cols-2">
          <AuthField
            id="instagram_url"
            name="instagram_url"
            label="Instagram"
            placeholder="@yourhandle or link"
            defaultValue={model.instagram_url ?? ""}
            error={errors.instagram_url}
          />
          <AuthField
            id="website_url"
            name="website_url"
            label="Website"
            placeholder="yourname.com"
            defaultValue={model.website_url ?? ""}
            error={errors.website_url}
          />
        </div>
      </Panel>

      <div className="border-t border-border pt-10">
        <Button type="submit" variant="luxe" size="xl" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save details"}
        </Button>
      </div>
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

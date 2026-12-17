import { useState } from "react";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Globe, Instagram, MapPin, Share2, Check, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getPublicModelProfile, type PublicModelProfile } from "@/lib/model-profile.functions";
import { genderLabel, isWebLink } from "@/lib/model-profile";
import { ProfileInteractions } from "@/components/site/ProfileInteractions";
import { toast } from "sonner";

const formatHeight = (totalInches: number) => {
  const roundedInches = Math.round(totalInches);
  const feet = Math.floor(roundedInches / 12);
  const inches = roundedInches % 12;
  return `${feet} ft ${inches} in`;
};
const formatMeasurement = (value: number) => `${Math.round(value)} in`;

const publicModelQuery = (modelId: string) =>
  queryOptions({
    queryKey: ["public-model", modelId],
    queryFn: () => getPublicModelProfile({ data: { modelId } }),
    staleTime: 5 * 60_000,
  });

export const Route = createFileRoute("/models/$modelId")({
  loader: async ({ context, params }) => {
    const profile = await context.queryClient.ensureQueryData(publicModelQuery(params.modelId));
    if (!profile) throw notFound();
    return { name: profile.full_name, city: profile.city, bio: profile.bio, avatarUrl: profile.avatar_url };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name || "Model"} — Model Portfolio · DreamArtz` : "Profile unavailable — DreamArtz";
    const description = loaderData
      ? (loaderData.bio || `Portfolio of ${loaderData.name}${loaderData.city ? `, model based in ${loaderData.city}` : ""}, on DreamArtz.`).slice(0, 155)
      : "This model profile is not available.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { property: "og:site_name", content: "DreamArtz" },
        ...(loaderData?.avatarUrl ? [{ property: "og:image", content: loaderData.avatarUrl }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData?.avatarUrl ? [{ name: "twitter:image", content: loaderData.avatarUrl }] : []),
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: ModelProfilePage,
  notFoundComponent: ProfileUnavailable,
  errorComponent: ProfileError,
});

function ProfileUnavailable() {
  return (
    <section className="container-luxe pb-24 pt-32 text-center md:pt-44">
      <p className="eyebrow text-primary">Model profile</p>
      <h1 className="mt-6 text-4xl md:text-6xl">This profile isn't available.</h1>
      <p className="mx-auto mt-6 max-w-md text-muted-foreground">
        It may be private, or the link may be incorrect.
      </p>
      <Button asChild variant="couture" size="xl" className="mt-10">
        <Link to="/discover">Discover talent</Link>
      </Button>
    </section>
  );
}

function ProfileError() {
  const router = useRouter();
  return (
    <section className="container-luxe pb-24 pt-32 text-center md:pt-44">
      <h1 className="text-4xl md:text-6xl">We couldn't load this profile.</h1>
      <Button variant="couture" size="xl" className="mt-10" onClick={() => void router.invalidate()}>
        Try again
      </Button>
    </section>
  );
}

function ModelProfilePage() {
  const { modelId } = Route.useParams();
  const { data: profile } = useSuspenseQuery(publicModelQuery(modelId));
  if (!profile) return <ProfileUnavailable />;

  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const showAvatar = Boolean(profile.avatar_url) && failedAvatarUrl !== profile.avatar_url;
  const location = [profile.city, profile.country].filter(Boolean).join(", ");
  const facts = [
    profile.experience_years > 0 && { label: "Experience", value: `${profile.experience_years} ${profile.experience_years === 1 ? "year" : "years"}` },
    profile.height_in != null && { label: "Height", value: formatHeight(profile.height_in) },
    profile.age_years !== null && profile.age_years !== undefined && { label: "Age", value: String(profile.age_years) },
    genderLabel(profile.gender) && { label: "Gender", value: genderLabel(profile.gender)! },
    profile.bust_in != null && { label: "Bust", value: formatMeasurement(profile.bust_in) },
    profile.chest_in != null && { label: "Chest", value: formatMeasurement(profile.chest_in) },
    profile.waist_in != null && { label: "Waist", value: formatMeasurement(profile.waist_in) },
    profile.hips_in != null && { label: "Hips", value: formatMeasurement(profile.hips_in) },
    profile.clothing_size && { label: "Clothing size", value: profile.clothing_size },
    profile.hair_colour && { label: "Hair", value: profile.hair_colour },
    profile.eye_colour && { label: "Eyes", value: profile.eye_colour },
  ].filter(Boolean) as { label: string; value: string }[];
  const instagram = isWebLink(profile.instagram_url) ? profile.instagram_url : null;
  const website = isWebLink(profile.website_url) ? profile.website_url : null;
  const initials = profile.full_name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <section className="border-b border-border pb-16 pt-28 md:pb-24 md:pt-40">
        <div className="container-luxe grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 lg:items-end">
          <div className="relative aspect-[3/4] w-full max-w-md overflow-hidden bg-card">
            {showAvatar ? (
              <img
                src={profile.avatar_url!}
                alt={`${profile.full_name}, model`}
                onError={() => setFailedAvatarUrl(profile.avatar_url)}
                fetchPriority="high"
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center font-display text-7xl text-primary/60">{initials || "DA"}</div>
            )}
          </div>
          <div>
            <p className="eyebrow animate-rise text-primary">Model</p>
            <div className="mt-5 flex flex-wrap items-center gap-4"><h1 className="animate-rise text-5xl leading-[1] md:text-7xl lg:text-8xl">{profile.full_name || "DreamArtz model"}</h1>{(profile.is_premium || profile.is_founding_member) && <span className="inline-flex items-center gap-2 border border-primary/40 bg-primary/10 px-4 py-2 text-[0.65rem] uppercase tracking-[0.18em] text-primary"><Crown className="size-3.5" />Premium</span>}</div>
            {location && (
              <p className="mt-6 flex items-center gap-2 text-sm uppercase tracking-[0.2em] text-muted-foreground">
                <MapPin className="size-4 text-primary" strokeWidth={1.25} /> {location}
              </p>
            )}
            {facts.length > 0 && (
              <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-border pt-8 sm:grid-cols-4">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt className="eyebrow text-[0.6rem] text-muted-foreground">{f.label}</dt>
                    <dd className="mt-2 font-display text-2xl">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(instagram || website) && (
              <div className="mt-10 flex flex-wrap gap-3">
                {instagram && (
                  <Button asChild variant="couture" size="lg">
                    <a href={instagram} target="_blank" rel="noopener noreferrer nofollow">
                      <Instagram /> Instagram
                    </a>
                  </Button>
                )}
                {website && (
                  <Button asChild variant="couture" size="lg">
                    <a href={website} target="_blank" rel="noopener noreferrer nofollow">
                      <Globe /> Website
                    </a>
                  </Button>
                )}
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button type="button" variant="luxe" size="lg" onClick={async () => {
                const url = window.location.href;
                const shareData = { title: profile.full_name + " — Portfolio | DreamArtz", text: "Explore " + profile.full_name + " on DreamArtz.", url };
                try {
                  if (navigator.share) await navigator.share(shareData);
                  else {
                    await navigator.clipboard.writeText(url);
                    toast.success("DreamArtz portfolio link copied.");
                  }
                } catch (error) {
                  if (error instanceof Error && error.name !== "AbortError") toast.error("Unable to share this portfolio right now.");
                }
              }}>
                <Share2 className="size-4" /> Share DreamArtz portfolio
              </Button>
              <Button type="button" variant="couture" size="lg" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  toast.success("DreamArtz portfolio link copied.");
                } catch {
                  toast.error("Please copy the portfolio address from your browser.");
                }
              }}>
                <Check className="size-4" /> Copy link
              </Button>
            </div>
            <ProfileInteractions modelId={profile.id} />
          </div>
        </div>
      </section>

      {(profile.bio || profile.categories.length > 0 || profile.skills.length > 0) && (
        <section className="container-luxe grid gap-12 py-16 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-20 md:py-24">
          <div>
            <p className="eyebrow text-primary">Biography</p>
            <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-foreground/85">
              {profile.bio || "This model hasn't added a biography yet."}
            </p>
          </div>
          <div className="space-y-10">
            {profile.categories.length > 0 && <TagList title="Categories" tags={profile.categories} />}
            {profile.skills.length > 0 && <TagList title="Skills" tags={profile.skills} />}
          </div>
        </section>
      )}

      <section className="container-luxe border-t border-border py-16 md:py-24">
        <p className="eyebrow text-primary">Portfolio</p>
        {profile.photos.length === 0 ? (
          <p className="mt-6 text-muted-foreground">No portfolio photos yet.</p>
        ) : (
          <PortfolioGallery name={profile.full_name} photos={profile.photos} />
        )}
      </section>
    </>
  );
}

function TagList({ title, tags }: { title: string; tags: string[] }) {
  return (
    <div>
      <p className="eyebrow text-[0.6rem] text-muted-foreground">{title}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {tags.map((t) => (
          <li key={t} className="eyebrow border border-border px-3 py-2 text-[0.6rem] text-foreground/80">
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

type GalleryPhoto = PublicModelProfile["photos"][number];

/** Gallery shows thumbnails only; the full-resolution file is fetched when a visitor opens a photo. */
function PortfolioGallery({ name, photos }: { name: string; photos: GalleryPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : photos[open];
  const step = (d: -1 | 1) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length));
  const alt = (p: GalleryPhoto, i: number) => p.caption || `Portfolio photo ${i + 1} of ${name}`;

  return (
    <>
      <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3 md:gap-6">
        {photos.map((p, i) => (
          <figure key={p.id} className="mb-4 break-inside-avoid md:mb-6">
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Open ${alt(p, i)}`}
            >
              <img
                src={p.thumbUrl}
                alt={alt(p, i)}
                width={p.width ?? undefined}
                height={p.height ?? undefined}
                loading={i < 3 ? "eager" : "lazy"}
                decoding="async"
                className="h-auto w-full bg-card object-cover"
              />
            </button>
            {p.caption && <figcaption className="mt-3 text-sm text-muted-foreground">{p.caption}</figcaption>}
          </figure>
        ))}
      </div>

      <Dialog open={current != null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent
          className="max-w-[min(96vw,1400px)] gap-0 border-border bg-background p-3 sm:rounded-none md:p-6"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") step(-1);
            if (e.key === "ArrowRight") step(1);
          }}
        >
          {current && open !== null && (
            <>
              <DialogTitle className="sr-only">{alt(current, open)}</DialogTitle>
              <DialogDescription className="sr-only">
                Photo {open + 1} of {photos.length}. Use the arrow keys to browse.
              </DialogDescription>
              <img
                key={current.id}
                src={current.fullUrl}
                alt={alt(current, open)}
                width={current.width ?? undefined}
                height={current.height ?? undefined}
                decoding="async"
                className="mx-auto max-h-[80vh] w-auto max-w-full bg-card object-contain"
                style={{ backgroundImage: `url("${current.thumbUrl}")`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" }}
              />
              <div className="mt-4 flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">{current.caption}</p>
                {photos.length > 1 && (
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="eyebrow text-[0.6rem] text-muted-foreground">
                      {open + 1} / {photos.length}
                    </span>
                    <Button variant="ghost" size="icon" aria-label="Previous photo" onClick={() => step(-1)}>
                      <ChevronLeft />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Next photo" onClick={() => step(1)}>
                      <ChevronRight />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

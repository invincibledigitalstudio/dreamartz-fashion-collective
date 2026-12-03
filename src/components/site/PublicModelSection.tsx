import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Crown } from "lucide-react";
import { getPublicModelDirectory } from "@/lib/public-models.functions";
import { cn } from "@/lib/utils";

type Section = "premium" | "new";

export function PublicModelSection({
  section,
  className,
}: {
  section: Section;
  className?: string;
}) {
  const premium = section === "premium";
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["public-model-directory", section],
    queryFn: () => getPublicModelDirectory({ data: { section } }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const intro = premium
    ? "Discover approved women, men and non-binary models with an active DREAMARTZ Premium membership."
    : "Meet the newest women, men and non-binary models joining the DREAMARTZ community.";

  return (
    <section className={cn("py-20 md:py-28", className)}>
      <div className="container-luxe">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="eyebrow text-primary">{premium ? "Featured talent" : "Fresh faces"}</p>
            <h2 className="mt-4 text-4xl leading-tight md:text-6xl">
              {premium ? (
                <>
                  Premium <em className="text-gold-gradient">talent.</em>
                </>
              ) : (
                <>
                  Meet the <em className="text-primary">newest talent.</em>
                </>
              )}
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{intro}</p>
          </div>
          <Link to="/discover" className="eyebrow inline-flex items-center gap-2 text-primary hover:underline">
            Discover all models <ArrowUpRight className="size-4" />
          </Link>
        </div>

        {isPending ? (
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="aspect-[3/4] animate-pulse bg-card" />
            ))}
          </div>
        ) : isError ? (
          <p role="status" className="mt-10 border-y border-border py-8 text-sm text-muted-foreground">
            Model profiles will appear here once the DREAMARTZ member database is available.
          </p>
        ) : data.length === 0 ? (
          <p className="mt-10 border-y border-border py-8 font-display text-2xl text-muted-foreground">
            {premium
              ? "No active Premium model profiles are available yet."
              : "No approved public model profiles are available yet."}
          </p>
        ) : (
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {data.slice(0, 8).map((model) => {
              const initials = model.full_name
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <Link
                  key={model.id}
                  to="/models/$modelId"
                  params={{ modelId: model.id }}
                  className="group relative block overflow-hidden bg-card"
                >
                  <div className="aspect-[3/4] overflow-hidden bg-muted">
                    {model.avatar_url ? (
                      <img
                        src={model.avatar_url}
                        alt={model.full_name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center font-display text-5xl text-primary/70">
                        {initials || "DA"}
                      </div>
                    )}
                  </div>
                  {model.is_premium ? (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 bg-ink px-2 py-1 text-[0.58rem] uppercase tracking-wider text-gold">
                      <Crown className="size-3" /> Premium
                    </span>
                  ) : model.is_founding_member ? (
                    <span className="absolute left-3 top-3 bg-ink px-2 py-1 text-[0.58rem] uppercase tracking-wider text-gold">
                      Founding member
                    </span>
                  ) : null}
                  <div className="p-4 md:p-5">
                    <h3 className="truncate font-display text-xl md:text-2xl">{model.full_name}</h3>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {[model.city, model.country].filter(Boolean).join(", ") || "India"}
                    </p>
                    {model.categories.length > 0 && (
                      <p className="mt-3 truncate text-[0.62rem] uppercase tracking-wider text-primary">
                        {model.categories.slice(0, 2).join(" · ")}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

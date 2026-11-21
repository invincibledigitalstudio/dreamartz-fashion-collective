import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shown wherever models would be listed while no approved, public model profiles are available. */
export function ModelsEmptyState({ tone = "default", className }: { tone?: "default" | "ivory"; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center border px-6 py-16 text-center md:py-24",
        tone === "ivory" ? "border-ink/15" : "border-border",
        className,
      )}
    >
      <Sparkles className="size-6 text-primary" strokeWidth={1.25} aria-hidden />
      <p className="mt-6 max-w-xl font-display text-3xl leading-tight md:text-4xl">
        No models available yet. Be among the first to join DREAMARTZ.
      </p>
      <Button asChild variant={tone === "ivory" ? "ink" : "luxe"} size="xl" className="mt-10">
        <Link to="/join" search={{ type: "model" }}>
          Join as a model
        </Link>
      </Button>
    </div>
  );
}

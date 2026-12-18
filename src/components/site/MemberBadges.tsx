import { Crown, Award } from "lucide-react";
import { memberBadges } from "@/lib/member-badges";

export function MemberBadges({ premium, founding }: { premium?: boolean; founding?: boolean }) {
  const badges = memberBadges(premium, founding);
  if (!badges.length) return null;
  return <div className="flex flex-wrap items-center gap-2">
    {badges.map(badge => badge === "premium" ?
      <span key={badge} className="inline-flex items-center gap-1.5 border border-primary/60 bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground"><Crown aria-hidden="true" className="size-3.5 shrink-0" />Premium</span> :
      <span key={badge} className="inline-flex items-center gap-1.5 rounded-full border border-foreground/50 bg-background/95 px-2.5 py-1.5 text-xs text-foreground"><Award aria-hidden="true" className="size-3.5 shrink-0" />Founding Member</span>)}
  </div>;
}

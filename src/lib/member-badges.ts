export type MemberBadge = "premium" | "founding";
/** These flags must come from trusted RPC projections, never user metadata. */
export function memberBadges(premium: unknown, founding: unknown): MemberBadge[] {
  return [...(premium === true ? ["premium" as const] : []), ...(founding === true ? ["founding" as const] : [])];
}
export function premiumStatus(status: string, startsAt: string, endsAt: string, now = Date.now()) {
  if (status !== "active") return status;
  if (Date.parse(endsAt) <= now) return "expired";
  if (Date.parse(startsAt) > now) return "scheduled";
  return "active";
}

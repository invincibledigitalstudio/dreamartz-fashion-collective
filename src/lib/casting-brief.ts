import { z } from "zod";

export const roughDetailsSchema = z.object({
  details: z
    .string()
    .trim()
    .min(30, "Add a little more detail — at least a sentence or two")
    .max(4000, "Keep it under 4,000 characters"),
});

// Strict-output friendly: every field required, unknowns are null.
export const castingBriefSchema = z.object({
  title: z.string(),
  summary: z.string(),
  project_type: z.string(),
  brand_name: z.string().nullable(),
  location: z.string().nullable(),
  shoot_dates: z.string().nullable(),
  application_deadline: z.string().nullable(),
  compensation: z.string().nullable(),
  usage_rights: z.string().nullable(),
  roles: z.array(
    z.object({
      title: z.string(),
      gender: z.string().nullable(),
      age_range: z.string().nullable(),
      look: z.string(),
      requirements: z.array(z.string()),
    }),
  ),
  application_requirements: z.array(z.string()),
  notes_for_talent: z.string().nullable(),
  missing_details: z.array(z.string()),
});

export type CastingBrief = z.infer<typeof castingBriefSchema>;

export type CastingBriefResult = { ok: true; brief: CastingBrief } | { ok: false; error: string };

export function briefToText(b: CastingBrief): string {
  const line = (label: string, v: string | null) => (v ? `${label}: ${v}` : null);
  return [
    b.title.toUpperCase(),
    b.summary,
    "",
    line("Project", b.project_type),
    line("Brand", b.brand_name),
    line("Location", b.location),
    line("Shoot dates", b.shoot_dates),
    line("Apply by", b.application_deadline),
    line("Compensation", b.compensation),
    line("Usage", b.usage_rights),
    "",
    "ROLES",
    ...b.roles.flatMap((r) => [
      `• ${r.title}${[r.gender, r.age_range].filter(Boolean).length ? ` (${[r.gender, r.age_range].filter(Boolean).join(", ")})` : ""}`,
      `  ${r.look}`,
      ...r.requirements.map((q) => `  – ${q}`),
    ]),
    "",
    b.application_requirements.length ? "HOW TO APPLY" : null,
    ...b.application_requirements.map((q) => `• ${q}`),
    b.notes_for_talent ? `\n${b.notes_for_talent}` : null,
  ]
    .filter((x) => x !== null)
    .join("\n");
}

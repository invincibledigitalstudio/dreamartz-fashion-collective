import { PageHero } from "./PageHero";

export function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
}) {
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} />
      <section className="container-luxe grid gap-12 py-16 md:grid-cols-12 md:py-24">
        <aside className="md:col-span-4">
          <p className="eyebrow text-[0.6rem] text-muted-foreground">Last updated · November 2026</p>
          <p className="mt-4 border border-primary/40 p-4 text-sm text-foreground/75">
            This is a draft summary while DreamArtz is being built. The full legal text will be published before
            accounts open.
          </p>
        </aside>
        <div className="space-y-12 md:col-span-8">
          {sections.map((s, i) => (
            <article key={s.heading} className="border-t border-border pt-8">
              <span className="font-display text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
              <h2 className="mt-3 text-3xl">{s.heading}</h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">{s.body}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

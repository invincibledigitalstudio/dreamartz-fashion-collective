export function PageHero({
  eyebrow,
  title,
  intro,
  image,
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro: string;
  image?: string;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border pt-32 pb-16 md:pt-44 md:pb-24">
      {image && (
        <>
          <img src={image} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-veil" />
          <div className="absolute inset-0 bg-fade-up" />
        </>
      )}
      <div className="container-luxe relative">
        <p className="eyebrow animate-rise text-primary">{eyebrow}</p>
        <h1 className="mt-6 max-w-4xl animate-rise text-5xl leading-[1] md:text-7xl lg:text-8xl">{title}</h1>
        <p className="mt-8 max-w-xl animate-rise text-base leading-relaxed text-muted-foreground md:text-lg">
          {intro}
        </p>
      </div>
    </section>
  );
}

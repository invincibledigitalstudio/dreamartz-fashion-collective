import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="DreamArtz home"
      className={cn("group inline-flex items-baseline font-display text-xl tracking-[0.28em] md:text-2xl", className)}
    >
      <span>DREAM</span>
      <span className="text-gold-gradient">ARTZ</span>
      <span className="ml-1 inline-block size-1 rounded-full bg-primary transition-transform duration-500 group-hover:scale-150" />
    </Link>
  );
}

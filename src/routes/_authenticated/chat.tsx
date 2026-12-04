import { createFileRoute, Link } from "@tanstack/react-router";
import { LockKeyhole, MessageSquare, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [
    { title: "Member Chat — DREAMARTZ" },
    { name: "description", content: "The private member messaging space for DREAMARTZ fashion professionals. Secure messaging is being prepared." },
    { property: "og:title", content: "Member Chat — DREAMARTZ" },
    { property: "og:description", content: "Secure member messaging is being prepared for DREAMARTZ." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ChatPage,
});

function ChatPage() {
  return <section className="container-luxe pb-24 pt-28 md:pt-40">
    <p className="eyebrow text-primary">Member connections</p>
    <h1 className="mt-5 text-5xl md:text-7xl">Chat.</h1>
    <div className="mt-12 grid border-y border-border md:min-h-[28rem] md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <aside className="border-b border-border py-8 md:border-b-0 md:border-r md:pr-8">
        <h2 className="flex items-center gap-3 text-2xl"><Users className="size-5 text-primary" />Conversations</h2>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">No conversations yet. Member messaging is being prepared.</p>
      </aside>
      <div className="flex flex-col items-center justify-center px-4 py-14 text-center md:px-12">
        <MessageSquare className="size-12 text-primary" strokeWidth={1} />
        <h2 className="mt-6 text-3xl md:text-4xl">Good connections take care.</h2>
        <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">Secure messaging is being prepared. You cannot send or receive messages yet.</p>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0" />Your private contact details are not shared here.</p>
        <Button asChild variant="couture" size="lg" className="mt-8"><Link to="/account">My account</Link></Button>
      </div>
    </div>
  </section>;
}
import { createClient } from "@supabase/supabase-js";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type ChatMessage = {
  id: string;
  sender_id: string;
  recipient_id: string;
  sender_name_snapshot: string;
  recipient_name_snapshot: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

const chatDb = supabase as unknown as ReturnType<typeof createClient>;

export const Route = createFileRoute("/_authenticated/inbox")({
  head: () => ({
    meta: [
      { title: "Messages — DREAMARTZ" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InboxPage,
});

function InboxPage() {
  const { user } = Route.useRouteContext();
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["message-inbox", user.id],
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data: messages, error } = await chatDb
        .from("messages")
        .select("id,sender_id,recipient_id,sender_name_snapshot,recipient_name_snapshot,body,created_at,read_at")
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (messages ?? []) as ChatMessage[];
    },
    refetchInterval: 10_000,
  });

  const seen = new Set<string>();
  const conversations = data.flatMap((message) => {
    const partnerId = message.sender_id === user.id ? message.recipient_id : message.sender_id;
    if (seen.has(partnerId)) return [];
    seen.add(partnerId);
    return [{
      partnerId,
      partnerName: message.sender_id === user.id ? message.recipient_name_snapshot : message.sender_name_snapshot,
      latestMessage: message.body,
      createdAt: message.created_at,
    }];
  });

  return (
    <section className="container-luxe min-h-[75vh] pb-24 pt-32 md:pt-40">
      <p className="eyebrow text-primary">Your conversations</p>
      <h1 className="mt-4 text-5xl md:text-7xl">Messages.</h1>
      <p className="mt-5 max-w-xl text-sm text-muted-foreground">Private conversations with members across the DREAMARTZ community.</p>

      <div className="mt-12 border-y border-border">
        {isPending ? (
          <p className="py-10 text-sm text-muted-foreground">Loading your messages…</p>
        ) : isError ? (
          <p role="status" className="py-10 text-sm text-muted-foreground">Your inbox is not available yet. Please try again after the messaging database has been configured.</p>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-start gap-5 py-12">
            <MessageCircle className="size-7 text-primary" strokeWidth={1.2} />
            <div>
              <h2 className="font-display text-2xl">No conversations yet.</h2>
              <p className="mt-2 max-w-lg text-sm text-muted-foreground">Visit an approved model profile and choose Chat to start a professional conversation.</p>
            </div>
            <Button asChild variant="luxe" size="lg">
              <Link to="/discover">Discover models</Link>
            </Button>
          </div>
        ) : (
          conversations.map((conversation) => (
            <Link
              key={conversation.partnerId}
              to="/messages"
              search={{ with: conversation.partnerId }}
              className="flex flex-col gap-2 border-b border-border py-6 transition-colors last:border-b-0 hover:bg-card/60 sm:flex-row sm:items-center sm:justify-between sm:px-4"
            >
              <div className="min-w-0">
                <h2 className="font-display text-2xl">{conversation.partnerName || "DREAMARTZ member"}</h2>
                <p className="mt-1 truncate text-sm text-muted-foreground">{conversation.latestMessage}</p>
              </div>
              <time className="shrink-0 text-xs text-muted-foreground">
                {new Date(conversation.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type ChatPartner = { id: string; full_name: string; account_type: string | null; city: string | null; country: string };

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

// The migration adds the messages table. Keep this client untyped until database
// types are regenerated from the applied external Supabase schema.
const chatDb = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/messages")({
  validateSearch: z.object({ with: z.string().uuid() }),
  loader: async ({ location, context }) => {
    const recipientId = new URLSearchParams(location.searchStr).get("with");
    if (!recipientId || !z.string().uuid().safeParse(recipientId).success || recipientId === context.user.id) {
      throw redirect({ to: "/discover" });
    }
    const { data, error } = await chatDb.rpc("get_chat_partner", { _member_id: recipientId });
    if (error || !data?.[0]) throw redirect({ to: "/inbox" });
    return { recipient: data[0] as ChatPartner };
  },
  head: () => ({
    meta: [
      { title: "Messages — DREAMARTZ" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { user } = Route.useRouteContext();
  const { recipient } = Route.useLoaderData();
  const { with: recipientId } = Route.useSearch();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [limitReached, setLimitReached] = useState(false);

  const conversation = useQuery({
    queryKey: ["conversation", user.id, recipientId],
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data, error } = await chatDb
        .from("messages")
        .select("id,sender_id,recipient_id,sender_name_snapshot,recipient_name_snapshot,body,created_at,read_at")
        .or(`and(sender_id.eq.${user.id},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${user.id})`)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
    refetchInterval: 10_000,
  });

  const sendMessage = useMutation({
    mutationFn: async (message: string) => {
      const { error } = await chatDb.from("messages").insert({
        sender_id: user.id,
        recipient_id: recipientId,
        body: message,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      setLimitReached(false);
      void queryClient.invalidateQueries({ queryKey: ["conversation", user.id, recipientId] });
    },
    onError: (error: Error) => {
      if (error.message.includes("CHAT_DAILY_LIMIT_REACHED")) {
        setLimitReached(true);
        return;
      }
      toast.error("Your message could not be sent. Please try again.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = body.trim();
    if (!message || message.length > 2000 || sendMessage.isPending || limitReached) return;
    sendMessage.mutate(message);
  }

  return (
    <section className="container-luxe min-h-[80vh] pb-24 pt-32 md:pt-40">
      <Link to="/inbox" className="eyebrow inline-flex items-center gap-2 text-primary hover:underline">
        <ArrowLeft className="size-3" /> Back to messages
      </Link>
      <div className="mt-8 flex items-center gap-4 border-b border-border pb-6">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-card text-primary">
          <MessageCircle className="size-5" />
        </div>
        <div>
          <p className="eyebrow text-primary">{recipient.account_type ? recipient.account_type.replace("_", " ") : "Member"} · Private conversation</p>
          <h1 className="mt-1 font-display text-3xl">{recipient.full_name}</h1>
          <p className="mt-1 text-xs text-muted-foreground">{[recipient.city, recipient.country].filter(Boolean).join(", ")}</p>
        </div>
      </div>

      <div className="mt-8 min-h-[20rem] space-y-4 border border-border bg-card/40 p-4 md:p-6">
        {conversation.isPending ? (
          <p className="text-sm text-muted-foreground">Loading conversation…</p>
        ) : conversation.isError ? (
          <p role="status" className="text-sm text-muted-foreground">
            Chat is not available yet. Please try again after the DREAMARTZ messaging service has been configured.
          </p>
        ) : conversation.data.length === 0 ? (
          <div className="flex min-h-[18rem] flex-col items-center justify-center text-center">
            <MessageCircle className="size-7 text-primary" strokeWidth={1.2} />
            <p className="mt-4 font-display text-2xl">Start a conversation</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Keep your messages respectful and focused on genuine professional opportunities.</p>
          </div>
        ) : (
          conversation.data.map((message) => {
            const own = message.sender_id === user.id;
            return (
              <div key={message.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-4 py-3 ${own ? "bg-ink text-ivory" : "border border-border bg-background"}`}>
                  <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                  <p className={`mt-2 text-[0.62rem] ${own ? "text-ivory/60" : "text-muted-foreground"}`}>
                    {new Date(message.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {limitReached && (
        <div role="status" className="mt-5 border border-primary/40 p-5">
          <p className="font-display text-2xl">You’ve reached today’s message limit.</p>
          <p className="mt-2 text-sm text-muted-foreground">Upgrade to Premium for unlimited chat. Paid checkout is not active yet, and your Regular message limit will reset tomorrow.</p>
          <Link to="/premium" className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline">Explore Premium benefits</Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Write a professional message…"
          disabled={limitReached || conversation.isError}
          className="min-h-14 flex-1 resize-y border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary disabled:opacity-50"
        />
        <Button type="submit" variant="luxe" size="xl" disabled={!body.trim() || sendMessage.isPending || limitReached || conversation.isError}>
          <Send className="mr-2 size-4" /> {sendMessage.isPending ? "Sending…" : "Send"}
        </Button>
      </form>
      <p className="mt-3 text-xs text-muted-foreground">Regular members have a 10-message daily limit. Active Premium members have unlimited chat.</p>
    </section>
  );
}

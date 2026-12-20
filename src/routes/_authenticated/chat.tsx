import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LockKeyhole, MessageSquare, Send, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useMemberApproval } from "@/hooks/use-member-approval";

const db = supabase as unknown as SupabaseClient;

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
type Partner = { id: string; full_name: string; account_type: string | null; city: string | null; country: string };

function formatAccountType(accountType: string | null | undefined) {
  return accountType ? accountType.replaceAll("_", " ") : "DreamArtz member";
}

export const Route = createFileRoute("/_authenticated/chat")({
  validateSearch: (search: Record<string, unknown>): { to?: string } => {
    const to = search["to"];
    return typeof to === "string" && /^[0-9a-f-]{36}$/i.test(to) ? { to } : {};
  },
  head: () => ({ meta: [
    { title: "Member Chat — DreamArtz" },
    { name: "description", content: "Private messaging for DreamArtz members." },
    { name: "robots", content: "noindex" },
    { property: "og:title", content: "Member Chat — DreamArtz" },
    { property: "og:description", content: "Private messaging for approved DreamArtz members." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ChatPage,
});

function ChatPage() {
  const { session } = useAuth();
  const { to } = Route.useSearch();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const approval = useMemberApproval(userId);
  const adminAccess = useQuery({
    queryKey: ["chat-admin-access", userId],
    queryFn: async () => {
      const [{ data: superAdmin }, { data: chatReviewer }] = await Promise.all([
        db.rpc("is_platform_admin"),
        db.rpc("has_admin_permission", { _permission: "review_chats" }),
      ]);
      return Boolean(superAdmin || chatReviewer);
    },
    enabled: Boolean(userId), retry: false,
  });
  const canChat = approval.access.chat || adminAccess.data === true;
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  const conversations = useQuery({
    queryKey: ["member-chat-conversations", userId],
    enabled: !!userId && canChat,
    queryFn: async () => {
      const { data, error } = await db.from("messages").select("*")
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
    retry: false,
  });

  const partnerIds = useMemo(() => {
    if (!userId) return [];
    return [...new Set((conversations.data ?? []).map((m) => m.sender_id === userId ? m.recipient_id : m.sender_id))];
  }, [conversations.data, userId]);

  const partners = useQuery({
    queryKey: ["member-chat-partners", partnerIds.join(",")],
    enabled: partnerIds.length > 0 && canChat,
    queryFn: async () => {
      const rows = await Promise.all(partnerIds.map(async (id) => {
        const { data, error } = await db.rpc("get_chat_partner", { _member_id: id });
        if (error) throw error;
        return ((data ?? []) as Partner[])[0] ?? null;
      }));
      return rows.filter((item): item is Partner => !!item);
    },
    retry: false,
  });

  const activeId = to ?? partners.data?.[0]?.id;
  const activePartner = useQuery({
    queryKey: ["member-chat-partner", activeId],
    enabled: !!activeId && canChat,
    queryFn: async () => {
      const { data, error } = await db.rpc("get_chat_partner", { _member_id: activeId });
      if (error) throw error;
      return ((data ?? []) as Partner[])[0] ?? null;
    },
    retry: false,
  });

  const messages = useQuery({
    queryKey: ["member-chat-thread", userId, activeId],
    enabled: !!userId && !!activeId && canChat,
    queryFn: async () => {
      const { data, error } = await db.from("messages").select("*")
        .or(`and(sender_id.eq.${userId},recipient_id.eq.${activeId}),and(sender_id.eq.${activeId},recipient_id.eq.${userId})`)
        .order("created_at", { ascending: true }).limit(300);
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
    retry: false,
  });

  useEffect(() => {
    if (!userId || !canChat) return;
    const channel = supabase.channel(`dreamartz-chat-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["member-chat-conversations", userId] });
        void queryClient.invalidateQueries({ queryKey: ["member-chat-thread", userId] });
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, queryClient, canChat]);

  useEffect(() => {
    if (!userId || !activeId || !canChat || !messages.data?.length) return;
    void db.from("messages").update({ read_at: new Date().toISOString() })
      .eq("recipient_id", userId)
      .eq("sender_id", activeId)
      .is("read_at", null)
      .then(({ error }) => {
        if (!error) {
          void queryClient.invalidateQueries({ queryKey: ["member-chat-conversations", userId] });
        }
      });
  }, [userId, activeId, canChat, messages.data?.length, queryClient]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !userId || !activeId || sending || !canChat) return;
    setSending(true);
    setNotice("");
    const { error } = await db.from("messages").insert({
      sender_id: userId,
      recipient_id: activeId,
      body,
    });
    setSending(false);
    if (error) {
      if (error.message.includes("CHAT_DAILY_LIMIT_REACHED") || error.hint?.includes("10 messages")) {
        setNotice("You have reached your 10-message daily limit. Upgrade to Premium for unlimited chat.");
      } else {
        setNotice(error.message || "Your message could not be sent. Please try again.");
      }
      return;
    }
    setDraft("");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["member-chat-conversations", userId] }),
      queryClient.invalidateQueries({ queryKey: ["member-chat-thread", userId, activeId] }),
    ]);
  }

  if (!canChat) return <section className="container-luxe pb-24 pt-32 md:pt-44">
    <LockKeyhole className="size-8 text-primary" />
    <h1 className="mt-6 text-5xl">Your connections start here.</h1>
    <p role="status" className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">{approval.isLoading ? "Checking your member access…" : approval.data?.approval_status === "pending" ? "Your 24-hour provisional access has ended. Chat will be available again when an administrator approves your account. You can continue building your private profile in the meantime." : "Chat is unavailable because your account is not currently approved. You can continue building your private profile while the review is resolved."}</p>
    <Button asChild variant="luxe" className="mt-8"><Link to="/account">Continue Building Profile</Link></Button>
  </section>;

  return (
    <section className="container-luxe pb-24 pt-28 md:pt-40">
      <p className="eyebrow text-primary">Member connections</p>
      <h1 className="mt-5 text-5xl md:text-7xl">Chat.</h1>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">Send private messages to DreamArtz members and the administration team. Regular members can send 10 messages per day; Premium members have unlimited messaging.</p>
      <div className="mt-10 grid min-h-[32rem] border-y border-border md:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
        <aside className="border-b border-border py-6 md:border-b-0 md:border-r md:pr-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl"><MessageSquare className="size-5 text-primary" />Conversations</h2>
            <Button variant="ghost" size="icon" aria-label="Refresh conversations" onClick={() => void conversations.refetch()}><RefreshCw className="size-4" /></Button>
          </div>
          {conversations.isLoading && <p className="mt-5 text-sm text-muted-foreground">Loading conversations…</p>}
          {conversations.isError && <p role="alert" className="mt-5 text-sm text-destructive">Could not load conversations. Please refresh.</p>}
          <div className="mt-5 space-y-2">
            {partners.data?.map((partner) => (
              <a key={partner.id} href={`/chat?to=${partner.id}`} className={`block border p-4 transition-colors ${activeId === partner.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}>
                <span className="block font-medium">{partner.full_name}</span>
                <span className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{formatAccountType(partner.account_type)}{partner.city ? ` · ${partner.city}` : ""}</span>{(() => { const count = (conversations.data ?? []).filter((item) => item.sender_id === partner.id && item.recipient_id === userId && !item.read_at).length; return count > 0 ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{count > 99 ? "99+" : count} new</span> : null; })()}</span>
              </a>
            ))}
            {!conversations.isLoading && (conversations.data?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">No conversations yet. Open an approved model profile or use the Admin contact option to start a conversation.</p>}
          </div>
        </aside>
        <div className="flex min-h-[30rem] flex-col py-6 md:pl-7">
          {activeId && activePartner.data ? (
            <>
              <div className="border-b border-border pb-4">
                <h2 className="font-display text-2xl">{activePartner.data.full_name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{formatAccountType(activePartner.data.account_type)}</p>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto py-6">
                {messages.isLoading && <p className="text-sm text-muted-foreground">Loading messages…</p>}
                {messages.data?.map((message) => {
                  const mine = message.sender_id === userId;
                  return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] px-4 py-3 ${mine ? "bg-primary/15" : "bg-card border border-border"}`}>
                      <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                      <time className="mt-2 block text-[0.65rem] text-muted-foreground">{new Date(message.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</time>
                    </div>
                  </div>;
                })}
                {messages.data?.length === 0 && <p className="text-center text-sm text-muted-foreground">Start the conversation with a friendly introduction.</p>}
              </div>
              <form onSubmit={sendMessage} className="border-t border-border pt-5">
                <label htmlFor="chat-message" className="sr-only">Write a message</label>
                <div className="flex gap-2">
                  <textarea id="chat-message" rows={2} maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" className="min-h-12 flex-1 resize-y border border-border bg-background p-3 text-sm" />
                  <Button type="submit" variant="luxe" disabled={sending || !draft.trim()} aria-label="Send message"><Send className="size-4" />{sending ? "Sending…" : "Send"}</Button>
                </div>
                <p className="mt-2 text-right text-xs text-muted-foreground">{draft.length}/2000</p>
              </form>
            </>
          ) : to ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <LockKeyhole className="size-10 text-primary" />
              <p className="mt-5 max-w-md text-sm text-muted-foreground">This member is not available for messaging. Only approved public models, existing conversation partners, or authorised administration accounts can be contacted.</p>
              <Button asChild variant="couture" className="mt-6"><Link to="/discover">Discover talent</Link></Button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <MessageSquare className="size-10 text-primary" />
              <h2 className="mt-5 font-display text-3xl">Your conversations.</h2>
              <p className="mt-3 max-w-md text-sm text-muted-foreground">Choose a conversation from the left, or start one from an approved public model profile.</p>
            </div>
          )}
          {notice && <p role="status" className="mt-4 border border-border p-4 text-sm text-muted-foreground">{notice}</p>}
          <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4" />Private contact details are never shared in chat.</p>
        </div>
      </div>
    </section>
  );
}

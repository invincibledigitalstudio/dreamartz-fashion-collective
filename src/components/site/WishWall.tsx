import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { getPublicModelAvatarUrls } from "@/lib/public-model-avatars";

type WishPost = {
  id: string;
  user_id: string;
  body: string;
  display_name: string;
  avatar_path: string | null;
  created_at: string;
  avatar_url?: string | null;
};

const db = supabase as any;

export function WishWall() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    let active = true;
    if (!userId) { setIsAdmin(false); return; }
    void db.rpc("has_admin_permission", { _permission: "moderate_content" })
      .then(({ data, error }: { data: boolean | null; error: unknown }) => {
        if (active) setIsAdmin(!error && data === true);
      });
    return () => { active = false; };
  }, [userId]);

  const posts = useQuery({
    queryKey: ["dreamartz-wish-wall"],
    queryFn: async () => {
      const { data, error } = await db.from("wish_wall_posts")
        .select("id,user_id,body,display_name,avatar_path,created_at")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      const rows = (data ?? []) as WishPost[];
      const avatarUrls = await getPublicModelAvatarUrls(rows.filter((row) => row.avatar_path).map((row) => row.user_id));
      return rows.map((row) => ({ ...row, avatar_url: avatarUrls.get(row.user_id) ?? null }));
    },
    staleTime: 15_000,
    retry: false,
  });

  useEffect(() => {
    const channel = supabase.channel("dreamartz-wish-wall-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "wish_wall_posts" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["dreamartz-wish-wall"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  const addWish = useMutation({
    mutationFn: async (body: string) => {
      if (!userId) throw new Error("Please sign in to post a wish.");
      const { error } = await db.from("wish_wall_posts").insert({ user_id: userId, body });
      if (error) throw error;
    },
    onSuccess: () => {
      setMessage("");
      void queryClient.invalidateQueries({ queryKey: ["dreamartz-wish-wall"] });
      toast.success("Your wish has been shared!");
    },
    onError: (error: Error) => toast.error(error.message || "Your wish could not be posted."),
  });

  const removeWish = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("wish_wall_posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dreamartz-wish-wall"] });
      toast.success("Wish removed.");
    },
    onError: (error: Error) => toast.error(error.message || "Could not remove this wish."),
  });

  const formattedPosts = useMemo(() => posts.data ?? [], [posts.data]);

  return (
    <section id="dreamartz-wishes" className="relative overflow-hidden border-y border-amber-300/20 bg-gradient-to-b from-zinc-950 via-stone-950 to-rose-950/40 py-20 text-white md:py-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(212,175,55,0.12),transparent_32%),radial-gradient(circle_at_85%_80%,rgba(159,18,57,0.16),transparent_35%)]" />
      <div className="container-luxe relative">
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow flex items-center justify-center gap-2 text-amber-300"><Sparkles className="size-4" /> THE DREAMARTZ COMMUNITY</p>
          <h2 className="mt-5 font-display text-4xl text-amber-100 sm:text-5xl md:text-6xl">DreamArtz Wishes Wall</h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-amber-50/75 md:text-base">
            Share a little joy. Leave a greeting or an encouraging message for our creative community. Each wish stays visible for 7 days and is then automatically removed.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-3xl border border-amber-200/25 bg-black/35 p-5 shadow-2xl shadow-black/20 sm:p-8">
          {userId ? (
            <form onSubmit={(event) => { event.preventDefault(); const text = message.trim(); if (text) addWish.mutate(text); }} className="space-y-4">
              <label htmlFor="dreamartz-wish-message" className="block text-sm font-medium text-amber-100">Write your wish</label>
              <textarea
                id="dreamartz-wish-message"
                value={message}
                onChange={(event) => setMessage(event.target.value.slice(0, 500))}
                maxLength={500}
                rows={3}
                placeholder="Wishing everyone at DreamArtz a wonderful Christmas and a successful New Year…"
                className="w-full resize-y border border-amber-100/20 bg-black/40 px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-amber-300"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-amber-50/50">{message.length}/500 characters · Posted under your member profile name</span>
                <button type="submit" disabled={!message.trim() || addWish.isPending} className="inline-flex items-center gap-2 bg-amber-300 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50">
                  <Send className="size-4" /> {addWish.isPending ? "Sharing…" : "Share your wish"}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-center">
              <p className="font-display text-2xl text-amber-100">Be part of the celebration.</p>
              <p className="mt-2 text-sm text-amber-50/65">Sign in to post a wish. Everyone can read the community wall.</p>
              <a href="/login" className="mt-5 inline-flex items-center gap-2 border border-amber-300/60 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-300 hover:text-zinc-950">Sign in to post</a>
            </div>
          )}
        </div>

        <div className="mx-auto mt-12 max-w-5xl">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-2xl text-amber-100 sm:text-3xl"><MessageCircle className="size-5 text-amber-300" /> Community wishes</h3>
            <span className="text-xs text-amber-50/50">{formattedPosts.length} {formattedPosts.length === 1 ? "wish" : "wishes"}</span>
          </div>
          {posts.isLoading && <p className="border border-white/10 p-6 text-sm text-amber-50/60">Loading community wishes…</p>}
          {posts.isError && <p role="alert" className="border border-rose-200/30 p-6 text-sm text-amber-50/70">The wishes wall is temporarily unavailable. Please try again shortly.</p>}
          {!posts.isLoading && !posts.isError && formattedPosts.length === 0 && (
            <div className="border border-dashed border-amber-200/25 p-10 text-center">
              <p className="font-display text-2xl text-amber-100">Be the first to share a wish!</p>
              <p className="mt-2 text-sm text-amber-50/55">Your message can start the celebration.</p>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {formattedPosts.map((post) => (
              <article key={post.id} className="border border-amber-100/15 bg-white/[0.04] p-5">
                <div className="flex items-center gap-3">
                  {post.avatar_url ? (
                    <img src={post.avatar_url} alt="" className="size-11 rounded-full border border-amber-200/50 object-cover" />
                  ) : (
                    <div aria-hidden="true" className="flex size-11 items-center justify-center rounded-full border border-amber-200/40 bg-amber-200/10 font-display text-lg text-amber-200">
                      {post.display_name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-amber-100">{post.display_name}</p>
                    <p className="text-xs text-amber-50/45">{new Date(post.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                  </div>
                  {(post.user_id === userId || isAdmin) && (
                    <button type="button" onClick={() => removeWish.mutate(post.id)} disabled={removeWish.isPending} aria-label={isAdmin && post.user_id !== userId ? "Moderate and remove wish" : "Delete your wish"} title={isAdmin && post.user_id !== userId ? "Remove inappropriate wish" : "Delete your wish"} className="rounded p-2 text-amber-50/50 transition hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{post.body}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

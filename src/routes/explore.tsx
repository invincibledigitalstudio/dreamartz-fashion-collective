import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowUpRight, ShieldCheck, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const VIDEO_BUCKET = "platform-media";
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

type EditorialVideo = {
  id: string;
  owner_id: string;
  creator_name: string;
  account_type: string;
  caption: string;
  storage_path: string;
  created_at: string;
  video_url: string;
};

export const Route = createFileRoute("/explore")({
  head: () => ({ meta: [
    { title: "DREAMARTZ Editorial — Community Videos" },
    { name: "description", content: "Watch fashion, beauty, styling and creative videos shared by the DREAMARTZ community." },
    { property: "og:site_name", content: "DREAMARTZ" },
    { property: "og:title", content: "DREAMARTZ Editorial" },
    { property: "og:description", content: "Community videos from the DREAMARTZ creative industry." },
  ] }),
  component: EditorialPage,
});

function EditorialPage() {
  const queryClient = useQueryClient();
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);

  const videos = useQuery({
    queryKey: ["editorial-approved-videos"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_editorial_videos", { _limit: 30, _before: null });
      if (error) throw error;
      const rows = (data ?? []) as unknown as Omit<EditorialVideo, "video_url">[];
      return Promise.all(rows.map(async (row) => {
        const { data: signed, error: signError } = await db.storage.from(VIDEO_BUCKET).createSignedUrl(row.storage_path, 3600);
        if (signError || !signed?.signedUrl) return null;
        return { ...row, video_url: signed.signedUrl };
      })).then((items) => items.filter((item): item is EditorialVideo => item !== null));
    },
    retry: false,
  });

  const uploadVideo = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error("Please choose a video first.");
      if (!["video/mp4", "video/webm"].includes(selectedFile.type)) throw new Error("Please upload an MP4 or WebM video.");
      if (selectedFile.size > MAX_VIDEO_BYTES) throw new Error("The maximum video size is 50 MB.");
      if (!policyAccepted) throw new Error("Please accept the DREAMARTZ content rules before uploading.");
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError || !auth.user) throw new Error("Please sign in with an eligible DREAMARTZ member account to upload.");
      const extension = selectedFile.type === "video/webm" ? "webm" : "mp4";
      const storagePath = `${auth.user.id}/editorial/${crypto.randomUUID()}.${extension}`;
      const { error: registerError } = await db.rpc("register_platform_media", {
        _media_scope: "editorial_video",
        _media_type: "video",
        _bucket_id: VIDEO_BUCKET,
        _storage_path: storagePath,
        _mime_type: selectedFile.type,
        _file_size_bytes: selectedFile.size,
        _caption: caption.trim(),
        _subject_id: null,
        _guardian_consent: false,
        _policy_acknowledged: true,
      });
      if (registerError) throw registerError;
      const { error: uploadError } = await db.storage.from(VIDEO_BUCKET).upload(storagePath, selectedFile, {
        contentType: selectedFile.type,
        cacheControl: "3600",
        upsert: false,
      });
      if (uploadError) throw uploadError;
    },
    onSuccess: async () => {
      toast.success("Video uploaded. It will appear in Editorial after Super Admin review.");
      setCaption("");
      setSelectedFile(null);
      setPolicyAccepted(false);
      const input = document.getElementById("editorial-video-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await queryClient.invalidateQueries({ queryKey: ["editorial-approved-videos"] });
    },
    onError: (error) => toast.error(error.message || "The video could not be uploaded."),
  });

  return <>
    <PageHero eyebrow="DREAMARTZ Editorial" title={<>Community stories, <em className="text-gold-gradient">in motion.</em></>} intro="A space for models and creative professionals to share their work, ideas and videos with the DREAMARTZ community." />
    <section className="container-luxe py-12 md:py-20">
      <div className="mx-auto max-w-3xl border border-border bg-card p-6 md:p-8">
        <div className="flex items-start gap-3">
          <div className="rounded-full border border-primary/30 p-3 text-primary"><Video className="size-5" /></div>
          <div>
            <p className="eyebrow text-primary">Share a video</p>
            <h2 className="mt-2 font-display text-2xl md:text-3xl">Add your work to Editorial</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Eligible members across Models, Agencies, Photographers, Makeup Artists, Stylists and Brands can upload an MP4 or WebM video (up to 50 MB).</p>
          </div>
        </div>
        <label className="mt-6 block text-sm font-medium" htmlFor="editorial-video-file">Choose video</label>
        <input id="editorial-video-file" type="file" accept="video/mp4,video/webm" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file && file.size > MAX_VIDEO_BYTES) { toast.error("Please choose a video smaller than 50 MB."); event.target.value = ""; setSelectedFile(null); return; } setSelectedFile(file); }} className="mt-2 block w-full text-sm file:mr-4 file:rounded-none file:border file:border-border file:bg-background file:px-4 file:py-2 file:text-sm file:font-medium" />
        {selectedFile && <p className="mt-2 text-xs text-muted-foreground">{selectedFile.name} · {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB</p>}
        <label className="mt-5 block text-sm font-medium" htmlFor="editorial-caption">Caption</label>
        <textarea id="editorial-caption" value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={1200} rows={3} placeholder="Tell the community about your video…" className="mt-2 w-full border border-border bg-background px-3 py-3 text-sm outline-none focus:border-primary" />
        <label className="mt-5 flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
          <input type="checkbox" checked={policyAccepted} onChange={(event) => setPolicyAccepted(event.target.checked)} className="mt-1 accent-current" />
          <span>I confirm that this video contains no nudity, pornography, sexually explicit material, exploitation, or other prohibited content, and that I have the rights and consent needed to upload it.</span>
        </label>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button onClick={() => uploadVideo.mutate()} disabled={!selectedFile || !policyAccepted || uploadVideo.isPending}>
            <Upload className="mr-2 size-4" /> {uploadVideo.isPending ? "Uploading…" : "Submit video"}
          </Button>
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" /> Private until Super Admin approval</span>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Uploads are not published automatically. DREAMARTZ reviews each submission and may reject or remove content that breaks the platform rules.</p>
      </div>

      <div className="mt-16 flex items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="eyebrow text-primary">From the community</p>
          <h2 className="mt-2 font-display text-3xl md:text-4xl">Latest videos</h2>
        </div>
        <span className="text-xs uppercase tracking-wider text-muted-foreground">Editorial</span>
      </div>

      {videos.isPending ? <p className="py-12 text-center text-sm text-muted-foreground">Loading community videos…</p>
        : videos.isError ? <p className="py-12 text-center text-sm text-muted-foreground">Videos are temporarily unavailable. Please try again later.</p>
        : videos.data?.length ? <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {videos.data.map((video) => <article key={video.id} className="overflow-hidden border border-border bg-card">
            <video controls playsInline preload="metadata" className="aspect-[9/16] w-full bg-black object-contain" src={video.video_url}>
              Your browser does not support video playback.
            </video>
            <div className="p-5">
              <p className="text-xs uppercase tracking-wider text-primary">{video.account_type.replaceAll("_", " ")}</p>
              <h3 className="mt-2 font-medium">{video.creator_name}</h3>
              {video.caption && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{video.caption}</p>}
              <p className="mt-4 text-xs text-muted-foreground">{new Date(video.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
            </div>
          </article>)}
        </div> : <div className="py-16 text-center">
          <Video className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-4 font-display text-2xl">No videos published yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">Be among the first to share a video with the DREAMARTZ community.</p>
        </div>}

      <div className="mt-16 border-t border-border pt-10 text-center">
        <h2 className="font-display text-3xl md:text-4xl">Be part of the story.</h2>
        <p className="mt-3 text-sm text-muted-foreground">Join the creative community and share your work with DREAMARTZ.</p>
        <Link to="/join" className="mt-6 inline-flex items-center gap-2 text-sm text-primary">Join DREAMARTZ <ArrowUpRight className="size-4" /></Link>
      </div>
    </section>
  </>;
}

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { CHILD_PHOTOS_BUCKET, CHILD_PHOTO_LIMIT, childPhotoError, childPhotoSlots, type ChildPhoto } from "@/lib/child-artists";

const db = supabase as unknown as SupabaseClient;

export function ChildPhotoManager({ childId, guardianId, review = false }: { childId: string; guardianId?: string; review?: boolean }) {
  const client = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const queryKey = ["child-review-photos", childId, review];
  const photos = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await db.from("child_artist_photos").select("id, child_id, storage_path, sort_order, approval_status").eq("child_id", childId).order("sort_order").limit(7);
      if (error) throw error;
      const rows = (data ?? []) as ChildPhoto[];
      if (!rows.length) return rows;
      const { data: links, error: linkError } = await supabase.storage.from(CHILD_PHOTOS_BUCKET).createSignedUrls(rows.map((p) => p.storage_path), 60);
      if (linkError) throw linkError;
      return rows.map((p, i) => ({ ...p, ...(links?.[i]?.signedUrl ? { url: links[i]?.signedUrl } : {}) }));
    },
    refetchInterval: 45_000,
    retry: false,
  });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey });
    await client.invalidateQueries({ queryKey: ["guardian-child-artists"] });
    await client.invalidateQueries({ queryKey: ["admin-child-artist-approval-queue"] });
  };
  const action = useMutation({
    mutationFn: async ({ photo, decision }: { photo: ChildPhoto; decision: "delete" | "approved" | "rejected" | "earlier" | "later" }) => {
      if (decision === "delete") {
        const { error } = await db.from("child_artist_photos").delete().eq("id", photo.id);
        if (error) throw error;
        const { error: storageError } = await supabase.storage.from(CHILD_PHOTOS_BUCKET).remove([photo.storage_path]);
        if (storageError) throw new Error("The photo was removed from the profile, but its private file needs cleanup.");
      } else if (decision === "earlier" || decision === "later") {
        const rows = photos.data ?? [];
        const index = rows.findIndex((p) => p.id === photo.id);
        const other = rows[index + (decision === "earlier" ? -1 : 1)];
        if (!other) return;
        const moved = [...rows];
        moved[index] = other;
        moved[index + (decision === "earlier" ? -1 : 1)] = photo;
        for (const [order, row] of moved.entries()) {
          const { error } = await db.from("child_artist_photos").update({ sort_order: order }).eq("id", row.id);
          if (error) throw error;
        }
      } else {
        const { error } = await db.rpc("admin_review_child_photo", { _photo_id: photo.id, _decision: decision });
        if (error) throw error;
      }
    },
    onSuccess: async () => { await refresh(); toast.success(review ? "Photo review saved. Review the profile before publishing." : "Photos updated and sent for review."); },
    onError: (error: Error) => toast.error(error.message),
  });

  async function upload(files: File[]) {
    if (!guardianId || review || busy || photos.isError || !photos.data) return;
    const accepted = childPhotoSlots(files, photos.data.length);
    if (!accepted.length) { toast.error("This child profile has reached its limit of 7 photos. Delete a photo to upload a replacement."); return; }
    if (accepted.length < files.length) toast.info(`Only ${accepted.length} photos fit in the remaining slots.`);
    setBusy(true);
    try {
      let order = photos.data.length;
      for (const file of accepted) {
        const invalid = childPhotoError(file);
        if (invalid) throw new Error(invalid);
        // Decode locally before accepting a file whose declared type may be wrong.
        const image = await createImageBitmap(file);
        image.close();
        const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const path = `${guardianId}/${childId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from(CHILD_PHOTOS_BUCKET).upload(path, file, { upsert: false, contentType: file.type });
        if (uploadError) throw uploadError;
        const { error } = await db.from("child_artist_photos").insert({ child_id: childId, storage_path: path, sort_order: order++ });
        if (error) {
          await supabase.storage.from(CHILD_PHOTOS_BUCKET).remove([path]);
          throw error;
        }
      }
      toast.success("Photos uploaded for review. They are hidden from casting accounts until approved.");
    } catch (error) {
      toast.error(error instanceof Error && error.message.includes("CHILD_PHOTO_LIMIT") ? "This profile already has 7 photos." : "Some photos could not be uploaded. Please check the files and try again.");
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
      await refresh();
    }
  }

  return <div className="mt-6 border-t border-border pt-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-sm font-medium">Photos {photos.data ? `· ${photos.data.length} / 7` : ""}</h4>
      {!review && <><input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Upload child photos" onChange={(e) => void upload(Array.from(e.target.files ?? []))} />
        <Button type="button" variant="couture" size="sm" disabled={busy || !photos.data || photos.isError || photos.data.length >= CHILD_PHOTO_LIMIT} onClick={() => picker.current?.click()}><ImagePlus className="size-4" />{busy ? "Uploading…" : "Add photos"}</Button></>}
    </div>
    {photos.isError && <p role="alert" className="mt-3 text-sm text-muted-foreground">Photo management is not available yet. No photos have been made public.</p>}
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{photos.data?.map((photo, index) => <div key={photo.id}>
      {photo.url ? <img src={photo.url} alt={`Child artist portfolio photo ${index + 1}`} className="aspect-[3/4] w-full object-cover" /> : <div className="aspect-[3/4] border border-border" />}
      <p className="mt-2 text-xs capitalize text-muted-foreground">{photo.approval_status}</p>
      <div className="mt-2 flex flex-wrap gap-1">{review ? <><Button type="button" variant="couture" size="sm" disabled={action.isPending} onClick={() => action.mutate({ photo, decision: "approved" })}>Approve photo</Button><Button type="button" variant="quiet" size="sm" disabled={action.isPending} onClick={() => action.mutate({ photo, decision: "rejected" })}>Reject photo</Button></> : <>
        <Button type="button" variant="quiet" size="icon" title="Move photo earlier" aria-label="Move photo earlier" disabled={busy || action.isPending || index === 0} onClick={() => action.mutate({ photo, decision: "earlier" })}><ArrowLeft className="size-4" /></Button>
        <Button type="button" variant="quiet" size="icon" title="Move photo later" aria-label="Move photo later" disabled={busy || action.isPending || index === (photos.data?.length ?? 0) - 1} onClick={() => action.mutate({ photo, decision: "later" })}><ArrowRight className="size-4" /></Button>
        <Button type="button" variant="quiet" size="icon" title="Delete photo" aria-label="Delete photo" disabled={busy || action.isPending} onClick={() => { if (window.confirm("Delete this photo? The profile will need review again.")) action.mutate({ photo, decision: "delete" }); }}><Trash2 className="size-4" /></Button>
      </>}</div>
    </div>)}</div>
  </div>;
}
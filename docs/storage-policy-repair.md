# DREAMARTZ Storage policy repair

## Current finding

The Supabase Storage Policies screen for the `model-photos` bucket reports no policies, and the separate `storage.objects` section also reports no policies. The bucket is private.

The application expects four policies on `storage.objects`. No policy on `storage.buckets` is required for the normal upload/read/delete flow.

## Required policies

1. **SELECT — `Model photos follow profile visibility`**
   - Applies to `anon` and `authenticated`.
   - Restricts access to this bucket.
   - Allows the file owner to read their own folder.
   - Allows other visitors only when `public.is_public_model(folder_owner_id)` returns true. On this branch, that helper requires the model profile to be approved and public.

2. **INSERT — `Members upload optimised photos to own folder`**
   - Applies to `authenticated`.
   - Restricts uploads to the caller's own first-level folder.
   - Allows only `.jpg`, `.jpeg`, and `.webp` object names.
   - Uses `public.my_model_file_count() < 40` as the existing object-count guard.

3. **UPDATE — `Members update own files`**
   - Applies to `authenticated`.
   - Restricts both the existing object and replacement object to the caller's own folder and this bucket.
   - Restricts replacement names to JPG/JPEG/WebP.

4. **DELETE — `Members delete own files`**
   - Applies to `authenticated`.
   - Restricts deletion to the caller's own folder in this bucket.

## Policy SQL specification

This is a repair specification for Lovable/database review, **not an instruction to run directly in production**. The repository's `AGENTS.md` says database changes must be made through Lovable and must not be hand-added to `drizzle/` or `supabase/migrations/`.

Before applying, confirm that the helper functions `public.is_public_model(text)` and `public.my_model_file_count()` exist and that `my_model_file_count()` is executable by authenticated users.

```sql
-- SELECT: owners can read their own files; public visitors can read
-- only files belonging to approved, public model profiles.
DROP POLICY IF EXISTS "Model photos follow profile visibility" ON storage.objects;
CREATE POLICY "Model photos follow profile visibility"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'model-photos'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.is_public_model((storage.foldername(name))[1])
  )
);

-- INSERT: upload only optimised JPG/JPEG/WebP files into the caller's folder.
DROP POLICY IF EXISTS "Members upload optimised photos to own folder" ON storage.objects;
CREATE POLICY "Members upload optimised photos to own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'model-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(name) ~ '\\.(webp|jpe?g)$'
  AND public.my_model_file_count() < 40
);

-- UPDATE: only the caller's own objects may be updated, and the resulting
-- object must remain in that same caller-owned folder and use an allowed suffix.
DROP POLICY IF EXISTS "Members update own files" ON storage.objects;
CREATE POLICY "Members update own files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'model-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'model-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(name) ~ '\\.(webp|jpe?g)$'
);

-- DELETE: members may delete only files in their own folder.
DROP POLICY IF EXISTS "Members delete own files" ON storage.objects;
CREATE POLICY "Members delete own files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'model-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
```

## Important follow-up checks

- The bucket must remain private.
- The bucket's 10 MB limit and allowed MIME types `image/jpeg` and `image/webp` match the current optimised image pipeline.
- The current upload policy's 40-object cap is not the same as the seven-photo database limit. Each photo uses a full image and thumbnail, and the avatar also uses two objects. Review orphan cleanup and storage quotas separately; do not blindly change 40 to 14.
- Test owner upload, owner read, owner update, owner delete, anonymous read of an approved/public model, and denial of anonymous read for a pending/hidden model.
- Use short-lived signed URLs for private media. Do not make the bucket public.
- Do not merge or deploy this work, or apply database changes, until the policies and the broader registration/approval flow have been tested.

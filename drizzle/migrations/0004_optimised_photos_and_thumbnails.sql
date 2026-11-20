ALTER TABLE public.model_photos ADD COLUMN thumb_path text, ADD COLUMN width integer, ADD COLUMN height integer;
ALTER TABLE public.model_photos ADD CONSTRAINT model_photos_thumb_in_owner_folder
  CHECK (thumb_path IS NULL OR (split_part(thumb_path, '/', 1) = model_id::text AND thumb_path <> storage_path));
ALTER TABLE public.model_photos ADD CONSTRAINT model_photos_dimensions
  CHECK ((width IS NULL OR width BETWEEN 1 AND 10000) AND (height IS NULL OR height BETWEEN 1 AND 10000));

ALTER TABLE public.model_profiles ADD COLUMN avatar_thumb_path text;
ALTER TABLE public.model_profiles ADD CONSTRAINT model_profiles_avatar_thumb_in_owner_folder
  CHECK (avatar_thumb_path IS NULL OR split_part(avatar_thumb_path, '/', 1) = id::text);

CREATE OR REPLACE FUNCTION public.validate_model_photo_files()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND (NEW.thumb_path IS NULL OR NEW.width IS NULL OR NEW.height IS NULL) THEN
    RAISE EXCEPTION 'PHOTO_NOT_OPTIMISED' USING ERRCODE = 'P0001',
      HINT = 'Portfolio photos must include an optimised image and a thumbnail.';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.storage_path IS DISTINCT FROM OLD.storage_path) AND NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'model-photos' AND o.name = NEW.storage_path
      AND o.metadata->>'mimetype' IN ('image/webp', 'image/jpeg')
      AND COALESCE((o.metadata->>'size')::bigint, 0) BETWEEN 1 AND 10485760
  ) THEN
    RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.thumb_path IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.thumb_path IS DISTINCT FROM OLD.thumb_path) AND NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'model-photos' AND o.name = NEW.thumb_path
      AND o.metadata->>'mimetype' IN ('image/webp', 'image/jpeg')
      AND COALESCE((o.metadata->>'size')::bigint, 0) BETWEEN 1 AND 1572864
  ) THEN
    RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER model_photos_validate_files
  BEFORE INSERT OR UPDATE OF storage_path, thumb_path ON public.model_photos
  FOR EACH ROW EXECUTE FUNCTION public.validate_model_photo_files();

CREATE OR REPLACE FUNCTION public.validate_model_avatar_files()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
BEGIN
  IF NEW.avatar_path IS NULL THEN
    NEW.avatar_thumb_path := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.avatar_path IS DISTINCT FROM OLD.avatar_path OR NEW.avatar_thumb_path IS DISTINCT FROM OLD.avatar_thumb_path THEN
    IF NEW.avatar_thumb_path IS NULL OR NEW.avatar_thumb_path = NEW.avatar_path THEN
      RAISE EXCEPTION 'PHOTO_NOT_OPTIMISED' USING ERRCODE = 'P0001';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'model-photos' AND o.name = NEW.avatar_path
        AND o.metadata->>'mimetype' IN ('image/webp', 'image/jpeg')
        AND COALESCE((o.metadata->>'size')::bigint, 0) BETWEEN 1 AND 10485760
    ) OR NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'model-photos' AND o.name = NEW.avatar_thumb_path
        AND o.metadata->>'mimetype' IN ('image/webp', 'image/jpeg')
        AND COALESCE((o.metadata->>'size')::bigint, 0) BETWEEN 1 AND 1572864
    ) THEN
      RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER model_profiles_validate_avatar_files
  BEFORE INSERT OR UPDATE OF avatar_path, avatar_thumb_path ON public.model_profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_model_avatar_files();

-- Number of files the signed-in member already has in the photo bucket (used by the upload policy)
CREATE OR REPLACE FUNCTION public.my_model_file_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, storage
AS $$
  SELECT count(*)::integer FROM storage.objects
  WHERE bucket_id = 'model-photos' AND (storage.foldername(name))[1] = auth.uid()::text
$$;
REVOKE EXECUTE ON FUNCTION public.my_model_file_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_model_file_count() TO authenticated;

DROP POLICY "Members upload to own folder" ON storage.objects;
CREATE POLICY "Members upload optimised photos to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'model-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(name) ~ '\.(webp|jpe?g)$'
    AND public.my_model_file_count() < 40
  );

DROP POLICY "Members update own files" ON storage.objects;
CREATE POLICY "Members update own files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'model-photos' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (
    bucket_id = 'model-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(name) ~ '\.(webp|jpe?g)$'
  );
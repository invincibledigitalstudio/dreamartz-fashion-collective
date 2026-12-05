-- Agency / Casting profile requirements and protected model directory search.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS agency_logo_path text,
  ADD COLUMN IF NOT EXISTS agency_website_url text,
  ADD COLUMN IF NOT EXISTS agency_instagram_url text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('agency-logos', 'agency-logos', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "Agency users can read own logo" ON storage.objects;
CREATE POLICY "Agency users can read own logo"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'agency-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'agency')
);

DROP POLICY IF EXISTS "Agency users can upload own logo" ON storage.objects;
CREATE POLICY "Agency users can upload own logo"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'agency-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'agency')
);

DROP POLICY IF EXISTS "Agency users can update own logo" ON storage.objects;
CREATE POLICY "Agency users can update own logo"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'agency-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'agency')
)
WITH CHECK (
  bucket_id = 'agency-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'agency')
);

DROP POLICY IF EXISTS "Agency users can delete own logo" ON storage.objects;
CREATE POLICY "Agency users can delete own logo"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'agency-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'agency')
);

CREATE OR REPLACE FUNCTION public.get_public_models()
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text, categories text[], skills text[],
  avatar_path text, avatar_thumb_path text, instagram_url text, website_url text,
  is_premium boolean, is_founding_member boolean, created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in with an Agency / Casting account to search models.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_type = 'agency'
      AND NULLIF(BTRIM(p.agency_logo_path), '') IS NOT NULL
      AND (
        NULLIF(BTRIM(p.agency_website_url), '') IS NOT NULL
        OR NULLIF(BTRIM(p.agency_instagram_url), '') IS NOT NULL
      )
  ) THEN
    RAISE EXCEPTION 'Complete your Agency / Casting profile with a logo and website or Instagram link before searching models.';
  END IF;

  RETURN QUERY
  SELECT m.id, p.full_name, p.city, p.country, m.bio, m.categories, m.skills,
    m.avatar_path, m.avatar_thumb_path, m.instagram_url, m.website_url,
    public.has_active_premium(m.id),
    EXISTS (SELECT 1 FROM public.premium_memberships pm WHERE pm.user_id = m.id AND pm.source = 'founding_trial'),
    m.created_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE p.account_type = 'model' AND m.is_public = true
    AND m.approval_status = 'approved'
  ORDER BY m.created_at DESC
  LIMIT 24;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_public_models() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_models() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_homepage_public_models()
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text, categories text[], skills text[],
  avatar_path text, avatar_thumb_path text, instagram_url text, website_url text,
  is_premium boolean, is_founding_member boolean, created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT m.id, p.full_name, p.city, p.country, m.bio, m.categories, m.skills,
    m.avatar_path, m.avatar_thumb_path, m.instagram_url, m.website_url,
    public.has_active_premium(m.id),
    EXISTS (SELECT 1 FROM public.premium_memberships pm WHERE pm.user_id = m.id AND pm.source = 'founding_trial'),
    m.created_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE p.account_type = 'model' AND m.is_public = true
    AND m.approval_status = 'approved'
  ORDER BY m.created_at DESC
  LIMIT 3;
$function$;

REVOKE ALL ON FUNCTION public.get_homepage_public_models() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_homepage_public_models() TO anon, authenticated;

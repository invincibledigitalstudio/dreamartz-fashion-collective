-- Make the approved public model directory searchable by everyone, including guests.
-- Only profiles explicitly marked public and approved are returned; private contact
-- details are never included in this directory response.

CREATE OR REPLACE FUNCTION public.get_public_models()
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  categories text[], skills text[], avatar_path text, avatar_thumb_path text,
  instagram_url text, website_url text, is_premium boolean, is_founding_member boolean, created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, p.full_name, p.city, p.country, m.bio, m.categories, m.skills,
    m.avatar_path, m.avatar_thumb_path, m.instagram_url, m.website_url,
    public.has_active_premium(m.id),
    EXISTS (
      SELECT 1 FROM public.premium_memberships pm
      WHERE pm.user_id = m.id AND pm.source = 'founding_trial'
    ),
    m.created_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE p.account_type = 'model'
    AND m.is_public = true
    AND m.approval_status = 'approved'
  ORDER BY m.created_at DESC
  LIMIT 24;
$$;

REVOKE ALL ON FUNCTION public.get_public_models() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_models() TO anon, authenticated;

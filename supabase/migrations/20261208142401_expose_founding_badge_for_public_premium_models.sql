CREATE OR REPLACE FUNCTION public.get_premium_models_with_founder_flag()
RETURNS TABLE(
  id uuid,
  full_name text,
  city text,
  country text,
  bio text,
  categories text[],
  skills text[],
  avatar_path text,
  avatar_thumb_path text,
  instagram_url text,
  website_url text,
  premium_ends_at timestamptz,
  is_founding_member boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT m.id,p.full_name,p.city,p.country,m.bio,m.categories,m.skills,m.avatar_path,m.avatar_thumb_path,
    m.instagram_url,m.website_url,active_membership.ends_at,(active_membership.source = 'founding_trial')
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  JOIN LATERAL (
    SELECT pm.ends_at,pm.source FROM public.premium_memberships pm
    WHERE pm.user_id=m.id AND pm.status='active' AND pm.starts_at<=now() AND pm.ends_at>now()
    ORDER BY pm.ends_at DESC LIMIT 1
  ) active_membership ON true
  WHERE p.account_type='model' AND m.is_public=true AND m.approval_status='approved'
  ORDER BY m.created_at DESC;
$function$;
REVOKE ALL ON FUNCTION public.get_premium_models_with_founder_flag() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_premium_models_with_founder_flag() TO anon, authenticated;

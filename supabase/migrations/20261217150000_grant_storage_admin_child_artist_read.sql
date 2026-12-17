-- Storage policy evaluation requires SELECT privileges on referenced
-- metadata tables. RLS remains enabled, and child_artist_profiles has no
-- anon SELECT policy, so this does not expose child profile rows.
DO $$
BEGIN
  IF to_regclass('public.child_artist_profiles') IS NOT NULL THEN
    GRANT SELECT ON TABLE public.child_artist_profiles TO anon;
    GRANT SELECT ON TABLE public.child_artist_profiles TO supabase_storage_admin;
  END IF;
END
$$;

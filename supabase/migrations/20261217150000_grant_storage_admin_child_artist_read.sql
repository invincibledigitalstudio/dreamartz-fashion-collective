-- Allow Supabase Storage's policy evaluation role to read child artist metadata.
-- Row-level security remains enabled; this grant is only for storage policy
-- evaluation. Skip safely on environments where child_artist_profiles is absent.
DO $$
BEGIN
  IF to_regclass('public.child_artist_profiles') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
    GRANT SELECT ON TABLE public.child_artist_profiles TO supabase_storage_admin;
  END IF;
END
$$;

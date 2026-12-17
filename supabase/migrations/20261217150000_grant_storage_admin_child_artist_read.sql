-- Allow Supabase Storage's policy evaluation role to read child artist metadata.
-- Row-level security remains enabled; this is a service-role grant needed by
-- storage.objects policies that verify approved child-artist media.
GRANT SELECT ON TABLE public.child_artist_profiles TO supabase_storage_admin;

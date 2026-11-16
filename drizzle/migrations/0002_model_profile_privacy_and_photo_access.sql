-- Gender gets its own show/hide switch, like age and height
ALTER TABLE public.model_profiles ADD COLUMN show_gender boolean NOT NULL DEFAULT true;
-- New model profiles start hidden until the model chooses to publish
ALTER TABLE public.model_profiles ALTER COLUMN is_public SET DEFAULT false;

-- Only web links are allowed (blocks script links on public pages)
ALTER TABLE public.model_profiles ADD CONSTRAINT model_profiles_instagram_web CHECK (instagram_url IS NULL OR instagram_url ~* '^https?://');
ALTER TABLE public.model_profiles ADD CONSTRAINT model_profiles_website_web CHECK (website_url IS NULL OR website_url ~* '^https?://');
ALTER TABLE public.model_profiles ADD CONSTRAINT model_profiles_tag_limits CHECK (cardinality(categories) <= 12 AND cardinality(skills) <= 20);
-- A photo record must point at a file inside its owner's folder
ALTER TABLE public.model_photos ADD CONSTRAINT model_photos_path_in_owner_folder CHECK (split_part(storage_path, '/', 1) = model_id::text);
ALTER TABLE public.model_profiles ADD CONSTRAINT model_profiles_avatar_in_owner_folder CHECK (avatar_path IS NULL OR split_part(avatar_path, '/', 1) = id::text);

-- Helpers (security definer so policies can check visibility without exposing private rows)
CREATE OR REPLACE FUNCTION public.is_public_model(_model_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.model_profiles m
    JOIN public.profiles p ON p.id = m.id
    WHERE m.id::text = _model_id AND m.is_public AND p.account_type = 'model'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_model_account(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND account_type = 'model')
$$;

-- Public profile read: only safe fields, honours show/hide switches
CREATE OR REPLACE FUNCTION public.get_public_model_profile(_model_id uuid)
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  gender text, age_years integer, height_cm integer,
  categories text[], skills text[], experience_years integer,
  avatar_path text, instagram_url text, website_url text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id, p.full_name, p.city, p.country, m.bio,
    CASE WHEN m.show_gender THEN m.gender END,
    CASE WHEN m.show_age AND m.birth_date IS NOT NULL THEN date_part('year', age(m.birth_date))::integer END,
    CASE WHEN m.show_height THEN m.height_cm END,
    m.categories, m.skills, m.experience_years, m.avatar_path, m.instagram_url, m.website_url
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE m.id = _model_id AND m.is_public AND p.account_type = 'model'
$$;

REVOKE ALL ON FUNCTION public.is_public_model(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_model_account(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_model_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_model(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_model_account(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon, authenticated, service_role;

-- Model profile rows: owners only (public reads go through get_public_model_profile so hidden birth dates etc. never leak)
DROP POLICY "Public model profiles are viewable" ON public.model_profiles;
REVOKE SELECT ON public.model_profiles FROM anon;
CREATE POLICY "Models view own profile" ON public.model_profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY "Models create own profile" ON public.model_profiles;
CREATE POLICY "Models create own profile" ON public.model_profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id AND public.is_model_account(auth.uid()));

-- Photo records: owner, or anyone when the model's profile is public
DROP POLICY "Photos of public models are viewable" ON public.model_photos;
CREATE POLICY "Photos of public models are viewable" ON public.model_photos FOR SELECT TO anon, authenticated
  USING (auth.uid() = model_id OR public.is_public_model(model_id::text));

-- Photo files: owner, or anyone when the folder's model profile is public
DROP POLICY "Model photos are publicly readable" ON storage.objects;
CREATE POLICY "Model photos follow profile visibility" ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'model-photos'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_public_model((storage.foldername(name))[1]))
  );
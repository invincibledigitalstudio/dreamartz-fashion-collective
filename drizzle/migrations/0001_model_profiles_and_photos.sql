CREATE TABLE public.model_profiles (
  id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 2000),
  gender text CHECK (gender IS NULL OR gender IN ('female','male','non_binary','other')),
  birth_date date,
  show_age boolean NOT NULL DEFAULT false,
  height_cm integer CHECK (height_cm IS NULL OR height_cm BETWEEN 100 AND 230),
  show_height boolean NOT NULL DEFAULT true,
  categories text[] NOT NULL DEFAULT '{}',
  skills text[] NOT NULL DEFAULT '{}',
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years BETWEEN 0 AND 80),
  avatar_path text,
  instagram_url text CHECK (instagram_url IS NULL OR char_length(instagram_url) <= 300),
  website_url text CHECK (website_url IS NULL OR char_length(website_url) <= 300),
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.model_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.model_profiles TO authenticated;
GRANT ALL ON public.model_profiles TO service_role;
ALTER TABLE public.model_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public model profiles are viewable" ON public.model_profiles FOR SELECT TO anon, authenticated USING (is_public OR auth.uid() = id);
CREATE POLICY "Models create own profile" ON public.model_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Models update own profile" ON public.model_profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Models delete own profile" ON public.model_profiles FOR DELETE TO authenticated USING (auth.uid() = id);
CREATE TRIGGER model_profiles_set_updated_at BEFORE UPDATE ON public.model_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.model_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.model_profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 200),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX model_photos_model_idx ON public.model_photos(model_id, sort_order);
GRANT SELECT ON public.model_photos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.model_photos TO authenticated;
GRANT ALL ON public.model_photos TO service_role;
ALTER TABLE public.model_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Photos of public models are viewable" ON public.model_photos FOR SELECT TO anon, authenticated
  USING (auth.uid() = model_id OR EXISTS (SELECT 1 FROM public.model_profiles m WHERE m.id = model_id AND m.is_public));
CREATE POLICY "Models add own photos" ON public.model_photos FOR INSERT TO authenticated WITH CHECK (auth.uid() = model_id);
CREATE POLICY "Models edit own photos" ON public.model_photos FOR UPDATE TO authenticated USING (auth.uid() = model_id) WITH CHECK (auth.uid() = model_id);
CREATE POLICY "Models delete own photos" ON public.model_photos FOR DELETE TO authenticated USING (auth.uid() = model_id);

CREATE POLICY "Model photos are publicly readable" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'model-photos');
CREATE POLICY "Members upload to own folder" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'model-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members update own files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'model-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete own files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'model-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
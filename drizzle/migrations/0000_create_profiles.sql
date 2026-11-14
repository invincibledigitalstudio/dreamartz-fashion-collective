CREATE TYPE public.account_type AS ENUM ('model', 'brand', 'agency', 'photographer', 'makeup_artist', 'stylist');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  account_type public.account_type,
  city text,
  country text NOT NULL DEFAULT 'India',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT full_name_length CHECK (char_length(full_name) <= 120),
  CONSTRAINT city_length CHECK (city IS NULL OR char_length(city) <= 80),
  CONSTRAINT country_length CHECK (char_length(country) <= 80)
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Members can create their own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Members can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  requested_type text := meta->>'account_type';
  safe_type public.account_type;
BEGIN
  IF requested_type IN ('model', 'brand', 'agency', 'photographer', 'makeup_artist', 'stylist') THEN
    safe_type := requested_type::public.account_type;
  END IF;

  INSERT INTO public.profiles (id, full_name, account_type, city, country)
  VALUES (
    NEW.id,
    LEFT(COALESCE(NULLIF(meta->>'full_name', ''), NULLIF(meta->>'name', ''), ''), 120),
    safe_type,
    LEFT(NULLIF(meta->>'city', ''), 80),
    LEFT(COALESCE(NULLIF(meta->>'country', ''), 'India'), 80)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
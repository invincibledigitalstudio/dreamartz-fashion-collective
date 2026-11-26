
-- 0005: Secure member registration, private contacts and admin separation

-- 1. Add Indian state information to member profiles.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS state text;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_state_length
CHECK (state IS NULL OR char_length(state) <= 80);

-- 2. Require a valid member category.
-- Administrator accounts do not receive member profiles.

ALTER TABLE public.profiles
ALTER COLUMN account_type SET NOT NULL;

CREATE OR REPLACE FUNCTION public.validate_profile_registration()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.account_type IS NULL THEN
    RAISE EXCEPTION 'ACCOUNT_CATEGORY_REQUIRED'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.full_name IS NULL OR char_length(trim(NEW.full_name)) < 2 THEN
    RAISE EXCEPTION 'INVALID_FULL_NAME'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_validate_registration
ON public.profiles;

CREATE TRIGGER profiles_validate_registration
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.validate_profile_registration();

-- 3. Make account categories permanent.
CREATE OR REPLACE FUNCTION public.prevent_account_type_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.account_type IS DISTINCT FROM NEW.account_type THEN
    RAISE EXCEPTION 'ACCOUNT_TYPE_IMMUTABLE'
      USING ERRCODE = 'P0001',
      HINT = 'Delete the account and register again to change category.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_account_type_change
ON public.profiles;

CREATE TRIGGER profiles_prevent_account_type_change
BEFORE UPDATE OF account_type ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_account_type_change();

-- 4. Only the secure registration function can create profiles.
DROP POLICY IF EXISTS "Members can create their own profile"
ON public.profiles;

REVOKE INSERT ON public.profiles FROM anon, authenticated;

-- 5. Keep registration profile creation compatible with Supabase Auth.
-- Auth users without a member category (including the future admin)
-- do not receive a member profile.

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
  IF requested_type IS NULL OR requested_type = '' THEN
    RETURN NEW;
  END IF;

  IF requested_type NOT IN (
    'model', 'brand', 'agency',
    'photographer', 'makeup_artist', 'stylist'
  ) THEN
    RAISE EXCEPTION 'INVALID_ACCOUNT_CATEGORY'
      USING ERRCODE = 'P0001';
  END IF;

  safe_type := requested_type::public.account_type;

  INSERT INTO public.profiles (
    id, full_name, account_type, city, state, country
  )
  VALUES (
    NEW.id,
    LEFT(COALESCE(NULLIF(meta->>'full_name', ''), NULLIF(meta->>'name', ''), ''), 120),
    safe_type,
    LEFT(NULLIF(meta->>'city', ''), 80),
    LEFT(NULLIF(meta->>'state', ''), 80),
    LEFT(COALESCE(NULLIF(meta->>'country', ''), 'India'), 80)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated;

-- 6. Store private model contact details separately.
CREATE TABLE IF NOT EXISTS public.model_private_contacts (
  model_id uuid PRIMARY KEY
    REFERENCES public.profiles(id) ON DELETE CASCADE,

  contact_phone text NOT NULL,
  whatsapp_number text NOT NULL,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT model_contact_phone_format
    CHECK (contact_phone ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'),

  CONSTRAINT model_whatsapp_number_format
    CHECK (whatsapp_number ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$')
);

ALTER TABLE public.model_private_contacts
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.model_private_contacts
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.model_private_contacts
TO service_role;

-- 7. Separate administrator identities and permissions.
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY
    REFERENCES auth.users(id) ON DELETE RESTRICT,

  permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_users
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.admin_users TO service_role;

-- Administrator records must be provisioned separately
-- by an authorised server-side process.


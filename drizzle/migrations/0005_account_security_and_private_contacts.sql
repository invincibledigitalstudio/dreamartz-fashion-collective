
-- 0005: Secure member registration and private model contacts
-- Registration is authorised by a short-lived, one-use server-created token.
-- Google OAuth identities do not receive member profiles automatically.

-- 1. Add Indian state to member profiles.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS state text;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_state_length
CHECK (state IS NULL OR char_length(state) <= 80);

-- 2. New registrations must supply an account category. Keep this column
-- nullable for legacy accounts that were created before category selection;
-- those members may choose a category once from their account page.

-- 3. Create temporary registration records.
-- Only the Edge Function's privileged server client may access this table.
CREATE TABLE public.registration_tokens (
  token_id uuid PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL,
  account_type public.account_type NOT NULL,
  city text,
  state text,
  country text NOT NULL DEFAULT 'India',
  contact_phone text,
  whatsapp_number text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT registration_email_length
    CHECK (char_length(email) BETWEEN 3 AND 255),

  CONSTRAINT registration_name_length
    CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),

  CONSTRAINT registration_city_length
    CHECK (city IS NULL OR char_length(city) <= 80),

  CONSTRAINT registration_state_length
    CHECK (state IS NULL OR char_length(state) <= 80),

  CONSTRAINT registration_country_length
    CHECK (char_length(country) BETWEEN 2 AND 80),

  CONSTRAINT registration_model_contacts_required
    CHECK (
      account_type <> 'model'
      OR (
        contact_phone IS NOT NULL
        AND whatsapp_number IS NOT NULL
      )
    ),

  CONSTRAINT registration_phone_format
    CHECK (
      contact_phone IS NULL
      OR contact_phone ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'
    ),

  CONSTRAINT registration_whatsapp_format
    CHECK (
      whatsapp_number IS NULL
      OR whatsapp_number ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'
    )
);

ALTER TABLE public.registration_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.registration_tokens
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.registration_tokens TO service_role;

CREATE INDEX registration_tokens_expiry_idx
ON public.registration_tokens (expires_at);

-- 4. Private model contact details.
CREATE TABLE public.model_private_contacts (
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

ALTER TABLE public.model_private_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.model_private_contacts
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.model_private_contacts TO service_role;

-- 5. Keep account categories immutable.
CREATE OR REPLACE FUNCTION public.prevent_account_type_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Existing legacy accounts with no category may choose one once.
  -- Once a category exists, members cannot switch it themselves.
  IF OLD.account_type IS NOT NULL
     AND OLD.account_type IS DISTINCT FROM NEW.account_type THEN
    RAISE EXCEPTION 'ACCOUNT_TYPE_IMMUTABLE'
      USING ERRCODE = 'P0001',
      HINT = 'Account category cannot be changed after registration.';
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

-- 6. Prevent direct client-side profile creation.
DROP POLICY IF EXISTS "Members can create their own profile"
ON public.profiles;

REVOKE INSERT ON public.profiles FROM anon, authenticated;

-- 7. Validate profile records created during Auth registration.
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

  IF NEW.full_name IS NULL
     OR char_length(trim(NEW.full_name)) < 2 THEN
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

-- 8. Consume a one-use registration token during Auth signup.
-- The token must have been created by the privileged Edge Function.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider', '');
  supplied_token uuid;
  registration public.registration_tokens%ROWTYPE;
BEGIN
  -- Google OAuth may create an identity without a member profile.
  -- Such an identity receives no administrator privileges automatically.
  IF provider = 'google' AND
     NULLIF(meta->>'registration_token', '') IS NULL THEN
    RETURN NEW;
  END IF;

  IF NULLIF(meta->>'registration_token', '') IS NULL THEN
    RAISE EXCEPTION 'SECURE_REGISTRATION_REQUIRED'
      USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    supplied_token := (meta->>'registration_token')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_TOKEN'
      USING ERRCODE = 'P0001';
  END;

  SELECT *
  INTO registration
  FROM public.registration_tokens
  WHERE token_id = supplied_token
    AND lower(email) = lower(NEW.email)
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED'
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    account_type,
    city,
    state,
    country
  )
  VALUES (
    NEW.id,
    registration.full_name,
    registration.account_type,
    registration.city,
    registration.state,
    registration.country
  );

  IF registration.account_type = 'model' THEN
    INSERT INTO public.model_private_contacts (
      model_id,
      contact_phone,
      whatsapp_number
    )
    VALUES (
      NEW.id,
      registration.contact_phone,
      registration.whatsapp_number
    );
  END IF;

  -- A token can only be used once.
  DELETE FROM public.registration_tokens
  WHERE token_id = supplied_token;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated;

-- 9. Separate administrator identities and permissions.
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY
    REFERENCES auth.users(id) ON DELETE RESTRICT,

  permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_users
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.admin_users TO service_role;

-- Admin records must be provisioned through a trusted server-side process.
-- Never allow public registration to assign administrator privileges.

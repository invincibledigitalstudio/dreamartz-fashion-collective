
-- 0005: Account security and private model contacts

-- 1. Validate new account registration.
-- The administrator identity is separate from member account categories.

CREATE OR REPLACE FUNCTION public.validate_profile_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  user_email text;
  meta jsonb;
BEGIN
  SELECT email, COALESCE(raw_user_meta_data, '{}'::jsonb)
  INTO user_email, meta
  FROM auth.users
  WHERE id = NEW.id;

  -- Only the designated administrator identity may have no member category.
  IF NEW.account_type IS NULL THEN
    IF lower(COALESCE(user_email, '')) <> 'nitinkmr69@gmail.com' THEN
      RAISE EXCEPTION 'ACCOUNT_CATEGORY_REQUIRED'
        USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF lower(COALESCE(user_email, '')) = 'nitinkmr69@gmail.com' THEN
      RAISE EXCEPTION 'ADMIN_ACCOUNT_MUST_NOT_HAVE_MEMBER_CATEGORY'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Model registration requires both private contact numbers.
  IF NEW.account_type = 'model' THEN
    IF COALESCE(meta->>'contact_phone', '') !~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'
       OR COALESCE(meta->>'whatsapp_number', '') !~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$' THEN
      RAISE EXCEPTION 'MODEL_CONTACT_DETAILS_REQUIRED_OR_INVALID'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_validate_registration
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.validate_profile_registration();


-- 2. Prevent members from changing their account category.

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

CREATE TRIGGER profiles_prevent_account_type_change
BEFORE UPDATE OF account_type ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_account_type_change();


-- 3. Store model contact details in a private table.

CREATE TABLE public.model_private_contacts (
  model_id uuid PRIMARY KEY
    REFERENCES public.profiles(id) ON DELETE CASCADE,

  contact_phone text NOT NULL,
  whatsapp_number text NOT NULL,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT contact_phone_indian_format
    CHECK (contact_phone ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'),

  CONSTRAINT whatsapp_number_indian_format
    CHECK (whatsapp_number ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$')
);

ALTER TABLE public.model_private_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.model_private_contacts
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.model_private_contacts TO service_role;


-- 4. Save model contact details automatically after registration.

CREATE OR REPLACE FUNCTION public.save_model_private_contacts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  meta jsonb;
BEGIN
  IF NEW.account_type = 'model' THEN
    SELECT COALESCE(raw_user_meta_data, '{}'::jsonb)
    INTO meta
    FROM auth.users
    WHERE id = NEW.id;

    INSERT INTO public.model_private_contacts (
      model_id,
      contact_phone,
      whatsapp_number
    )
    VALUES (
      NEW.id,
      meta->>'contact_phone',
      meta->>'whatsapp_number'
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.save_model_private_contacts()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_save_private_contacts
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.save_model_private_contacts();

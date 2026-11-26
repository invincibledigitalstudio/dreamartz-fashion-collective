
-- 0005: Account category protection and private model contact details

-- 1. Prevent members from changing their assigned account category.
CREATE OR REPLACE FUNCTION public.prevent_account_type_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.account_type IS NOT NULL
     AND NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    RAISE EXCEPTION 'ACCOUNT_TYPE_IMMUTABLE'
      USING ERRCODE = 'P0001',
      HINT = 'To change account category, delete the account and register again.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_prevent_account_type_change
BEFORE UPDATE OF account_type ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_account_type_change();


-- 2. Store model contact details separately from public profiles.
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

-- No direct access for public visitors or ordinary members.
REVOKE ALL ON public.model_private_contacts FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.model_private_contacts TO service_role;


-- 3. Automatically save private contact details when a model profile is created.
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

    SELECT raw_user_meta_data
    INTO meta
    FROM auth.users
    WHERE id = NEW.id;

    IF NULLIF(meta->>'contact_phone', '') IS NULL
       OR NULLIF(meta->>'whatsapp_number', '') IS NULL THEN
      RAISE EXCEPTION 'MODEL_CONTACT_DETAILS_REQUIRED'
        USING ERRCODE = 'P0001';
    END IF;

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


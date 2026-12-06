-- Require a private date of birth for every newly created member registration token.
-- Existing accounts are not assigned guessed dates; they can be asked to complete this later.
CREATE OR REPLACE FUNCTION public.require_registration_birth_date()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.birth_date IS NULL OR NEW.birth_date >= CURRENT_DATE THEN
    RAISE EXCEPTION 'VALID_DATE_OF_BIRTH_REQUIRED' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS registration_tokens_require_birth_date ON public.registration_tokens;
CREATE TRIGGER registration_tokens_require_birth_date
BEFORE INSERT OR UPDATE OF birth_date ON public.registration_tokens
FOR EACH ROW EXECUTE FUNCTION public.require_registration_birth_date();
COMMENT ON COLUMN public.registration_tokens.birth_date IS 'Private date of birth, required for all new account registrations; copied into member_private_details by handle_new_user.';


-- Keep the model age calculation source populated from the private DOB record.
-- The model_profiles table is RLS-protected; public profile functions expose age
-- only when the model has enabled the existing show_age setting.
CREATE OR REPLACE FUNCTION public.sync_model_birth_date_from_private_details()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.birth_date IS NULL THEN
    SELECT d.birth_date INTO NEW.birth_date
    FROM public.member_private_details d
    WHERE d.member_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS model_profiles_sync_private_birth_date ON public.model_profiles;
CREATE TRIGGER model_profiles_sync_private_birth_date
BEFORE INSERT ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_model_birth_date_from_private_details();

UPDATE public.model_profiles m
SET birth_date = d.birth_date
FROM public.member_private_details d
WHERE d.member_id = m.id AND m.birth_date IS NULL;

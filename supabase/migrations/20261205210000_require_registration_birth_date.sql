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

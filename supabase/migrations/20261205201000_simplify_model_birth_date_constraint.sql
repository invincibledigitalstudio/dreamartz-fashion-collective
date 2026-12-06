ALTER TABLE public.registration_tokens
  DROP CONSTRAINT IF EXISTS registration_model_birth_date_required;

ALTER TABLE public.registration_tokens
  ADD CONSTRAINT registration_model_birth_date_required
  CHECK (account_type <> 'model' OR birth_date IS NOT NULL) NOT VALID;
-- Ensure the private registration token carries the model's date of birth.
ALTER TABLE public.registration_tokens
  ADD COLUMN IF NOT EXISTS birth_date date;

-- Require a verified date of birth for every new Model registration.
-- Existing pending registration tokens are not rewritten; NOT VALID preserves them
-- while enforcing the rule for all new registrations immediately.
ALTER TABLE public.registration_tokens
  ADD CONSTRAINT registration_model_birth_date_required
  CHECK (
    account_type <> 'model'
    OR (
      birth_date IS NOT NULL
      AND birth_date < CURRENT_DATE
      AND birth_date <= (CURRENT_DATE - INTERVAL '18 years')::date
    )
  ) NOT VALID;

ALTER TABLE public.registration_tokens
  ADD CONSTRAINT registration_birth_date_not_future
  CHECK (birth_date IS NULL OR birth_date < CURRENT_DATE) NOT VALID;

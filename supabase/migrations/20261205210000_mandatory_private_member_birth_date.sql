-- Store member date of birth privately and require it for all new member registrations.
-- Age-proof upload is prepared as optional private metadata; no document upload is enabled yet.

ALTER TABLE public.registration_tokens
  ADD COLUMN IF NOT EXISTS birth_date date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'registration_tokens_birth_date_required'
      AND conrelid = 'public.registration_tokens'::regclass
  ) THEN
    ALTER TABLE public.registration_tokens
      ADD CONSTRAINT registration_tokens_birth_date_required
      CHECK (birth_date IS NOT NULL) NOT VALID;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.member_private_details (
  member_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  birth_date date NOT NULL,
  age_proof_storage_path text,
  age_proof_status text NOT NULL DEFAULT 'not_submitted'
    CHECK (age_proof_status IN ('not_submitted', 'pending', 'verified', 'rejected')),
  age_proof_uploaded_at timestamptz,
  age_proof_reviewed_at timestamptz,
  age_proof_reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT member_private_birth_date_not_future CHECK (birth_date <= CURRENT_DATE)
);

ALTER TABLE public.member_private_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_private_details FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.member_private_details TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data,'{}'::jsonb);
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider','');
  supplied_token uuid;
  registration public.registration_tokens%ROWTYPE;
BEGIN
  IF provider = 'google' AND NULLIF(meta->>'registration_token','') IS NULL THEN
    RETURN NEW;
  END IF;

  IF NULLIF(meta->>'registration_token','') IS NULL THEN
    RAISE EXCEPTION 'SECURE_REGISTRATION_REQUIRED' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    supplied_token := (meta->>'registration_token')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_TOKEN' USING ERRCODE = 'P0001';
  END;

  SELECT * INTO registration
  FROM public.registration_tokens
  WHERE token_id = supplied_token
    AND lower(email) = lower(NEW.email)
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' USING ERRCODE = 'P0001';
  END IF;

  IF registration.birth_date IS NULL OR registration.birth_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'VALID_DATE_OF_BIRTH_REQUIRED' USING ERRCODE = 'P0001';
  END IF;

  IF registration.birth_date > (CURRENT_DATE - INTERVAL '18 years')::date THEN
    RAISE EXCEPTION 'GUARDIAN_ACCOUNT_REQUIRED_FOR_CHILD_ARTISTS' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country)
  VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country);

  INSERT INTO public.member_private_details(member_id,birth_date)
  VALUES(NEW.id,registration.birth_date);

  IF registration.account_type IN ('model','agency') THEN
    INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number)
    VALUES(NEW.id,registration.contact_phone,registration.whatsapp_number);
  END IF;

  IF registration.account_type = 'model' THEN
    INSERT INTO public.model_profiles(
      id,gender,height_cm,show_height,bust_cm,chest_cm,waist_cm,hips_cm,
      clothing_size,hair_colour,eye_colour,experience_years
    )
    VALUES(
      NEW.id,registration.gender,registration.height_cm,false,registration.bust_cm,
      registration.chest_cm,registration.waist_cm,registration.hips_cm,
      registration.clothing_size,registration.hair_colour,registration.eye_colour,
      COALESCE(registration.experience_years,0)
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  DELETE FROM public.registration_tokens WHERE token_id = supplied_token;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

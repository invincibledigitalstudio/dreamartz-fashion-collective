-- Capture optional, gender-responsive model details during secure registration.
-- This migration is additive and does not change existing member records.

ALTER TABLE public.registration_tokens
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS height_cm integer,
  ADD COLUMN IF NOT EXISTS bust_cm integer,
  ADD COLUMN IF NOT EXISTS chest_cm integer,
  ADD COLUMN IF NOT EXISTS waist_cm integer,
  ADD COLUMN IF NOT EXISTS hips_cm integer,
  ADD COLUMN IF NOT EXISTS clothing_size text,
  ADD COLUMN IF NOT EXISTS hair_colour text,
  ADD COLUMN IF NOT EXISTS eye_colour text,
  ADD COLUMN IF NOT EXISTS experience_years integer;

ALTER TABLE public.model_profiles
  ADD COLUMN IF NOT EXISTS bust_cm integer,
  ADD COLUMN IF NOT EXISTS chest_cm integer,
  ADD COLUMN IF NOT EXISTS waist_cm integer,
  ADD COLUMN IF NOT EXISTS hips_cm integer,
  ADD COLUMN IF NOT EXISTS clothing_size text,
  ADD COLUMN IF NOT EXISTS hair_colour text,
  ADD COLUMN IF NOT EXISTS eye_colour text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registration_model_gender_valid') THEN
    ALTER TABLE public.registration_tokens ADD CONSTRAINT registration_model_gender_valid
      CHECK (gender IS NULL OR gender IN ('female','male','non_binary','other'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registration_model_gender_required') THEN
    ALTER TABLE public.registration_tokens ADD CONSTRAINT registration_model_gender_required
      CHECK ((account_type = 'model' AND gender IS NOT NULL) OR (account_type <> 'model' AND gender IS NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registration_model_measurements_valid') THEN
    ALTER TABLE public.registration_tokens ADD CONSTRAINT registration_model_measurements_valid CHECK (
      (height_cm IS NULL OR height_cm BETWEEN 100 AND 230) AND
      (bust_cm IS NULL OR bust_cm BETWEEN 40 AND 180) AND
      (chest_cm IS NULL OR chest_cm BETWEEN 40 AND 180) AND
      (waist_cm IS NULL OR waist_cm BETWEEN 35 AND 160) AND
      (hips_cm IS NULL OR hips_cm BETWEEN 50 AND 180) AND
      (experience_years IS NULL OR experience_years BETWEEN 0 AND 80) AND
      (clothing_size IS NULL OR char_length(clothing_size) <= 30) AND
      (hair_colour IS NULL OR char_length(hair_colour) <= 50) AND
      (eye_colour IS NULL OR char_length(eye_colour) <= 50)
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'model_profile_measurements_valid') THEN
    ALTER TABLE public.model_profiles ADD CONSTRAINT model_profile_measurements_valid CHECK (
      (bust_cm IS NULL OR bust_cm BETWEEN 40 AND 180) AND
      (chest_cm IS NULL OR chest_cm BETWEEN 40 AND 180) AND
      (waist_cm IS NULL OR waist_cm BETWEEN 35 AND 160) AND
      (hips_cm IS NULL OR hips_cm BETWEEN 50 AND 180) AND
      (clothing_size IS NULL OR char_length(clothing_size) <= 30) AND
      (hair_colour IS NULL OR char_length(hair_colour) <= 50) AND
      (eye_colour IS NULL OR char_length(eye_colour) <= 50)
    );
  END IF;
END $$;

-- Preserve the secure registration-token flow. Model details are copied only
-- after email confirmation, and private measurements are not added to public RPCs.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public,auth AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data,'{}'::jsonb);
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider','');
  supplied_token uuid;
  registration public.registration_tokens%ROWTYPE;
BEGIN
  IF provider = 'google' AND NULLIF(meta->>'registration_token','') IS NULL THEN RETURN NEW; END IF;
  IF NULLIF(meta->>'registration_token','') IS NULL THEN
    RAISE EXCEPTION 'SECURE_REGISTRATION_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  BEGIN
    supplied_token := (meta->>'registration_token')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_TOKEN' USING ERRCODE = 'P0001';
  END;
  SELECT * INTO registration FROM public.registration_tokens
  WHERE token_id = supplied_token AND lower(email) = lower(NEW.email) AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country)
  VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country);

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

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;

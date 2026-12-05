-- Keep model date of birth private and enforce age at the database boundary.
ALTER TABLE public.model_private_contacts
  ADD COLUMN IF NOT EXISTS birth_date date;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registration_model_birth_date_required') THEN
    ALTER TABLE public.registration_tokens
      ADD CONSTRAINT registration_model_birth_date_required
      CHECK (
        (account_type = 'model' AND birth_date IS NOT NULL
          AND birth_date < current_date
          AND birth_date <= (current_date - interval '18 years')::date)
        OR
        (account_type <> 'model' AND birth_date IS NULL)
      );
  END IF;
END $$;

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

  IF registration.account_type = 'model' AND (
    registration.birth_date IS NULL OR registration.birth_date >= current_date
    OR registration.birth_date > (current_date - interval '18 years')::date
  ) THEN
    RAISE EXCEPTION 'MODEL_MUST_BE_AT_LEAST_18' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country)
  VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country);

  IF registration.account_type IN ('model','agency') THEN
    INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
    VALUES(NEW.id,registration.contact_phone,registration.whatsapp_number,
      CASE WHEN registration.account_type = 'model' THEN registration.birth_date ELSE NULL END);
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

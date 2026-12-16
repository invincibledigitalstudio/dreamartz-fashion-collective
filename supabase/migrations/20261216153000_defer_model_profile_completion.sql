-- Defer model profile completion until after account creation while preserving manual review and the 24-hour provisional access window.

ALTER TABLE public.registration_tokens
  DROP CONSTRAINT IF EXISTS registration_private_contacts_required;

ALTER TABLE public.model_private_contacts
  DROP CONSTRAINT IF EXISTS model_contact_phone_format,
  DROP CONSTRAINT IF EXISTS model_whatsapp_number_format;

ALTER TABLE public.model_private_contacts
  ADD CONSTRAINT model_contact_phone_e164 CHECK (contact_phone ~ '^\\+[1-9][0-9]{7,14}$'),
  ADD CONSTRAINT model_whatsapp_number_e164 CHECK (whatsapp_number ~ '^\\+[1-9][0-9]{7,14}$');

CREATE OR REPLACE FUNCTION public.guard_model_approval_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_profile_status text;
BEGIN
  IF TG_OP='INSERT' THEN
    SELECT approval_status INTO v_profile_status FROM public.profiles WHERE id=NEW.id;
    IF v_profile_status='pending' THEN
      NEW.is_public:=false;
      NEW.approval_status:='pending';
      NEW.reviewed_at:=null;
      NEW.reviewed_by:=null;
      NEW.review_note:=null;
    ELSIF auth.uid() IS NULL OR NOT public.has_admin_permission('approve_models') THEN
      NEW.is_public:=false;
      NEW.approval_status:=COALESCE(v_profile_status,'pending');
      NEW.reviewed_at:=null;
      NEW.reviewed_by:=null;
      NEW.review_note:=null;
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (OLD.approval_status IS DISTINCT FROM NEW.approval_status
      OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at
      OR OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by
      OR OLD.review_note IS DISTINCT FROM NEW.review_note)
      AND NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRES_ADMIN' USING ERRCODE='42501';
  END IF;
  IF NEW.is_public AND NEW.approval_status<>'approved' THEN
    RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRED' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data,'{}'::jsonb);
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider','');
  supplied_token uuid;
  registration public.registration_tokens%ROWTYPE;
BEGIN
  IF provider='google' AND NULLIF(meta->>'registration_token','') IS NULL THEN RETURN NEW; END IF;
  IF NULLIF(meta->>'registration_token','') IS NULL THEN
    RAISE EXCEPTION 'SECURE_REGISTRATION_REQUIRED' USING ERRCODE='P0001';
  END IF;
  BEGIN
    supplied_token := (meta->>'registration_token')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_TOKEN' USING ERRCODE='P0001';
  END;
  SELECT * INTO registration FROM public.registration_tokens
    WHERE token_id=supplied_token AND lower(email)=lower(NEW.email) AND expires_at>now()
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' USING ERRCODE='P0001'; END IF;

  IF registration.account_type='model' AND (
    registration.birth_date IS NULL OR registration.birth_date>=current_date
    OR registration.birth_date>(current_date-interval '18 years')::date
    OR registration.gender IS NULL OR registration.gender NOT IN ('female','male','non_binary','other')
  ) THEN
    RAISE EXCEPTION 'MODEL_MUST_BE_AT_LEAST_18_AND_HAVE_GENDER' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country,approval_status,provisional_access_started_at)
    VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,
      COALESCE(registration.country,'India'),'pending',now());

  IF registration.contact_phone IS NOT NULL AND registration.whatsapp_number IS NOT NULL THEN
    INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
      VALUES(NEW.id,registration.contact_phone,registration.whatsapp_number,
        CASE WHEN registration.account_type='model' THEN registration.birth_date ELSE NULL END);
  END IF;

  IF registration.account_type='model' THEN
    INSERT INTO public.model_profiles(id,gender,birth_date,is_public,approval_status)
      VALUES(NEW.id,registration.gender,registration.birth_date,false,'pending')
      ON CONFLICT(id) DO NOTHING;
  END IF;

  DELETE FROM public.registration_tokens WHERE token_id=supplied_token;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_model_private_contacts()
RETURNS TABLE(contact_phone text, whatsapp_number text, birth_date date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,auth AS $
  SELECT c.contact_phone,c.whatsapp_number,COALESCE(c.birth_date,m.birth_date)
  FROM public.model_private_contacts c
  JOIN public.model_profiles m ON m.id=c.model_id
  WHERE c.model_id=auth.uid()
  UNION ALL
  SELECT NULL::text,NULL::text,m.birth_date
  FROM public.model_profiles m
  WHERE m.id=auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.model_private_contacts c WHERE c.model_id=auth.uid());
$;

REVOKE ALL ON FUNCTION public.get_my_model_private_contacts() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_model_private_contacts() TO authenticated;

CREATE OR REPLACE FUNCTION public.save_my_model_private_contacts(
  _contact_phone text,
  _whatsapp_number text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
  v_birth_date date;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_model_account(auth.uid()) THEN
    RAISE EXCEPTION 'MODEL_ACCOUNT_REQUIRED' USING ERRCODE='42501';
  END IF;
  IF _contact_phone !~ '^\\+[1-9][0-9]{7,14}$'
     OR _whatsapp_number !~ '^\\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'INVALID_PRIVATE_CONTACT_NUMBER' USING ERRCODE='22023';
  END IF;
  SELECT birth_date INTO v_birth_date FROM public.model_profiles WHERE id=auth.uid();
  INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
    VALUES(auth.uid(),_contact_phone,_whatsapp_number,v_birth_date)
  ON CONFLICT(model_id) DO UPDATE SET
    contact_phone=EXCLUDED.contact_phone,
    whatsapp_number=EXCLUDED.whatsapp_number,
    birth_date=EXCLUDED.birth_date,
    updated_at=now();
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_model_private_contacts(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_my_model_private_contacts(text,text) TO authenticated;

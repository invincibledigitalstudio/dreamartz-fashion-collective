-- New model registrations require a private contact phone; WhatsApp remains optional.
-- Existing model_private_contacts rows are preserved as-is.
ALTER TABLE public.model_private_contacts
  ALTER COLUMN whatsapp_number DROP NOT NULL;

ALTER TABLE public.model_private_contacts
  DROP CONSTRAINT IF EXISTS model_whatsapp_number_e164,
  ADD CONSTRAINT model_whatsapp_number_e164
    CHECK (whatsapp_number IS NULL OR whatsapp_number ~ '^[+][1-9][0-9]{7,14}$');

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
    OR registration.contact_phone IS NULL
    OR registration.contact_phone !~ '^[+][1-9][0-9]{7,14}$'
  ) THEN
    RAISE EXCEPTION 'MODEL_MUST_HAVE_VALID_PRIVATE_PHONE_DOB_AND_GENDER' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country,approval_status,provisional_access_started_at)
    VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,
      COALESCE(registration.country,'India'),'pending',now());

  IF registration.contact_phone IS NOT NULL THEN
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

CREATE OR REPLACE FUNCTION public.save_my_model_private_contacts(
  _contact_phone text,
  _whatsapp_number text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
  v_birth_date date;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_model_account(auth.uid()) THEN
    RAISE EXCEPTION 'MODEL_ACCOUNT_REQUIRED' USING ERRCODE='42501';
  END IF;
  IF _contact_phone IS NULL OR _contact_phone !~ '^[+][1-9][0-9]{7,14}$'
     OR (_whatsapp_number IS NOT NULL AND _whatsapp_number !~ '^[+][1-9][0-9]{7,14}$') THEN
    RAISE EXCEPTION 'INVALID_PRIVATE_CONTACT_NUMBER' USING ERRCODE='22023';
  END IF;
  SELECT birth_date INTO v_birth_date FROM public.model_profiles WHERE id=auth.uid();
  INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
    VALUES(auth.uid(),_contact_phone,_whatsapp_number,v_birth_date)
  ON CONFLICT(model_id) DO UPDATE SET
    contact_phone=EXCLUDED.contact_phone,
    whatsapp_number=COALESCE(EXCLUDED.whatsapp_number,public.model_private_contacts.whatsapp_number),
    birth_date=EXCLUDED.birth_date,
    updated_at=now();
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_model_private_contacts(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_my_model_private_contacts(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resubmit_rejected_member_account(_user_id uuid, _token_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
  r public.registration_tokens%ROWTYPE;
  p public.profiles%ROWTYPE;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id=_user_id FOR UPDATE;
  IF NOT FOUND OR p.approval_status<>'rejected' THEN
    RAISE EXCEPTION 'ACCOUNT_NOT_ELIGIBLE_FOR_RESUBMISSION' USING ERRCODE='P0001';
  END IF;
  SELECT * INTO r FROM public.registration_tokens
    WHERE token_id=_token_id AND lower(email)=(SELECT lower(email) FROM auth.users WHERE id=_user_id)
      AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' USING ERRCODE='P0001'; END IF;
  IF p.account_type::text<>r.account_type::text THEN
    RAISE EXCEPTION 'ACCOUNT_CATEGORY_CANNOT_BE_CHANGED' USING ERRCODE='P0001';
  END IF;
  IF r.account_type='model' AND (r.birth_date IS NULL OR r.gender IS NULL OR r.contact_phone IS NULL
    OR r.contact_phone !~ '^[+][1-9][0-9]{7,14}$') THEN
    RAISE EXCEPTION 'MODEL_DOB_GENDER_AND_PHONE_REQUIRED' USING ERRCODE='22023';
  END IF;

  UPDATE public.profiles SET full_name=r.full_name,city=NULL,state=NULL,country='India',
    approval_status='pending',provisional_access_started_at=now(),
    reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now()
    WHERE id=_user_id;

  IF r.contact_phone IS NOT NULL THEN
    INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
      VALUES(_user_id,r.contact_phone,r.whatsapp_number,CASE WHEN r.account_type='model' THEN r.birth_date ELSE NULL END)
    ON CONFLICT(model_id) DO UPDATE SET contact_phone=excluded.contact_phone,
      whatsapp_number=COALESCE(excluded.whatsapp_number,public.model_private_contacts.whatsapp_number),birth_date=excluded.birth_date,updated_at=now();
  END IF;

  IF r.account_type='model' THEN
    INSERT INTO public.model_profiles(id,gender,birth_date,approval_status,is_public,reviewed_at,reviewed_by,review_note)
      VALUES(_user_id,r.gender,r.birth_date,'pending',false,null,null,null)
    ON CONFLICT(id) DO UPDATE SET gender=excluded.gender,birth_date=excluded.birth_date,
      approval_status='pending',is_public=false,reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now();
  END IF;

  DELETE FROM public.registration_tokens WHERE token_id=_token_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
    VALUES(null,'member_account_resubmitted','account',_user_id::text,
      jsonb_build_object('account_type',r.account_type::text,'previous_status','rejected'));
END;
$$;

-- WhatsApp is optional for profile publication; only the private contact phone is required.
CREATE OR REPLACE FUNCTION public.guard_model_approval_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_profile_status text;
BEGIN
  IF TG_OP='INSERT' THEN
    SELECT approval_status INTO v_profile_status FROM public.profiles WHERE id=NEW.id;
    IF v_profile_status='pending' THEN
      NEW.is_public:=false; NEW.approval_status:='pending'; NEW.reviewed_at:=null; NEW.reviewed_by:=null; NEW.review_note:=null;
    ELSIF auth.uid() IS NULL OR NOT public.has_admin_permission('approve_models') THEN
      NEW.is_public:=false; NEW.approval_status:=COALESCE(v_profile_status,'pending'); NEW.reviewed_at:=null; NEW.reviewed_by:=null; NEW.review_note:=null;
    END IF;
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (OLD.approval_status IS DISTINCT FROM NEW.approval_status OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at
      OR OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by OR OLD.review_note IS DISTINCT FROM NEW.review_note)
      AND NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRES_ADMIN' USING ERRCODE='42501';
  END IF;
  IF NEW.is_public THEN
    IF NEW.approval_status<>'approved' THEN RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRED' USING ERRCODE='42501'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.model_private_contacts c WHERE c.model_id=NEW.id AND NULLIF(trim(c.contact_phone),'') IS NOT NULL)
      OR NEW.gender IS NULL OR NEW.birth_date IS NULL OR NEW.height_in IS NULL OR NEW.waist_in IS NULL OR NEW.hips_in IS NULL
      OR NULLIF(trim(NEW.clothing_size),'') IS NULL OR NULLIF(trim(NEW.hair_colour),'') IS NULL OR NULLIF(trim(NEW.eye_colour),'') IS NULL
      OR cardinality(NEW.categories)=0 OR cardinality(NEW.skills)=0 OR NEW.avatar_path IS NULL
      OR NOT EXISTS (SELECT 1 FROM public.model_photos photo WHERE photo.model_id=NEW.id)
      OR (NEW.gender='female' AND NEW.bust_in IS NULL) OR (NEW.gender='male' AND NEW.chest_in IS NULL)
      OR (NEW.gender IN ('non_binary','other') AND NEW.bust_in IS NULL AND NEW.chest_in IS NULL) THEN
      RAISE EXCEPTION 'MODEL_PROFILE_INCOMPLETE' USING ERRCODE='22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

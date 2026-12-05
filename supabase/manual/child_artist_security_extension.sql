-- Pending feature migration: blocked by missing LIVE prerequisites. Apply with
-- Lovable's migration tool after reconciliation; do not replay initial-schema SQL.
DO $$ BEGIN
  IF to_regclass('public.child_artist_profiles') IS NULL
    OR to_regclass('public.messages') IS NULL
    OR to_regprocedure('public.has_admin_permission(text)') IS NULL
    OR to_regprocedure('public.has_active_premium(uuid)') IS NULL
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='agency_logo_path') THEN
    RAISE EXCEPTION 'CHILD_FEATURE_PREREQUISITES_MISSING';
  END IF;
END $$;

ALTER TABLE public.child_artist_profiles ADD COLUMN IF NOT EXISTS gender text;
GRANT ALL ON public.child_artist_profiles TO service_role;
REVOKE ALL ON public.child_artist_profiles FROM anon;

CREATE OR REPLACE FUNCTION public.child_casting_eligible()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p JOIN storage.objects o
      ON o.bucket_id='agency-logos' AND o.name=p.agency_logo_path
    WHERE p.id=(SELECT auth.uid()) AND p.account_type='agency'
      AND (storage.foldername(o.name))[1]=p.id::text
      AND o.metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp')
      AND (p.agency_website_url ~ '^https?://[^[:space:]]+$'
        OR p.agency_instagram_url ~ '^https?://(www\.)?instagram\.com/[^[:space:]]+$')
  );
$$;

CREATE OR REPLACE FUNCTION public.child_profile_complete(_child_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.child_artist_profiles c
    WHERE c.id=_child_id AND c.guardian_consent
      AND c.birth_date<=current_date AND c.birth_date>(current_date-interval '18 years')::date
      AND char_length(btrim(c.child_name)) BETWEEN 2 AND 120
      AND c.gender IN ('female','male','non_binary','other')
      AND char_length(btrim(c.city)) BETWEEN 1 AND 80
      AND char_length(btrim(c.state)) BETWEEN 1 AND 80
      AND cardinality(c.talent_categories) BETWEEN 1 AND 12
      AND cardinality(c.skills) BETWEEN 1 AND 20);
$$;

CREATE OR REPLACE FUNCTION public.guard_child_artist_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE admin_review boolean:=public.has_admin_permission('approve_models'); changed boolean;
BEGIN
  IF NEW.birth_date>current_date OR NEW.birth_date<=(current_date-interval '18 years')::date THEN
    RAISE EXCEPTION 'CHILD_ARTIST_MUST_BE_UNDER_18' USING ERRCODE='22023';
  END IF;
  IF NOT NEW.guardian_consent THEN RAISE EXCEPTION 'GUARDIAN_CONSENT_REQUIRED'; END IF;
  IF NEW.gender IS NOT NULL AND NEW.gender NOT IN ('female','male','non_binary','other') THEN RAISE EXCEPTION 'INVALID_CHILD_GENDER'; END IF;
  IF char_length(coalesce(NEW.city,''))>80 OR char_length(coalesce(NEW.state,''))>80
    OR char_length(NEW.country)>80 OR cardinality(NEW.talent_categories)>12 OR cardinality(NEW.skills)>20
    OR EXISTS(SELECT 1 FROM unnest(NEW.talent_categories||NEW.skills) t WHERE char_length(t)>40 OR btrim(t)='') THEN
    RAISE EXCEPTION 'CHILD_DETAILS_INVALID';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.guardian_id IS DISTINCT FROM auth.uid() OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND account_type='guardian') THEN
      RAISE EXCEPTION 'GUARDIAN_ACCOUNT_REQUIRED' USING ERRCODE='42501';
    END IF;
    NEW.guardian_consent_at:=now(); changed:=true;
  ELSE
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.guardian_id IS DISTINCT FROM OLD.guardian_id THEN
      RAISE EXCEPTION 'GUARDIAN_OWNERSHIP_IMMUTABLE' USING ERRCODE='42501';
    END IF;
    IF NOT admin_review AND (NEW.guardian_id IS DISTINCT FROM auth.uid() OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND account_type='guardian')) THEN
      RAISE EXCEPTION 'GUARDIAN_ACCOUNT_REQUIRED' USING ERRCODE='42501';
    END IF;
    NEW.guardian_consent_at:=OLD.guardian_consent_at;
    NEW.created_at:=OLD.created_at;
    changed:=ROW(NEW.child_name,NEW.birth_date,NEW.gender,NEW.city,NEW.state,NEW.country,NEW.bio,NEW.talent_categories,NEW.skills)
      IS DISTINCT FROM ROW(OLD.child_name,OLD.birth_date,OLD.gender,OLD.city,OLD.state,OLD.country,OLD.bio,OLD.talent_categories,OLD.skills);
    IF NOT admin_review THEN
      NEW.approval_status:=OLD.approval_status; NEW.is_public:=OLD.is_public;
      NEW.reviewed_at:=OLD.reviewed_at; NEW.reviewed_by:=OLD.reviewed_by; NEW.review_note:=OLD.review_note;
    END IF;
  END IF;
  IF changed THEN
    NEW.approval_status:='pending'; NEW.is_public:=false;
    NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL; NEW.review_note:=NULL;
  END IF;
  NEW.updated_at:=now(); RETURN NEW;
END;
$$;

CREATE TABLE public.child_artist_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES public.child_artist_profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  approval_status text NOT NULL DEFAULT 'pending' CHECK(approval_status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.child_artist_photos TO authenticated;
GRANT ALL ON public.child_artist_photos TO service_role;
ALTER TABLE public.child_artist_photos ENABLE ROW LEVEL SECURITY;
CREATE INDEX child_artist_photos_child_order_idx ON public.child_artist_photos(child_id,sort_order);

CREATE OR REPLACE FUNCTION public.child_guardian_owns(_child_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.child_artist_profiles c JOIN public.profiles p ON p.id=c.guardian_id
    WHERE c.id=_child_id AND c.guardian_id=(SELECT auth.uid()) AND p.account_type='guardian');
$$;
CREATE POLICY "Guardian and reviewers read child photos" ON public.child_artist_photos FOR SELECT TO authenticated
 USING(public.child_guardian_owns(child_id) OR (SELECT public.has_admin_permission('approve_models')));
CREATE POLICY "Guardian adds child photos" ON public.child_artist_photos FOR INSERT TO authenticated
 WITH CHECK(public.child_guardian_owns(child_id));
CREATE POLICY "Guardian and reviewers edit child photos" ON public.child_artist_photos FOR UPDATE TO authenticated
 USING(public.child_guardian_owns(child_id) OR (SELECT public.has_admin_permission('approve_models')))
 WITH CHECK(public.child_guardian_owns(child_id) OR (SELECT public.has_admin_permission('approve_models')));
CREATE POLICY "Guardian deletes child photos" ON public.child_artist_photos FOR DELETE TO authenticated
 USING(public.child_guardian_owns(child_id));

CREATE OR REPLACE FUNCTION public.guard_child_photo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; guardian uuid; changed boolean; admin_review boolean:=public.has_admin_permission('approve_models');
BEGIN
  cid:=CASE WHEN TG_OP='DELETE' THEN OLD.child_id ELSE NEW.child_id END;
  SELECT guardian_id INTO guardian FROM public.child_artist_profiles WHERE id=cid FOR UPDATE;
  -- Parent cascade deletion has already removed the profile.
  IF TG_OP='DELETE' AND guardian IS NULL THEN RETURN OLD; END IF;
  IF TG_OP='UPDATE' AND (NEW.child_id IS DISTINCT FROM OLD.child_id OR NEW.id IS DISTINCT FROM OLD.id OR NEW.storage_path IS DISTINCT FROM OLD.storage_path) THEN
    RAISE EXCEPTION 'CHILD_PHOTO_IMMUTABLE: delete and upload a new photo';
  END IF;
  changed:=TG_OP IN ('INSERT','DELETE');
  IF TG_OP='UPDATE' THEN
    changed:=NEW.sort_order IS DISTINCT FROM OLD.sort_order;
    NEW.created_at:=OLD.created_at;
    IF NOT admin_review THEN NEW.approval_status:=OLD.approval_status; END IF;
  END IF;
  IF TG_OP='INSERT' THEN
    IF NOT public.child_guardian_owns(cid) THEN RAISE EXCEPTION 'GUARDIAN_ACCOUNT_REQUIRED' USING ERRCODE='42501'; END IF;
    IF (SELECT count(*) FROM public.child_artist_photos WHERE child_id=cid)>=7 THEN RAISE EXCEPTION 'CHILD_PHOTO_LIMIT_REACHED'; END IF;
    IF (storage.foldername(NEW.storage_path))[1]<>guardian::text OR (storage.foldername(NEW.storage_path))[2]<>cid::text
      OR NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='child-artist-photos' AND o.name=NEW.storage_path
        AND o.metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp')
        AND coalesce((o.metadata->>'size')::bigint,0) BETWEEN 1 AND 10485760) THEN RAISE EXCEPTION 'CHILD_PHOTO_INVALID'; END IF;
    NEW.approval_status:='pending'; NEW.created_at:=now();
  END IF;
  IF changed THEN
    UPDATE public.child_artist_profiles SET approval_status='pending',is_public=false,reviewed_at=NULL,reviewed_by=NULL,review_note=NULL WHERE id=cid;
    -- A guardian cannot change approval columns on the parent trigger; a transaction-local
    -- reset is enforced by the AFTER trigger below, not user-supplied approval values.
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER child_photo_guard BEFORE INSERT OR UPDATE OR DELETE ON public.child_artist_photos FOR EACH ROW EXECUTE FUNCTION public.guard_child_photo();

-- Photo edits must reset the parent even though normal guardian updates cannot set status.
CREATE OR REPLACE FUNCTION public.reset_child_after_photo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN
 cid:=CASE WHEN TG_OP='DELETE' THEN OLD.child_id ELSE NEW.child_id END;
 IF TG_OP='UPDATE' AND NEW.sort_order IS NOT DISTINCT FROM OLD.sort_order AND NEW.approval_status IS NOT DISTINCT FROM OLD.approval_status THEN RETURN NULL; END IF;
 UPDATE public.child_artist_profiles SET approval_status='pending',is_public=false,reviewed_at=NULL,reviewed_by=NULL,review_note=NULL WHERE id=cid;
 RETURN NULL;
END;
$$;
CREATE TRIGGER child_photo_reset AFTER INSERT OR UPDATE OR DELETE ON public.child_artist_photos FOR EACH ROW EXECUTE FUNCTION public.reset_child_after_photo();

CREATE OR REPLACE FUNCTION public.child_storage_manage(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT (storage.foldername(_path))[1]=(SELECT auth.uid())::text AND EXISTS(
  SELECT 1 FROM public.child_artist_profiles c JOIN public.profiles p ON p.id=c.guardian_id
  WHERE c.id::text=(storage.foldername(_path))[2] AND c.guardian_id=(SELECT auth.uid()) AND p.account_type='guardian');
$$;
CREATE OR REPLACE FUNCTION public.child_storage_slots(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT count(*)<7 FROM storage.objects WHERE bucket_id='child-artist-photos'
   AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
   AND (storage.foldername(name))[2]=(storage.foldername(_path))[2];
$$;
CREATE POLICY "Guardians and reviewers read private child media" ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='child-artist-photos' AND (public.child_storage_manage(name) OR (SELECT public.has_admin_permission('approve_models'))));
CREATE POLICY "Guardians upload immutable child media" ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='child-artist-photos' AND public.child_storage_manage(name) AND public.child_storage_slots(name)
   AND lower(name) ~ '\.(jpg|jpeg|png|webp)$');
-- No UPDATE policy: upsert cannot replace already-approved bytes.
CREATE POLICY "Guardians delete unreferenced child media" ON storage.objects FOR DELETE TO authenticated
 USING(bucket_id='child-artist-photos' AND public.child_storage_manage(name)
   AND NOT EXISTS(SELECT 1 FROM public.child_artist_photos cp WHERE cp.storage_path=name));

DROP FUNCTION public.get_public_child_artists();
CREATE FUNCTION public.get_public_child_artists()
RETURNS TABLE(id uuid,child_name text,age_years integer,gender text,city text,state text,country text,bio text,talent_categories text[],skills text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'ELIGIBLE_CASTING_ACCOUNT_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT c.id,c.child_name,date_part('year',age(current_date,c.birth_date))::integer,c.gender,c.city,c.state,c.country,c.bio,c.talent_categories,c.skills
 FROM public.child_artist_profiles c WHERE c.approval_status='approved' AND c.is_public AND public.child_profile_complete(c.id)
 ORDER BY c.created_at DESC LIMIT 100;
END;
$$;
CREATE FUNCTION public.get_child_artist_detail(_child_id uuid)
RETURNS TABLE(id uuid,child_name text,age_years integer,gender text,city text,state text,country text,bio text,talent_categories text[],skills text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'ELIGIBLE_CASTING_ACCOUNT_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT c.id,c.child_name,date_part('year',age(current_date,c.birth_date))::integer,c.gender,c.city,c.state,c.country,c.bio,c.talent_categories,c.skills
 FROM public.child_artist_profiles c WHERE c.id=_child_id AND c.approval_status='approved' AND c.is_public AND public.child_profile_complete(c.id);
END;
$$;
CREATE FUNCTION public.get_approved_child_photos(_child_id uuid)
RETURNS TABLE(id uuid,child_id uuid,storage_path text,sort_order integer,approval_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'ELIGIBLE_CASTING_ACCOUNT_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT cp.id,cp.child_id,cp.storage_path,cp.sort_order,cp.approval_status FROM public.child_artist_photos cp
 JOIN public.child_artist_profiles c ON c.id=cp.child_id WHERE c.id=_child_id AND c.is_public AND c.approval_status='approved'
 AND public.child_profile_complete(c.id) AND cp.approval_status='approved' ORDER BY cp.sort_order,cp.created_at LIMIT 7;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_review_child_artist(_child_id uuid,_decision text,_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_admin_permission('approve_models') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _decision NOT IN ('approved','rejected','changes_requested') OR char_length(coalesce(_note,''))>1000 THEN RAISE EXCEPTION 'INVALID_REVIEW_DECISION'; END IF;
 PERFORM 1 FROM public.child_artist_profiles WHERE id=_child_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CHILD_ARTIST_PROFILE_NOT_FOUND'; END IF;
 IF _decision='approved' AND (NOT public.child_profile_complete(_child_id) OR EXISTS(SELECT 1 FROM public.child_artist_photos WHERE child_id=_child_id AND approval_status='pending')) THEN
   RAISE EXCEPTION 'CHILD_PROFILE_OR_PHOTO_REVIEW_INCOMPLETE'; END IF;
 UPDATE public.child_artist_profiles SET approval_status=_decision,is_public=(_decision='approved'),reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(btrim(_note),'') WHERE id=_child_id;
 INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 VALUES(auth.uid(),'child_artist_profile_reviewed','child_artist_profile',_child_id::text,jsonb_build_object('decision',_decision));
END;
$$;
CREATE FUNCTION public.admin_review_child_photo(_photo_id uuid,_decision text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_admin_permission('approve_models') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'INVALID_REVIEW_DECISION'; END IF;
 UPDATE public.child_artist_photos SET approval_status=_decision WHERE id=_photo_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'CHILD_PHOTO_NOT_FOUND'; END IF;
 INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 VALUES(auth.uid(),'child_artist_photo_reviewed','child_artist_photo',_photo_id::text,jsonb_build_object('decision',_decision));
END;
$$;

CREATE TABLE public.guardian_chat_links (
 guardian_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 agency_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(guardian_id,agency_id)
);
GRANT SELECT ON public.guardian_chat_links TO authenticated;
GRANT ALL ON public.guardian_chat_links TO service_role;
ALTER TABLE public.guardian_chat_links ENABLE ROW LEVEL SECURITY;
CREATE INDEX guardian_chat_links_agency_idx ON public.guardian_chat_links(agency_id,guardian_id);
CREATE POLICY "Participants read guardian chat authorization" ON public.guardian_chat_links FOR SELECT TO authenticated
 USING(guardian_id=(SELECT auth.uid()) OR agency_id=(SELECT auth.uid()));
CREATE FUNCTION public.start_child_guardian_chat(_child_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE guardian uuid;
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'ELIGIBLE_CASTING_ACCOUNT_REQUIRED' USING ERRCODE='42501'; END IF;
 SELECT guardian_id INTO guardian FROM public.child_artist_profiles WHERE id=_child_id AND is_public AND approval_status='approved' AND public.child_profile_complete(id) FOR SHARE;
 IF guardian IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=guardian AND account_type='guardian') THEN RAISE EXCEPTION 'APPROVED_CHILD_PROFILE_REQUIRED'; END IF;
 INSERT INTO public.guardian_chat_links(guardian_id,agency_id) VALUES(guardian,auth.uid()) ON CONFLICT DO NOTHING;
 RETURN guardian;
END;
$$;
CREATE FUNCTION public.guardian_chat_pair_allowed(_a uuid,_b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.guardian_chat_links l JOIN public.profiles g ON g.id=l.guardian_id JOIN public.profiles a ON a.id=l.agency_id
 WHERE ((_a=l.guardian_id AND _b=l.agency_id) OR (_b=l.guardian_id AND _a=l.agency_id))
 AND g.account_type='guardian' AND a.account_type='agency'
 AND nullif(btrim(a.agency_logo_path),'') IS NOT NULL AND (a.agency_website_url ~ '^https?://[^[:space:]]+$' OR a.agency_instagram_url ~ '^https?://(www\.)?instagram\.com/[^[:space:]]+$'));
$$;
CREATE FUNCTION public.chat_pair_allowed(_a uuid,_b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM public.profiles WHERE id IN (_a,_b) AND account_type='guardian')
 THEN public.guardian_chat_pair_allowed(_a,_b) ELSE true END;
$$;
DROP POLICY "Participants view their messages" ON public.messages;
CREATE POLICY "Participants view their messages" ON public.messages FOR SELECT TO authenticated
 USING(((SELECT auth.uid())=sender_id OR (SELECT auth.uid())=recipient_id) AND public.chat_pair_allowed(sender_id,recipient_id));
CREATE OR REPLACE FUNCTION public.get_chat_partner(_member_id uuid)
RETURNS TABLE(id uuid,full_name text,account_type text,city text,country text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR _member_id IS NULL OR _member_id=auth.uid() OR NOT public.chat_pair_allowed(auth.uid(),_member_id) THEN RETURN; END IF;
 IF NOT public.is_public_model(_member_id::text) AND NOT public.guardian_chat_pair_allowed(auth.uid(),_member_id)
 AND NOT EXISTS(SELECT 1 FROM public.messages m WHERE (m.sender_id=auth.uid() AND m.recipient_id=_member_id) OR (m.sender_id=_member_id AND m.recipient_id=auth.uid())) THEN RETURN; END IF;
 RETURN QUERY SELECT p.id,CASE WHEN p.account_type='guardian' THEN 'Parent / Guardian' ELSE p.full_name END,p.account_type::text,
 CASE WHEN p.account_type='guardian' THEN NULL ELSE p.city END,CASE WHEN p.account_type='guardian' THEN NULL ELSE p.country END
 FROM public.profiles p WHERE p.id=_member_id;
END;
$$;
CREATE OR REPLACE FUNCTION public.enforce_chat_daily_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE day_start timestamptz; sent integer; sender_name text; recipient_name text; sender_type text;
BEGIN
 IF NEW.sender_id IS DISTINCT FROM auth.uid() OR NOT public.chat_pair_allowed(NEW.sender_id,NEW.recipient_id)
 OR NOT EXISTS(SELECT 1 FROM public.get_chat_partner(NEW.recipient_id)) THEN RAISE EXCEPTION 'CHAT_NOT_AUTHORIZED' USING ERRCODE='42501'; END IF;
 SELECT CASE WHEN account_type='guardian' THEN 'Parent / Guardian' ELSE full_name END,account_type::text INTO sender_name,sender_type FROM public.profiles WHERE id=NEW.sender_id;
 SELECT CASE WHEN account_type='guardian' THEN 'Parent / Guardian' ELSE full_name END INTO recipient_name FROM public.profiles WHERE id=NEW.recipient_id;
 IF sender_name IS NULL OR recipient_name IS NULL THEN RAISE EXCEPTION 'CHAT_MEMBER_NOT_FOUND'; END IF;
 NEW.sender_name_snapshot:=sender_name; NEW.recipient_name_snapshot:=recipient_name; NEW.created_at:=now(); NEW.read_at:=NULL;
 IF sender_type<>'guardian' AND public.has_active_premium(NEW.sender_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_chat_daily:'||NEW.sender_id::text,0));
 day_start:=date_trunc('day',timezone('Asia/Kolkata',now())) AT TIME ZONE 'Asia/Kolkata';
 SELECT count(*) INTO sent FROM public.messages WHERE sender_id=NEW.sender_id AND created_at>=day_start AND created_at<day_start+interval '1 day';
 IF sent>=10 THEN RAISE EXCEPTION 'CHAT_DAILY_LIMIT_REACHED' USING ERRCODE='P0001',HINT='You have reached 10 messages today. Upgrade to Premium for unlimited chat.'; END IF;
 RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_child_artist_profile(),public.guard_child_photo(),public.reset_child_after_photo(),public.enforce_chat_daily_limit(),public.child_profile_complete(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.child_casting_eligible(),public.child_guardian_owns(uuid),public.child_storage_manage(text),public.child_storage_slots(text),public.get_public_child_artists(),public.get_child_artist_detail(uuid),public.get_approved_child_photos(uuid),public.start_child_guardian_chat(uuid),public.guardian_chat_pair_allowed(uuid,uuid),public.chat_pair_allowed(uuid,uuid),public.admin_review_child_artist(uuid,text,text),public.admin_review_child_photo(uuid,text),public.get_chat_partner(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.child_casting_eligible(),public.child_guardian_owns(uuid),public.child_storage_manage(text),public.child_storage_slots(text),public.get_public_child_artists(),public.get_child_artist_detail(uuid),public.get_approved_child_photos(uuid),public.start_child_guardian_chat(uuid),public.guardian_chat_pair_allowed(uuid,uuid),public.chat_pair_allowed(uuid,uuid),public.admin_review_child_artist(uuid,text,text),public.admin_review_child_photo(uuid,text),public.get_chat_partner(uuid) TO authenticated,service_role;

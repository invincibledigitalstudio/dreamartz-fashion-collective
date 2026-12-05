-- Child artist profiles: casting-only discovery, guardian-managed private photos and safe chat.
ALTER TABLE public.child_artist_profiles
  ADD COLUMN IF NOT EXISTS gender text;

-- The live table is empty at migration time; required profile basics are enforced by trigger.
CREATE TABLE IF NOT EXISTS public.child_artist_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES public.child_artist_profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 6),
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS child_artist_photos_child_idx ON public.child_artist_photos(child_id,sort_order);

ALTER TABLE public.child_artist_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.child_artist_photos FROM anon, authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.child_artist_photos TO authenticated;
GRANT ALL ON public.child_artist_photos TO service_role;

DROP POLICY IF EXISTS "Guardians manage own child photos" ON public.child_artist_photos;
CREATE POLICY "Guardians manage own child photos" ON public.child_artist_photos
FOR ALL TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.child_artist_profiles c
  JOIN public.profiles p ON p.id=c.guardian_id
  WHERE c.id=child_id AND c.guardian_id=auth.uid() AND p.account_type='guardian'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.child_artist_profiles c
  JOIN public.profiles p ON p.id=c.guardian_id
  WHERE c.id=child_id AND c.guardian_id=auth.uid() AND p.account_type='guardian'
));
DROP POLICY IF EXISTS "Admins review child photos" ON public.child_artist_photos;
CREATE POLICY "Admins review child photos" ON public.child_artist_photos
FOR SELECT TO authenticated USING (public.has_admin_permission('approve_models'));

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('child-artist-photos','child-artist-photos',false,10485760,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "Guardians manage child artist photo files" ON storage.objects;
CREATE POLICY "Guardians manage child artist photo files" ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id='child-artist-photos'
  AND (storage.foldername(name))[1]=auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.child_artist_profiles c
    JOIN public.profiles p ON p.id=c.guardian_id
    WHERE c.id::text=(storage.foldername(name))[2] AND c.guardian_id=auth.uid() AND p.account_type='guardian'
  )
)
WITH CHECK (
  bucket_id='child-artist-photos'
  AND (storage.foldername(name))[1]=auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.child_artist_profiles c
    JOIN public.profiles p ON p.id=c.guardian_id
    WHERE c.id::text=(storage.foldername(name))[2] AND c.guardian_id=auth.uid() AND p.account_type='guardian'
  )
);
DROP POLICY IF EXISTS "Admins read child artist photo files" ON storage.objects;
CREATE POLICY "Admins read child artist photo files" ON storage.objects
FOR SELECT TO authenticated USING (bucket_id='child-artist-photos' AND public.has_admin_permission('approve_models'));

CREATE OR REPLACE FUNCTION public.child_casting_eligible()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
   SELECT 1 FROM public.profiles p
   WHERE p.id=auth.uid() AND p.account_type='agency'
     AND NULLIF(btrim(p.agency_logo_path),'') IS NOT NULL
     AND (NULLIF(btrim(p.agency_website_url),'') IS NOT NULL OR NULLIF(btrim(p.agency_instagram_url),'') IS NOT NULL)
     AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='agency-logos'
       AND o.name=p.agency_logo_path AND (storage.foldername(o.name))[1]=auth.uid()::text)
 );
$$;
REVOKE ALL ON FUNCTION public.child_casting_eligible() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.child_casting_eligible() TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_child_artist_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE admin_review boolean := public.has_admin_permission('approve_models');
BEGIN
 IF NEW.birth_date >= current_date OR NEW.birth_date <= (current_date - interval '18 years')::date THEN
   RAISE EXCEPTION 'CHILD_ARTIST_MUST_BE_UNDER_18' USING ERRCODE='22023';
 END IF;
 IF NOT NEW.guardian_consent THEN RAISE EXCEPTION 'GUARDIAN_CONSENT_REQUIRED' USING ERRCODE='22023'; END IF;
 IF NEW.gender IS NULL OR NEW.gender NOT IN ('female','male','non_binary','other')
    OR NULLIF(btrim(NEW.city),'') IS NULL OR NULLIF(btrim(NEW.state),'') IS NULL THEN
   RAISE EXCEPTION 'CHILD_PROFILE_REQUIRED_FIELDS_MISSING' USING ERRCODE='22023';
 END IF;
 IF TG_OP='INSERT' THEN
   NEW.guardian_consent_at:=now();
   IF NOT admin_review THEN
     IF NEW.guardian_id<>auth.uid() OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.account_type='guardian') THEN
       RAISE EXCEPTION 'GUARDIAN_ACCOUNT_REQUIRED' USING ERRCODE='42501';
     END IF;
     NEW.approval_status:='pending'; NEW.is_public:=false; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL; NEW.review_note:=NULL;
   END IF;
 ELSE
   NEW.guardian_consent_at:=OLD.guardian_consent_at;
   IF NOT admin_review THEN
     IF NEW.guardian_id<>OLD.guardian_id OR NEW.guardian_id<>auth.uid() THEN RAISE EXCEPTION 'GUARDIAN_OWNERSHIP_IMMUTABLE' USING ERRCODE='42501'; END IF;
     IF NEW.child_name IS DISTINCT FROM OLD.child_name OR NEW.birth_date IS DISTINCT FROM OLD.birth_date
       OR NEW.gender IS DISTINCT FROM OLD.gender OR NEW.city IS DISTINCT FROM OLD.city OR NEW.state IS DISTINCT FROM OLD.state
       OR NEW.country IS DISTINCT FROM OLD.country OR NEW.bio IS DISTINCT FROM OLD.bio
       OR NEW.talent_categories IS DISTINCT FROM OLD.talent_categories OR NEW.skills IS DISTINCT FROM OLD.skills THEN
       NEW.approval_status:='pending'; NEW.is_public:=false; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL; NEW.review_note:=NULL;
     ELSE
       NEW.approval_status:=OLD.approval_status; NEW.is_public:=OLD.is_public;
       NEW.reviewed_at:=OLD.reviewed_at; NEW.reviewed_by:=OLD.reviewed_by; NEW.review_note:=OLD.review_note;
     END IF;
   END IF;
 END IF;
 NEW.updated_at:=now();
 RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_child_artist_photo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE owner_id uuid; photo_count integer;
BEGIN
 SELECT guardian_id INTO owner_id FROM public.child_artist_profiles WHERE id=NEW.child_id FOR UPDATE;
 IF owner_id IS NULL OR (NOT public.has_admin_permission('approve_models') AND owner_id<>auth.uid()) THEN
   RAISE EXCEPTION 'CHILD_PHOTO_NOT_AUTHORIZED' USING ERRCODE='42501';
 END IF;
 IF TG_OP='UPDATE' THEN
   IF NEW.child_id<>OLD.child_id OR NEW.storage_path<>OLD.storage_path THEN RAISE EXCEPTION 'CHILD_PHOTO_PATH_IMMUTABLE' USING ERRCODE='42501'; END IF;
   IF NOT public.has_admin_permission('approve_models') THEN
     NEW.approval_status:='pending'; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL;
   END IF;
   RETURN NEW;
 END IF;
 SELECT count(*) INTO photo_count FROM public.child_artist_photos WHERE child_id=NEW.child_id;
 IF photo_count>=7 THEN RAISE EXCEPTION 'CHILD_PHOTO_LIMIT_REACHED' USING ERRCODE='22023'; END IF;
 NEW.approval_status:='pending'; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS child_artist_photo_guard ON public.child_artist_photos;
CREATE TRIGGER child_artist_photo_guard BEFORE INSERT OR UPDATE ON public.child_artist_photos
FOR EACH ROW EXECUTE FUNCTION public.guard_child_artist_photo();

CREATE OR REPLACE FUNCTION public.reset_child_after_photo_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE child_key uuid := COALESCE(NEW.child_id,OLD.child_id);
BEGIN
 UPDATE public.child_artist_profiles SET approval_status='pending',is_public=false,reviewed_at=NULL,reviewed_by=NULL,review_note=NULL,updated_at=now()
 WHERE id=child_key;
 RETURN COALESCE(NEW,OLD);
END;
$$;
DROP TRIGGER IF EXISTS child_artist_photo_review_reset ON public.child_artist_photos;
CREATE TRIGGER child_artist_photo_review_reset AFTER INSERT OR UPDATE OR DELETE ON public.child_artist_photos
FOR EACH ROW EXECUTE FUNCTION public.reset_child_after_photo_change();

CREATE OR REPLACE FUNCTION public.admin_review_child_artist(_child_id uuid,_decision text,_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $child_review$
BEGIN
 IF NOT public.has_admin_permission('approve_models') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _decision NOT IN ('approved','rejected','changes_requested') THEN RAISE EXCEPTION 'INVALID_REVIEW_DECISION' USING ERRCODE='22023'; END IF;
 IF _decision='approved' AND EXISTS(SELECT 1 FROM public.child_artist_photos p WHERE p.child_id=_child_id AND p.approval_status<>'approved') THEN
   RAISE EXCEPTION 'CHILD_PHOTOS_PENDING_REVIEW' USING ERRCODE='22023',HINT='Review every uploaded child photo before approving the profile.';
 END IF;
 UPDATE public.child_artist_profiles SET approval_status=_decision,
   is_public=(_decision='approved' AND birth_date>(current_date-interval '18 years')::date),
   reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(btrim(_note),'')
 WHERE id=_child_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'CHILD_ARTIST_PROFILE_NOT_FOUND'; END IF;
 INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 VALUES(auth.uid(),'child_artist_profile_reviewed','child_artist_profile',_child_id::text,jsonb_build_object('decision',_decision));
END;
$child_review$;

CREATE OR REPLACE FUNCTION public.admin_review_child_photo(_photo_id uuid,_decision text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_admin_permission('approve_models') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'INVALID_REVIEW_DECISION' USING ERRCODE='22023'; END IF;
 UPDATE public.child_artist_photos SET approval_status=_decision,reviewed_at=now(),reviewed_by=auth.uid() WHERE id=_photo_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'CHILD_PHOTO_NOT_FOUND'; END IF;
 INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 VALUES(auth.uid(),'child_artist_photo_reviewed','child_artist_photo',_photo_id::text,jsonb_build_object('decision',_decision));
END;
$child_review$;

DROP FUNCTION IF EXISTS public.get_public_child_artists();
CREATE FUNCTION public.get_public_child_artists()
RETURNS TABLE(id uuid,child_name text,age_years integer,gender text,city text,state text,country text,bio text,talent_categories text[],skills text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'AGENCY_CASTING_PROFILE_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT c.id,c.child_name,date_part('year',age(current_date,c.birth_date))::integer,c.gender,c.city,c.state,c.country,c.bio,c.talent_categories,c.skills
 FROM public.child_artist_profiles c WHERE c.is_public=true AND c.approval_status='approved'
 AND c.birth_date>(current_date-interval '18 years')::date
 ORDER BY c.created_at DESC LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.get_public_child_artists() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_child_artists() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_child_artist_detail(_child_id uuid)
RETURNS TABLE(id uuid,child_name text,age_years integer,gender text,city text,state text,country text,bio text,talent_categories text[],skills text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'AGENCY_CASTING_PROFILE_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT c.id,c.child_name,date_part('year',age(current_date,c.birth_date))::integer,c.gender,c.city,c.state,c.country,c.bio,c.talent_categories,c.skills
 FROM public.child_artist_profiles c WHERE c.id=_child_id AND c.is_public=true AND c.approval_status='approved'
 AND c.birth_date>(current_date-interval '18 years')::date;
END;
$$;
CREATE OR REPLACE FUNCTION public.get_approved_child_photos(_child_id uuid)
RETURNS TABLE(id uuid,storage_path text,sort_order integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'AGENCY_CASTING_PROFILE_REQUIRED' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.child_artist_profiles c WHERE c.id=_child_id AND c.is_public=true AND c.approval_status='approved') THEN RETURN; END IF;
 RETURN QUERY SELECT p.id,p.storage_path,p.sort_order FROM public.child_artist_photos p
 WHERE p.child_id=_child_id AND p.approval_status='approved' ORDER BY p.sort_order LIMIT 7;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_child_guardian_chat(_child_id uuid)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE guardian uuid;
BEGIN
 IF NOT public.child_casting_eligible() THEN RAISE EXCEPTION 'AGENCY_CASTING_PROFILE_REQUIRED' USING ERRCODE='42501'; END IF;
 SELECT c.guardian_id INTO guardian FROM public.child_artist_profiles c
 WHERE c.id=_child_id AND c.is_public=true AND c.approval_status='approved'
 AND c.birth_date>(current_date-interval '18 years')::date;
 IF guardian IS NULL THEN RAISE EXCEPTION 'CHILD_PROFILE_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 RETURN guardian;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_chat_partner(_member_id uuid)
RETURNS TABLE(id uuid,full_name text,account_type text,city text,country text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR _member_id IS NULL OR _member_id=auth.uid() THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=_member_id) THEN RETURN; END IF;
 IF NOT public.is_public_model(_member_id::text)
 AND NOT EXISTS(SELECT 1 FROM public.messages m WHERE (m.sender_id=auth.uid() AND m.recipient_id=_member_id) OR (m.sender_id=_member_id AND m.recipient_id=auth.uid()))
 AND NOT EXISTS(SELECT 1 FROM public.child_artist_profiles c WHERE c.guardian_id=_member_id AND c.is_public=true AND c.approval_status='approved' AND public.child_casting_eligible()) THEN RETURN; END IF;
 RETURN QUERY SELECT p.id,CASE WHEN p.account_type='guardian' THEN 'Parent / Guardian' ELSE p.full_name END,p.account_type::text,
 CASE WHEN p.account_type='guardian' THEN NULL ELSE p.city END,p.country FROM public.profiles p WHERE p.id=_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_chat_daily_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_day_start timestamptz; v_sent integer; v_sender_name text; v_recipient_name text; v_sender_type text;
BEGIN
 IF NEW.sender_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'CHAT_SENDER_MISMATCH' USING ERRCODE='42501'; END IF;
 SELECT p.full_name,p.account_type::text INTO v_sender_name,v_sender_type FROM public.profiles p WHERE p.id=NEW.sender_id;
 SELECT CASE WHEN p.account_type='guardian' THEN 'Parent / Guardian' ELSE p.full_name END INTO v_recipient_name FROM public.profiles p WHERE p.id=NEW.recipient_id;
 IF v_sender_name IS NULL OR v_recipient_name IS NULL THEN RAISE EXCEPTION 'CHAT_MEMBER_NOT_FOUND'; END IF;
 NEW.sender_name_snapshot:=CASE WHEN v_sender_type='guardian' THEN 'Parent / Guardian' ELSE v_sender_name END;
 NEW.recipient_name_snapshot:=v_recipient_name; NEW.created_at:=now(); NEW.read_at:=NULL;
 IF v_sender_type<>'guardian' AND public.has_active_premium(NEW.sender_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_chat_daily:'||NEW.sender_id::text,0));
 v_day_start:=date_trunc('day',timezone('Asia/Kolkata',now())) AT TIME ZONE 'Asia/Kolkata';
 SELECT count(*) INTO v_sent FROM public.messages WHERE sender_id=NEW.sender_id AND created_at>=v_day_start AND created_at<v_day_start+interval '1 day';
 IF v_sent>=10 THEN RAISE EXCEPTION 'CHAT_DAILY_LIMIT_REACHED' USING ERRCODE='P0001',HINT='You have reached 10 messages today. Upgrade to Premium for unlimited chat.'; END IF;
 RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_child_artist_photo(),public.reset_child_after_photo_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_review_child_photo(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_review_child_photo(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_child_artist_detail(uuid),public.get_approved_child_photos(uuid),public.start_child_guardian_chat(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_child_artist_detail(uuid),public.get_approved_child_photos(uuid),public.start_child_guardian_chat(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.get_chat_partner(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_chat_partner(uuid) TO authenticated;

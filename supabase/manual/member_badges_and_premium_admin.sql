-- Prepared extension only: NOT applied to the connected database.
-- Run atomically only on a database with the existing approval/admin/Premium schema.
BEGIN;
DO $$
BEGIN
  IF to_regclass('public.premium_memberships') IS NULL
    OR to_regclass('public.admin_users') IS NULL OR to_regclass('public.admin_audit_logs') IS NULL
    OR to_regprocedure('public.is_super_admin_mfa()') IS NULL
    OR to_regprocedure('public.has_admin_permission(text)') IS NULL
    OR to_regprocedure('public.has_active_premium(uuid)') IS NULL
    OR to_regprocedure('public.admin_grant_manual_premium(uuid,integer)') IS NULL
    OR to_regprocedure('public.admin_revoke_manual_premium(uuid)') IS NULL
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='model_profiles' AND column_name='approval_status')
  THEN RAISE EXCEPTION 'MEMBER_BADGE_PREREQUISITES_MISSING'; END IF;
END $$;

-- NULL preserves historical founding-trial recognition; false explicitly revokes recognition.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS founding_member_override boolean;
COMMENT ON COLUMN public.profiles.founding_member_override IS 'Super Admin-only recognition override; never grants or revokes Premium.';
CREATE OR REPLACE FUNCTION public.guard_founding_member_override()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF (TG_OP='INSERT' AND NEW.founding_member_override IS NOT NULL)
    OR (TG_OP='UPDATE' AND NEW.founding_member_override IS DISTINCT FROM OLD.founding_member_override) THEN
    IF NOT COALESCE(public.is_super_admin_mfa(),false) THEN
      RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_guard_founding_override ON public.profiles;
CREATE TRIGGER profiles_guard_founding_override BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_founding_member_override();
REVOKE ALL ON FUNCTION public.guard_founding_member_override() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.member_has_founding_status(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE((SELECT COALESCE(p.founding_member_override,
    EXISTS (SELECT 1 FROM public.premium_memberships pm WHERE pm.user_id=p.id AND pm.source='founding_trial'))
    FROM public.profiles p WHERE p.id=_user_id AND (
      p.id=(select auth.uid()) OR public.has_admin_permission('manage_members')
      OR EXISTS (SELECT 1 FROM public.model_profiles m WHERE m.id=p.id AND m.is_public AND m.approval_status='approved')
    )),false);
$$;
REVOKE ALL ON FUNCTION public.member_has_founding_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_has_founding_status(uuid) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_set_founding_member(_user_id uuid,_enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior boolean;
BEGIN
  IF NOT COALESCE(public.is_super_admin_mfa(),false) THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE='42501'; END IF;
  IF _enabled IS NULL THEN RAISE EXCEPTION 'INVALID_FOUNDING_STATUS' USING ERRCODE='22023'; END IF;
  SELECT public.member_has_founding_status(p.id) INTO prior FROM public.profiles p WHERE p.id=_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  UPDATE public.profiles SET founding_member_override=_enabled WHERE id=_user_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),CASE WHEN _enabled THEN 'founding_member_granted' ELSE 'founding_member_revoked' END,'profile',_user_id::text,jsonb_build_object('previous',prior,'enabled',_enabled));
END $$;
REVOKE ALL ON FUNCTION public.admin_set_founding_member(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_founding_member(uuid,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_get_member_badges(_user_ids uuid[])
RETURNS TABLE(user_id uuid,is_premium boolean,is_founding_member boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT COALESCE(public.has_admin_permission('manage_members'),false) THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
  IF _user_ids IS NULL OR cardinality(_user_ids)>200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT p.id,public.has_active_premium(p.id),public.member_has_founding_status(p.id)
  FROM public.profiles p WHERE p.id=ANY(_user_ids);
END $$;
REVOKE ALL ON FUNCTION public.admin_get_member_badges(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_get_member_badges(uuid[]) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_list_premium_memberships(_search text DEFAULT NULL,_status text DEFAULT 'all',_limit integer DEFAULT 51,_offset integer DEFAULT 0)
RETURNS TABLE(membership_id uuid,user_id uuid,full_name text,account_type text,status text,source text,starts_at timestamptz,ends_at timestamptz,is_founding_member boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT COALESCE(public.is_super_admin_mfa(),false) THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE='42501'; END IF;
  IF _limit IS NULL OR _limit<1 OR _limit>200 OR _offset IS NULL OR _offset<0 OR _status IS NULL OR _status NOT IN ('all','active','scheduled','expired','cancelled','pending') THEN RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE='22023'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata) VALUES(auth.uid(),'premium_directory_viewed','premium_membership',jsonb_build_object('status',_status,'offset',_offset));
  RETURN QUERY SELECT pm.id,pm.user_id,p.full_name,p.account_type::text,pm.status,pm.source,pm.starts_at,pm.ends_at,public.member_has_founding_status(p.id)
  FROM public.premium_memberships pm JOIN public.profiles p ON p.id=pm.user_id
  WHERE (NULLIF(trim(_search),'') IS NULL OR p.full_name ILIKE '%'||left(trim(_search),100)||'%')
    AND (_status='all' OR _status=CASE WHEN pm.status='active' AND pm.ends_at<=now() THEN 'expired' WHEN pm.status='active' AND pm.starts_at>now() THEN 'scheduled' ELSE pm.status END)
  ORDER BY pm.created_at DESC,pm.id DESC LIMIT _limit OFFSET _offset;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_premium_memberships(text,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_list_premium_memberships(text,text,integer,integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_set_premium_validity(_membership_id uuid,_ends_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pm public.premium_memberships;
BEGIN
  IF NOT COALESCE(public.is_super_admin_mfa(),false) THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE='42501'; END IF;
  SELECT * INTO pm FROM public.premium_memberships WHERE id=_membership_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBERSHIP_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  IF pm.status<>'active' OR _ends_at IS NULL OR NOT isfinite(_ends_at) OR _ends_at<=pm.starts_at OR _ends_at<=now() OR _ends_at>now()+interval '24 months' THEN RAISE EXCEPTION 'INVALID_PREMIUM_VALIDITY' USING ERRCODE='22023'; END IF;
  UPDATE public.premium_memberships SET ends_at=_ends_at WHERE id=_membership_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),'premium_validity_changed','premium_membership',_membership_id::text,jsonb_build_object('user_id',pm.user_id,'old_ends_at',pm.ends_at,'ends_at',_ends_at));
END $$;
REVOKE ALL ON FUNCTION public.admin_set_premium_validity(uuid,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_premium_validity(uuid,timestamptz) TO authenticated,service_role;

-- Separate from the existing manual-only RPC: revoke one selected entitlement of any source.
-- No DELETE and no mutation of profiles/model_profiles/photos or founding recognition.
CREATE OR REPLACE FUNCTION public.admin_revoke_premium_entitlement(_membership_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pm public.premium_memberships;
BEGIN
  IF NOT COALESCE(public.is_super_admin_mfa(),false) THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE='42501'; END IF;
  SELECT * INTO pm FROM public.premium_memberships WHERE id=_membership_id FOR UPDATE;
  IF NOT FOUND OR pm.status<>'active' THEN RAISE EXCEPTION 'ACTIVE_MEMBERSHIP_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  UPDATE public.premium_memberships SET status='cancelled',auto_renew=false WHERE id=_membership_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),'premium_entitlement_revoked','premium_membership',_membership_id::text,jsonb_build_object('user_id',pm.user_id,'source',pm.source));
END $$;
REVOKE ALL ON FUNCTION public.admin_revoke_premium_entitlement(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_premium_entitlement(uuid) TO authenticated,service_role;

-- Preserve every current function's projection, approval/access checks and execute grants.
-- Only replace the legacy founding-trial EXISTS expression, never Premium eligibility.
DO $$
DECLARE fn record; definition text; updated text;
BEGIN
  FOR fn IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('get_public_model_profile','get_public_models','get_homepage_public_models','get_premium_models_with_founder_flag','get_premium_models','get_my_premium_status')
  LOOP
    definition:=pg_get_functiondef(fn.oid);
    updated:=regexp_replace(definition,
      'exists\s*\(\s*select\s+1\s+from\s+public\.premium_memberships\s+(\w+)\s+where\s+\1\.user_id\s*=\s*(m\.id|auth\.uid\(\))\s+and\s+\1\.source\s*=\s*''founding_trial''\s*\)',
      'public.member_has_founding_status(\2)','gi');
    IF updated<>definition THEN EXECUTE updated; END IF;
  END LOOP;
END $$;
COMMIT;

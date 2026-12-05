-- Extend manual Premium activation to approved models and complete Agency / Casting accounts.
-- Premium entitlements are time-limited and remain enforced by has_active_premium()
-- in the chat and portfolio-photo database triggers.

CREATE OR REPLACE FUNCTION public.admin_grant_manual_premium(_user_id uuid, _months integer DEFAULT 1)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $admin_grant_manual_premium$
DECLARE
  v_account_type text;
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF _months < 1 OR _months > 24 THEN
    RAISE EXCEPTION 'INVALID_PREMIUM_DURATION' USING ERRCODE = '22023';
  END IF;

  SELECT p.account_type::text INTO v_account_type
  FROM public.profiles p
  WHERE p.id = _user_id;

  IF v_account_type = 'model' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.model_profiles m
      WHERE m.id = _user_id AND m.approval_status = 'approved'
    ) THEN
      RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRED' USING ERRCODE = '22023';
    END IF;
  ELSIF v_account_type = 'agency' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = _user_id
        AND NULLIF(BTRIM(p.agency_logo_path), '') IS NOT NULL
        AND (
          NULLIF(BTRIM(p.agency_website_url), '') IS NOT NULL
          OR NULLIF(BTRIM(p.agency_instagram_url), '') IS NOT NULL
        )
    ) THEN
      RAISE EXCEPTION 'AGENCY_PROFILE_INCOMPLETE' USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'PREMIUM_ACCOUNT_TYPE_NOT_SUPPORTED' USING ERRCODE = '22023';
  END IF;

  IF public.has_active_premium(_user_id) THEN
    RAISE EXCEPTION 'ACTIVE_PREMIUM_ALREADY_EXISTS' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.premium_memberships(user_id, status, source, starts_at, ends_at, auto_renew, created_by)
  VALUES (_user_id, 'active', 'manual', now(), now() + make_interval(months => _months), false, auth.uid());

  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  VALUES (
    auth.uid(),
    'manual_premium_granted',
    'premium_membership',
    _user_id::text,
    jsonb_build_object('months', _months, 'account_type', v_account_type)
  );
END;
$admin_grant_manual_premium$;

REVOKE ALL ON FUNCTION public.admin_grant_manual_premium(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_grant_manual_premium(uuid, integer) TO authenticated, service_role;

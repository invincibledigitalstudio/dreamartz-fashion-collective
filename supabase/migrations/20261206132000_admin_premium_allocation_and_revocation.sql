-- Admin-controlled Premium allocation with verified-payment references and revocation
-- Payment is verified outside DREAMARTZ; this function records the admin's allocation decision.

ALTER TABLE public.premium_memberships
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS admin_note text;

CREATE OR REPLACE FUNCTION public.admin_allocate_premium(
  _user_id uuid,
  _months integer,
  _source text,
  _payment_reference text DEFAULT NULL,
  _admin_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $admin_allocate_premium$
DECLARE
  v_account_type text;
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF _months IS NULL OR _months < 1 OR _months > 24 THEN
    RAISE EXCEPTION 'INVALID_PREMIUM_DURATION' USING ERRCODE = '22023';
  END IF;

  IF _source IS NULL OR _source NOT IN ('payment', 'manual', 'founding_trial') THEN
    RAISE EXCEPTION 'INVALID_PREMIUM_SOURCE' USING ERRCODE = '22023';
  END IF;

  IF _source = 'payment' AND NULLIF(BTRIM(_payment_reference), '') IS NULL THEN
    RAISE EXCEPTION 'PAYMENT_REFERENCE_REQUIRED' USING ERRCODE = '22023';
  END IF;

  IF char_length(coalesce(_payment_reference, '')) > 120
     OR char_length(coalesce(_admin_note, '')) > 1000 THEN
    RAISE EXCEPTION 'PREMIUM_REFERENCE_OR_NOTE_TOO_LONG' USING ERRCODE = '22023';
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

  INSERT INTO public.premium_memberships(
    user_id, status, source, starts_at, ends_at, auto_renew,
    created_by, payment_reference, admin_note
  )
  VALUES (
    _user_id, 'active', _source, now(),
    now() + make_interval(months => _months), false,
    auth.uid(), NULLIF(BTRIM(_payment_reference), ''),
    NULLIF(BTRIM(_admin_note), '')
  );

  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  VALUES (
    auth.uid(), 'premium_membership_allocated', 'premium_membership', _user_id::text,
    jsonb_build_object(
      'months', _months,
      'account_type', v_account_type,
      'source', _source,
      'payment_reference', NULLIF(BTRIM(_payment_reference), ''),
      'admin_note', NULLIF(BTRIM(_admin_note), '')
    )
  );
END;
$admin_allocate_premium$;

CREATE OR REPLACE FUNCTION public.admin_revoke_premium(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $admin_revoke_premium$
DECLARE
  v_membership_id uuid;
  v_source text;
  v_ends_at timestamptz;
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT pm.id, pm.source, pm.ends_at
  INTO v_membership_id, v_source, v_ends_at
  FROM public.premium_memberships pm
  WHERE pm.user_id = _user_id
    AND pm.status = 'active'
    AND pm.starts_at <= now()
    AND pm.ends_at > now()
  ORDER BY pm.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_membership_id IS NULL THEN
    RAISE EXCEPTION 'ACTIVE_PREMIUM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.premium_memberships
  SET status = 'cancelled'
  WHERE id = v_membership_id;

  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  VALUES (
    auth.uid(), 'premium_membership_revoked', 'premium_membership', _user_id::text,
    jsonb_build_object('membership_id', v_membership_id, 'source', v_source, 'previous_ends_at', v_ends_at)
  );
END;
$admin_revoke_premium$;

REVOKE ALL ON FUNCTION public.admin_allocate_premium(uuid, integer, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_allocate_premium(uuid, integer, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_revoke_premium(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_premium(uuid) TO authenticated, service_role;

-- Restore the Super Admin Premium entitlement directory and its management RPCs.
-- Uses the existing is_super_admin() guard; no membership rows are changed by this migration.

CREATE OR REPLACE FUNCTION public.admin_list_premium_memberships(
  _search text DEFAULT NULL,
  _status text DEFAULT 'all',
  _limit integer DEFAULT 51,
  _offset integer DEFAULT 0
)
RETURNS TABLE(
  membership_id uuid, user_id uuid, full_name text, account_type text,
  status text, source text, starts_at timestamptz, ends_at timestamptz,
  is_founding_member boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT COALESCE(public.is_super_admin(), false) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit IS NULL OR _limit < 1 OR _limit > 200
     OR _offset IS NULL OR _offset < 0
     OR _status IS NULL
     OR _status NOT IN ('all','active','scheduled','expired','cancelled','pending') THEN
    RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, metadata)
  VALUES (auth.uid(), 'premium_directory_viewed', 'premium_membership',
          jsonb_build_object('status', _status, 'offset', _offset));

  RETURN QUERY
  SELECT pm.id, pm.user_id, p.full_name, p.account_type::text,
         CASE
           WHEN pm.status = 'active' AND pm.starts_at > now() THEN 'scheduled'
           WHEN pm.status = 'active' AND pm.ends_at <= now() THEN 'expired'
           ELSE pm.status
         END,
         pm.source, pm.starts_at, pm.ends_at,
         EXISTS (
           SELECT 1 FROM public.premium_memberships founding
           WHERE founding.user_id = pm.user_id AND founding.source = 'founding_trial'
         )
  FROM public.premium_memberships pm
  JOIN public.profiles p ON p.id = pm.user_id
  WHERE (NULLIF(trim(_search), '') IS NULL
         OR p.full_name ILIKE '%' || left(trim(_search), 100) || '%')
    AND (_status = 'all' OR _status = CASE
      WHEN pm.status = 'active' AND pm.starts_at > now() THEN 'scheduled'
      WHEN pm.status = 'active' AND pm.ends_at <= now() THEN 'expired'
      ELSE pm.status END)
  ORDER BY pm.created_at DESC, pm.id DESC
  LIMIT _limit OFFSET _offset;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_premium_memberships(text,text,integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_premium_memberships(text,text,integer,integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_premium_validity(
  _membership_id uuid, _ends_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE pm public.premium_memberships;
BEGIN
  IF NOT COALESCE(public.is_super_admin(), false) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO pm FROM public.premium_memberships WHERE id = _membership_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MEMBERSHIP_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  IF pm.status <> 'active' OR _ends_at IS NULL OR NOT isfinite(_ends_at)
     OR _ends_at <= pm.starts_at OR _ends_at <= now()
     OR _ends_at > now() + interval '24 months' THEN
    RAISE EXCEPTION 'INVALID_PREMIUM_VALIDITY' USING ERRCODE = '22023';
  END IF;
  UPDATE public.premium_memberships SET ends_at = _ends_at WHERE id = _membership_id;
  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  VALUES (auth.uid(), 'premium_validity_changed', 'premium_membership', _membership_id::text,
          jsonb_build_object('user_id', pm.user_id, 'old_ends_at', pm.ends_at, 'ends_at', _ends_at));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_premium_validity(uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_premium_validity(uuid,timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_revoke_premium_entitlement(_membership_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE pm public.premium_memberships;
BEGIN
  IF NOT COALESCE(public.is_super_admin(), false) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO pm FROM public.premium_memberships WHERE id = _membership_id FOR UPDATE;
  IF NOT FOUND OR pm.status <> 'active' THEN
    RAISE EXCEPTION 'ACTIVE_MEMBERSHIP_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.premium_memberships SET status = 'cancelled', auto_renew = false
  WHERE id = _membership_id;
  INSERT INTO public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  VALUES (auth.uid(), 'premium_entitlement_revoked', 'premium_membership', _membership_id::text,
          jsonb_build_object('user_id', pm.user_id, 'source', pm.source));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_revoke_premium_entitlement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_premium_entitlement(uuid) TO authenticated, service_role;

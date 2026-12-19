-- The directory writes an audit row, so its PL/pgSQL function must be VOLATILE.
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
VOLATILE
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
         EXISTS (SELECT 1 FROM public.premium_memberships founding
                 WHERE founding.user_id = pm.user_id AND founding.source = 'founding_trial')
  FROM public.premium_memberships pm
  JOIN public.profiles p ON p.id = pm.user_id
  WHERE (NULLIF(trim(_search), '') IS NULL OR p.full_name ILIKE '%' || left(trim(_search), 100) || '%')
    AND (_status = 'all' OR _status = CASE
      WHEN pm.status = 'active' AND pm.starts_at > now() THEN 'scheduled'
      WHEN pm.status = 'active' AND pm.ends_at <= now() THEN 'expired'
      ELSE pm.status END)
  ORDER BY pm.created_at DESC, pm.id DESC
  LIMIT _limit OFFSET _offset;
END;
$$;

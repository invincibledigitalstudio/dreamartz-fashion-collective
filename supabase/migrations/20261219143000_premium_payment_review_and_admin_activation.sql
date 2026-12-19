CREATE TABLE IF NOT EXISTS public.premium_payment_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 account_type text NOT NULL CHECK (account_type IN ('model','agency')),
 plan_code text NOT NULL CHECK (plan_code IN ('model_monthly','model_quarterly','agency_monthly','agency_quarterly')),
 amount_inr integer NOT NULL CHECK (amount_inr IN (199,499,1299)),
 payment_reference text NOT NULL CHECK (char_length(trim(payment_reference)) BETWEEN 6 AND 120),
 paid_on date NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
 submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 admin_note text, membership_id uuid REFERENCES public.premium_memberships(id) ON DELETE SET NULL,
 CONSTRAINT premium_payment_plan_amount CHECK (
 (plan_code='model_monthly' AND account_type='model' AND amount_inr=199) OR
 (plan_code='model_quarterly' AND account_type='model' AND amount_inr=499) OR
 (plan_code='agency_monthly' AND account_type='agency' AND amount_inr=499) OR
 (plan_code='agency_quarterly' AND account_type='agency' AND amount_inr=1299))
);
CREATE INDEX IF NOT EXISTS premium_payment_requests_status_submitted_idx ON public.premium_payment_requests(status,submitted_at DESC);
CREATE INDEX IF NOT EXISTS premium_payment_requests_user_idx ON public.premium_payment_requests(user_id,submitted_at DESC);
ALTER TABLE public.premium_payment_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.premium_payment_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.premium_payment_requests TO authenticated;
DROP POLICY IF EXISTS "Members view own Premium payment requests" ON public.premium_payment_requests;
CREATE POLICY "Members view own Premium payment requests" ON public.premium_payment_requests FOR SELECT TO authenticated USING (user_id=(select auth.uid()));

CREATE OR REPLACE FUNCTION public.submit_premium_payment_request(_plan_code text,_payment_reference text,_paid_on date) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v_type text; v_amount integer; v_id uuid;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE='42501'; END IF;
 SELECT p.account_type::text INTO v_type FROM public.profiles p WHERE p.id=v_user;
 IF v_type NOT IN ('model','agency') THEN RAISE EXCEPTION 'PREMIUM_ACCOUNT_TYPE_REQUIRED' USING ERRCODE='22023'; END IF;
 IF _payment_reference IS NULL OR char_length(trim(_payment_reference)) NOT BETWEEN 6 AND 120 THEN RAISE EXCEPTION 'INVALID_PAYMENT_REFERENCE' USING ERRCODE='22023'; END IF;
 IF _paid_on IS NULL OR _paid_on>current_date OR _paid_on<current_date-90 THEN RAISE EXCEPTION 'INVALID_PAYMENT_DATE' USING ERRCODE='22023'; END IF;
 v_amount:=CASE _plan_code WHEN 'model_monthly' THEN 199 WHEN 'model_quarterly' THEN 499 WHEN 'agency_monthly' THEN 499 WHEN 'agency_quarterly' THEN 1299 ELSE NULL END;
 IF v_amount IS NULL OR (_plan_code LIKE 'model_%' AND v_type<>'model') OR (_plan_code LIKE 'agency_%' AND v_type<>'agency') THEN RAISE EXCEPTION 'INVALID_PREMIUM_PLAN' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.premium_payment_requests r WHERE r.user_id=v_user AND r.status='pending') THEN RAISE EXCEPTION 'PENDING_PAYMENT_REQUEST_EXISTS' USING ERRCODE='22023'; END IF;
 INSERT INTO public.premium_payment_requests(user_id,account_type,plan_code,amount_inr,payment_reference,paid_on) VALUES(v_user,v_type,_plan_code,v_amount,trim(_payment_reference),_paid_on) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_list_premium_payment_requests(_status text DEFAULT 'pending',_search text DEFAULT NULL)
RETURNS TABLE(id uuid,user_id uuid,email text,full_name text,account_type text,plan_code text,amount_inr integer,payment_reference text,paid_on date,status text,submitted_at timestamptz,admin_note text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_admin_permission('manage_members') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _status NOT IN ('pending','verified','rejected','all') THEN RAISE EXCEPTION 'INVALID_PAYMENT_STATUS' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT r.id,r.user_id,u.email,p.full_name,r.account_type,r.plan_code,r.amount_inr,r.payment_reference,r.paid_on,r.status,r.submitted_at,r.admin_note
 FROM public.premium_payment_requests r JOIN auth.users u ON u.id=r.user_id JOIN public.profiles p ON p.id=r.user_id
 WHERE (_status='all' OR r.status=_status) AND (NULLIF(trim(_search),'') IS NULL OR p.full_name ILIKE '%'||left(trim(_search),100)||'%' OR u.email ILIKE '%'||left(trim(_search),100)||'%')
 ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.submitted_at DESC LIMIT 250;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_review_premium_payment_request(_request_id uuid,_decision text,_admin_note text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.premium_payment_requests%ROWTYPE; v_months integer; v_membership uuid;
BEGIN
 IF NOT public.has_admin_permission('manage_members') THEN RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 IF _decision NOT IN ('verified','rejected') THEN RAISE EXCEPTION 'INVALID_PAYMENT_DECISION' USING ERRCODE='22023'; END IF;
 SELECT * INTO r FROM public.premium_payment_requests WHERE id=_request_id FOR UPDATE;
 IF r.id IS NULL THEN RAISE EXCEPTION 'PAYMENT_REQUEST_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 IF r.status<>'pending' THEN RAISE EXCEPTION 'PAYMENT_REQUEST_ALREADY_REVIEWED' USING ERRCODE='22023'; END IF;
 IF _decision='verified' THEN
  IF r.account_type='model' AND NOT EXISTS(SELECT 1 FROM public.model_profiles m WHERE m.id=r.user_id AND m.approval_status='approved') THEN RAISE EXCEPTION 'MODEL_ACCOUNT_NOT_APPROVED' USING ERRCODE='22023'; END IF;
  IF r.account_type='agency' AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=r.user_id AND p.account_type='agency' AND p.agency_logo_path IS NOT NULL AND (p.agency_website_url IS NOT NULL OR p.agency_instagram_url IS NOT NULL)) THEN RAISE EXCEPTION 'AGENCY_PROFILE_INCOMPLETE' USING ERRCODE='22023'; END IF;
  IF public.has_active_premium(r.user_id) THEN RAISE EXCEPTION 'ACTIVE_PREMIUM_ALREADY_EXISTS' USING ERRCODE='22023'; END IF;
  v_months:=CASE WHEN r.plan_code LIKE '%quarterly' THEN 3 ELSE 1 END;
  INSERT INTO public.premium_memberships(user_id,status,source,starts_at,ends_at,auto_renew,created_by) VALUES(r.user_id,'active','payment',now(),now()+make_interval(months=>v_months),false,auth.uid()) RETURNING id INTO v_membership;
 END IF;
 UPDATE public.premium_payment_requests SET status=_decision,reviewed_at=now(),reviewed_by=auth.uid(),admin_note=NULLIF(left(trim(COALESCE(_admin_note,'')),1000),''),membership_id=v_membership WHERE id=_request_id;
 INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata) VALUES(auth.uid(),CASE WHEN _decision='verified' THEN 'premium_payment_verified' ELSE 'premium_payment_rejected' END,'premium_payment_request',_request_id::text,jsonb_build_object('user_id',r.user_id,'plan_code',r.plan_code,'amount_inr',r.amount_inr,'membership_id',v_membership));
 RETURN v_membership;
END; $$;
REVOKE ALL ON FUNCTION public.submit_premium_payment_request(text,text,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_list_premium_payment_requests(text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_review_premium_payment_request(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_premium_payment_request(text,text,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_premium_payment_requests(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_premium_payment_request(uuid,text,text) TO authenticated;
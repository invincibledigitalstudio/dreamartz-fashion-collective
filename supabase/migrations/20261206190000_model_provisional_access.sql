-- Server-enforced 24-hour provisional service access for verified adult Model accounts.
-- The clock uses auth.users.created_at, which clients cannot reset through profile edits.
-- Child Artist profiles and guardian accounts are not granted this provisional Model access.

CREATE OR REPLACE FUNCTION public.can_use_model_services()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    JOIN public.model_profiles m ON m.id = p.id
    WHERE u.id = v_user_id
      AND p.account_type = 'model'
      AND (
        m.approval_status = 'approved'
        OR (
          m.approval_status IN ('pending', 'changes_requested')
          AND u.email_confirmed_at IS NOT NULL
          AND u.created_at > now() - interval '24 hours'
          AND EXISTS (
            SELECT 1
            FROM public.model_private_contacts c
            WHERE c.model_id = u.id
              AND c.birth_date IS NOT NULL
              AND c.birth_date <= (current_date - interval '18 years')::date
          )
        )
      )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.can_use_model_services() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_use_model_services() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_send_platform_messages()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND (
        p.account_type <> 'model'
        OR public.can_use_model_services()
      )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.can_send_platform_messages() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_send_platform_messages() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_member_access()
RETURNS TABLE (
  account_type text,
  approval_status text,
  provisional_access boolean,
  provisional_expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $function$
  SELECT
    p.account_type::text,
    COALESCE(m.approval_status, 'not_applicable'),
    CASE
      WHEN p.account_type = 'model' AND m.approval_status <> 'approved'
      THEN public.can_use_model_services()
      ELSE false
    END,
    CASE
      WHEN p.account_type = 'model'
      THEN u.created_at + interval '24 hours'
      ELSE NULL
    END
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  LEFT JOIN public.model_profiles m ON m.id = p.id
  WHERE u.id = auth.uid();
$function$;

REVOKE ALL ON FUNCTION public.get_my_member_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_member_access() TO authenticated, service_role;

-- Preserve the existing recipient check and daily message-limit trigger.
DROP POLICY IF EXISTS "Members send messages as themselves" ON public.messages;
CREATE POLICY "Members send messages as themselves"
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = sender_id
  AND recipient_id <> auth.uid()
  AND public.is_registered_member(recipient_id)
  AND public.can_send_platform_messages()
);

-- Only approved Models or verified adult Models within their first 24 hours
-- can submit applications. The helper also excludes rejected and child accounts.
DROP POLICY IF EXISTS "Models apply to published casting calls" ON public.casting_applications;
CREATE POLICY "Models apply to published casting calls"
ON public.casting_applications
FOR INSERT
TO authenticated
WITH CHECK (
  applicant_id = auth.uid()
  AND public.is_model_account(auth.uid())
  AND public.can_use_model_services()
  AND status = 'submitted'
  AND EXISTS (
    SELECT 1
    FROM public.casting_calls c
    WHERE c.id = casting_applications.casting_id
      AND c.status = 'published'
      AND c.application_deadline >= CURRENT_DATE
  )
);

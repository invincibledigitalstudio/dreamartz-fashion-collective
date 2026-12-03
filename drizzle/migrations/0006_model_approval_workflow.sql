-- 0006: Administrator-controlled model approval
-- Existing public profiles remain public and are treated as already approved.
-- New model profiles remain private until an authorised administrator approves them.

ALTER TABLE public.model_profiles
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_note text;

ALTER TABLE public.model_profiles
  ADD CONSTRAINT model_profiles_approval_status_check
  CHECK (approval_status IN ('pending', 'approved', 'rejected', 'changes_requested'));

UPDATE public.model_profiles
SET approval_status = 'approved',
    reviewed_at = COALESCE(reviewed_at, updated_at, created_at)
WHERE is_public = true
  AND approval_status = 'pending';

-- Permission check is isolated from the admin_users table, which remains
-- inaccessible to ordinary authenticated clients.
CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_users a
      WHERE a.user_id = auth.uid()
        AND _permission = ANY(a.permissions)
    );
$$;

REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated, service_role;

-- Models may edit their portfolio, but they cannot approve or publish themselves.
CREATE OR REPLACE FUNCTION public.guard_model_approval_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- A model cannot self-approve during the initial INSERT either.
  IF TG_OP = 'INSERT' THEN
    IF NOT public.has_admin_permission('approve_models') THEN
      NEW.is_public := false;
      NEW.approval_status := 'pending';
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
      NEW.review_note := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF (
    OLD.is_public IS DISTINCT FROM NEW.is_public
    OR OLD.approval_status IS DISTINCT FROM NEW.approval_status
    OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at
    OR OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by
    OR OLD.review_note IS DISTINCT FROM NEW.review_note
  ) AND NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRES_ADMIN'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS model_profiles_guard_approval ON public.model_profiles;
CREATE TRIGGER model_profiles_guard_approval
BEFORE INSERT OR UPDATE ON public.model_profiles
FOR EACH ROW
EXECUTE FUNCTION public.guard_model_approval_fields();

-- Public discovery and signed media access must require explicit admin approval.
CREATE OR REPLACE FUNCTION public.is_public_model(_model_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.model_profiles m
    JOIN public.profiles p ON p.id = m.id
    WHERE m.id::text = _model_id
      AND m.is_public = true
      AND m.approval_status = 'approved'
      AND p.account_type = 'model'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_public_model_profile(_model_id uuid)
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  gender text, age_years integer, height_cm integer,
  categories text[], skills text[], experience_years integer,
  avatar_path text, instagram_url text, website_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, p.full_name, p.city, p.country, m.bio,
    CASE WHEN m.show_gender THEN m.gender END,
    CASE WHEN m.show_age AND m.birth_date IS NOT NULL THEN date_part('year', age(m.birth_date))::integer END,
    CASE WHEN m.show_height THEN m.height_cm END,
    m.categories, m.skills, m.experience_years, m.avatar_path, m.instagram_url, m.website_url
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE m.id = _model_id
    AND m.is_public = true
    AND m.approval_status = 'approved'
    AND p.account_type = 'model';
$$;

REVOKE ALL ON FUNCTION public.is_public_model(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_model_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_model(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon, authenticated, service_role;

-- Admin-only queue. No private phone or WhatsApp data is returned here.
CREATE OR REPLACE FUNCTION public.get_model_approval_queue()
RETURNS TABLE (
  model_id uuid,
  full_name text,
  city text,
  state text,
  country text,
  bio text,
  categories text[],
  skills text[],
  avatar_path text,
  approval_status text,
  submitted_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT m.id, p.full_name, p.city, p.state, p.country, m.bio,
         m.categories, m.skills, m.avatar_path, m.approval_status, m.created_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  WHERE m.approval_status IN ('pending', 'changes_requested', 'rejected')
  ORDER BY m.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_model_profile(
  _model_id uuid,
  _decision text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF _decision NOT IN ('approved', 'rejected', 'changes_requested') THEN
    RAISE EXCEPTION 'INVALID_REVIEW_DECISION' USING ERRCODE = '22023';
  END IF;

  IF _note IS NOT NULL AND char_length(_note) > 1000 THEN
    RAISE EXCEPTION 'REVIEW_NOTE_TOO_LONG' USING ERRCODE = '22023';
  END IF;

  UPDATE public.model_profiles
  SET approval_status = _decision,
      is_public = (_decision = 'approved'),
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      review_note = NULLIF(trim(_note), '')
  WHERE id = _model_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MODEL_PROFILE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.get_model_approval_queue() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_model_profile(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_model_approval_queue() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.review_model_profile(uuid, text, text) TO authenticated, service_role;

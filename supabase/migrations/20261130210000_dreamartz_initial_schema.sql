-- DREAMARTZ initial external-Supabase schema.
-- This is a fresh-project bootstrap migration. Apply only to the verified empty
-- external Supabase project; do not run against a database containing app tables.
-- Admin identities are provisioned separately through supabase/manual.

DO $$
BEGIN
  CREATE TYPE public.account_type AS ENUM ('model','brand','agency','photographer','makeup_artist','stylist');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  account_type public.account_type,
  city text,
  state text,
  country text NOT NULL DEFAULT 'India',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_full_name_length CHECK (char_length(full_name) <= 120),
  CONSTRAINT profiles_city_length CHECK (city IS NULL OR char_length(city) <= 80),
  CONSTRAINT profiles_state_length CHECK (state IS NULL OR char_length(state) <= 80),
  CONSTRAINT profiles_country_length CHECK (char_length(country) <= 80)
);

CREATE TABLE public.model_profiles (
  id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 2000),
  gender text CHECK (gender IS NULL OR gender IN ('female','male','non_binary','other')),
  birth_date date,
  show_age boolean NOT NULL DEFAULT false,
  show_gender boolean NOT NULL DEFAULT true,
  height_cm integer CHECK (height_cm IS NULL OR height_cm BETWEEN 100 AND 230),
  show_height boolean NOT NULL DEFAULT true,
  categories text[] NOT NULL DEFAULT '{}',
  skills text[] NOT NULL DEFAULT '{}',
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years BETWEEN 0 AND 80),
  avatar_path text,
  avatar_thumb_path text,
  instagram_url text CHECK (instagram_url IS NULL OR (char_length(instagram_url) <= 300 AND instagram_url ~* '^https?://')),
  website_url text CHECK (website_url IS NULL OR (char_length(website_url) <= 300 AND website_url ~* '^https?://')),
  is_public boolean NOT NULL DEFAULT false,
  approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending','approved','rejected','changes_requested')),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT model_profiles_tag_limits CHECK (cardinality(categories) <= 12 AND cardinality(skills) <= 20),
  CONSTRAINT model_profiles_avatar_owner_folder CHECK (avatar_path IS NULL OR split_part(avatar_path,'/',1) = id::text),
  CONSTRAINT model_profiles_avatar_thumb_owner_folder CHECK (avatar_thumb_path IS NULL OR split_part(avatar_thumb_path,'/',1) = id::text)
);

CREATE TABLE public.model_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.model_profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  thumb_path text,
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 200),
  sort_order integer NOT NULL DEFAULT 0,
  width integer CHECK (width IS NULL OR width BETWEEN 1 AND 10000),
  height integer CHECK (height IS NULL OR height BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT model_photos_owner_folder CHECK (split_part(storage_path,'/',1) = model_id::text),
  CONSTRAINT model_photos_thumb_owner_folder CHECK (thumb_path IS NULL OR (split_part(thumb_path,'/',1) = model_id::text AND thumb_path <> storage_path))
);
CREATE INDEX model_photos_model_idx ON public.model_photos(model_id,sort_order);
CREATE INDEX model_profiles_approval_idx ON public.model_profiles(approval_status,created_at);

CREATE TABLE public.registration_tokens (
  token_id uuid PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL,
  account_type public.account_type NOT NULL,
  city text,
  state text,
  country text NOT NULL DEFAULT 'India',
  contact_phone text,
  whatsapp_number text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registration_email_length CHECK (char_length(email) BETWEEN 3 AND 255),
  CONSTRAINT registration_name_length CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT registration_city_length CHECK (city IS NULL OR char_length(city) <= 80),
  CONSTRAINT registration_state_length CHECK (state IS NULL OR char_length(state) <= 80),
  CONSTRAINT registration_country_length CHECK (char_length(country) BETWEEN 2 AND 80),
  CONSTRAINT registration_private_contacts_required CHECK (
    account_type NOT IN ('model','agency') OR (contact_phone IS NOT NULL AND whatsapp_number IS NOT NULL)
  ),
  CONSTRAINT registration_phone_format CHECK (
    contact_phone IS NULL OR contact_phone ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'
  ),
  CONSTRAINT registration_whatsapp_format CHECK (
    whatsapp_number IS NULL OR whatsapp_number ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'
  )
);

-- Private phone and WhatsApp details for model and agency accounts; never public.
CREATE TABLE public.model_private_contacts (
  model_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_phone text NOT NULL,
  whatsapp_number text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT model_contact_phone_format CHECK (contact_phone ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$'),
  CONSTRAINT model_whatsapp_number_format CHECK (whatsapp_number ~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}$')
);

CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  is_super_admin boolean NOT NULL DEFAULT false,
  permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_users_single_super_admin_idx ON public.admin_users(is_super_admin) WHERE is_super_admin = true;

CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_logs_created_at_idx ON public.admin_audit_logs(created_at DESC);

CREATE TABLE public.premium_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','cancelled','pending')),
  source text NOT NULL CHECK (source IN ('founding_trial','manual','payment')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  auto_renew boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT premium_membership_dates CHECK (ends_at > starts_at)
);
CREATE INDEX premium_memberships_user_period_idx ON public.premium_memberships(user_id,starts_at,ends_at);
CREATE UNIQUE INDEX premium_memberships_one_founding_trial_idx
  ON public.premium_memberships(user_id) WHERE source = 'founding_trial';

-- Message participant IDs intentionally have no auth.users foreign keys:
-- chat history must survive account deletion for authorised administrator review.
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  sender_name_snapshot text NOT NULL DEFAULT '',
  recipient_name_snapshot text NOT NULL DEFAULT '',
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CONSTRAINT messages_no_self_send CHECK (sender_id <> recipient_id)
);
CREATE INDEX messages_sender_created_idx ON public.messages(sender_id,created_at DESC);
CREATE INDEX messages_conversation_created_idx ON public.messages(sender_id,recipient_id,created_at DESC);
CREATE INDEX messages_recipient_created_idx ON public.messages(recipient_id,created_at DESC);

CREATE TABLE public.account_deletion_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name_snapshot text,
  account_type_snapshot text,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX account_deletion_records_deleted_at_idx ON public.account_deletion_records(deleted_at DESC);

-- Private media bucket. Public portfolio access is issued as short-lived signed URLs
-- only after the model has been approved and has made the profile public.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('model-photos','model-photos',false,10485760,ARRAY['image/webp','image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_private_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.premium_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_records ENABLE ROW LEVEL SECURITY;

GRANT SELECT,UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.model_profiles TO authenticated;
GRANT ALL ON public.model_profiles TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.model_photos TO authenticated;
GRANT SELECT ON public.model_photos TO anon;
GRANT ALL ON public.model_photos TO service_role;
GRANT ALL ON public.registration_tokens TO service_role;
GRANT ALL ON public.model_private_contacts TO service_role;
GRANT ALL ON public.admin_users TO service_role;
GRANT ALL ON public.admin_audit_logs TO service_role;
GRANT ALL ON public.account_deletion_records TO service_role;
GRANT SELECT ON public.premium_memberships TO authenticated;
GRANT ALL ON public.premium_memberships TO service_role;
GRANT SELECT,INSERT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;

CREATE POLICY "Members can view their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Members can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Members view their own premium membership" ON public.premium_memberships
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE OR REPLACE FUNCTION public.is_registered_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id);
$$;

CREATE POLICY "Participants view their messages" ON public.messages
  FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
CREATE POLICY "Members send messages as themselves" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND recipient_id <> auth.uid()
    AND public.is_registered_member(recipient_id)
  );

REVOKE ALL ON public.registration_tokens FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.model_private_contacts FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.admin_users FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.admin_audit_logs FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.account_deletion_records FROM PUBLIC,anon,authenticated;
REVOKE INSERT ON public.profiles FROM PUBLIC,anon,authenticated;
REVOKE UPDATE,DELETE ON public.messages FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE OR REPLACE FUNCTION public.is_model_account(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND account_type = 'model');
$$;

CREATE OR REPLACE FUNCTION public.has_active_premium(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.premium_memberships pm
    WHERE pm.user_id = _user_id AND pm.status = 'active'
      AND pm.starts_at <= now() AND pm.ends_at > now()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(auth.jwt() ->> 'aal','aal1') = 'aal2'
    AND EXISTS (
      SELECT 1 FROM public.admin_users a
      WHERE a.user_id = auth.uid()
        AND (a.is_super_admin OR _permission = ANY(a.permissions))
    );
$$;

CREATE OR REPLACE FUNCTION public.is_public_model(_model_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.model_profiles m
    JOIN public.profiles p ON p.id = m.id
    WHERE m.id::text = _model_id AND m.is_public = true
      AND m.approval_status = 'approved' AND p.account_type = 'model'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_public_model_profile(_model_id uuid)
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  gender text, age_years integer, height_cm integer, categories text[],
  skills text[], experience_years integer, avatar_path text,
  instagram_url text, website_url text, is_premium boolean, is_founding_member boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id,p.full_name,p.city,p.country,m.bio,
    CASE WHEN m.show_gender THEN m.gender END,
    CASE WHEN m.show_age AND m.birth_date IS NOT NULL THEN date_part('year',age(m.birth_date))::integer END,
    CASE WHEN m.show_height THEN m.height_cm END,
    m.categories,m.skills,m.experience_years,m.avatar_path,m.instagram_url,m.website_url,
    public.has_active_premium(m.id),
    EXISTS (SELECT 1 FROM public.premium_memberships pm WHERE pm.user_id=m.id AND pm.source='founding_trial')
  FROM public.model_profiles m JOIN public.profiles p ON p.id = m.id
  WHERE m.id = _model_id AND m.is_public = true
    AND m.approval_status = 'approved' AND p.account_type = 'model';
$$;

CREATE OR REPLACE FUNCTION public.get_premium_models()
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  categories text[], skills text[], avatar_path text, avatar_thumb_path text,
  instagram_url text, website_url text, premium_ends_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $premium_models$
  SELECT m.id,p.full_name,p.city,p.country,m.bio,m.categories,m.skills,m.avatar_path,m.avatar_thumb_path,
    m.instagram_url,m.website_url,active_membership.ends_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id = m.id
  JOIN LATERAL (
    SELECT pm.ends_at
    FROM public.premium_memberships pm
    WHERE pm.user_id = m.id AND pm.status = 'active'
      AND pm.starts_at <= now() AND pm.ends_at > now()
    ORDER BY pm.ends_at DESC
    LIMIT 1
  ) active_membership ON true
  WHERE p.account_type = 'model' AND m.is_public = true
    AND m.approval_status = 'approved'
  ORDER BY m.created_at DESC;
$premium_models$;

CREATE OR REPLACE FUNCTION public.get_public_models()
RETURNS TABLE (
  id uuid, full_name text, city text, country text, bio text,
  categories text[], skills text[], avatar_path text, avatar_thumb_path text,
  instagram_url text, website_url text, is_premium boolean, is_founding_member boolean, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $public_models$
  SELECT m.id,p.full_name,p.city,p.country,m.bio,m.categories,m.skills,
    m.avatar_path,m.avatar_thumb_path,m.instagram_url,m.website_url,
    public.has_active_premium(m.id),
    EXISTS (SELECT 1 FROM public.premium_memberships pm WHERE pm.user_id=m.id AND pm.source='founding_trial'),
    m.created_at
  FROM public.model_profiles m
  JOIN public.profiles p ON p.id=m.id
  WHERE p.account_type='model' AND m.is_public=true
    AND m.approval_status='approved'
  ORDER BY m.created_at DESC
  LIMIT 24;
$public_models$;

CREATE OR REPLACE FUNCTION public.get_chat_partner(_member_id uuid)
RETURNS TABLE(id uuid, full_name text, account_type text, city text, country text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $chat_partner$
BEGIN
  IF auth.uid() IS NULL OR _member_id IS NULL OR _member_id = auth.uid() THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _member_id) THEN
    RETURN;
  END IF;
  IF NOT public.is_public_model(_member_id::text) AND NOT EXISTS (
    SELECT 1 FROM public.messages m
    WHERE (m.sender_id = auth.uid() AND m.recipient_id = _member_id)
       OR (m.sender_id = _member_id AND m.recipient_id = auth.uid())
  ) THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT p.id,p.full_name,p.account_type::text,p.city,p.country
    FROM public.profiles p WHERE p.id = _member_id;
END;
$chat_partner$;

CREATE POLICY "Models view own profile" ON public.model_profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Models create own profile" ON public.model_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id AND public.is_model_account(auth.uid()));
CREATE POLICY "Models update own profile" ON public.model_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Models delete own profile" ON public.model_profiles
  FOR DELETE TO authenticated USING (auth.uid() = id);

CREATE POLICY "Approved public model photos are viewable" ON public.model_photos
  FOR SELECT TO anon,authenticated
  USING (auth.uid() = model_id OR public.is_public_model(model_id::text));
CREATE POLICY "Models add own photos" ON public.model_photos
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = model_id);
CREATE POLICY "Models edit own photos" ON public.model_photos
  FOR UPDATE TO authenticated USING (auth.uid() = model_id) WITH CHECK (auth.uid() = model_id);
CREATE POLICY "Models delete own photos" ON public.model_photos
  FOR DELETE TO authenticated USING (auth.uid() = model_id);

CREATE OR REPLACE FUNCTION public.prevent_account_type_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.admin_users a
    WHERE a.user_id = NEW.id AND a.is_super_admin
  ) AND OLD.account_type IS DISTINCT FROM NEW.account_type THEN
    RAISE EXCEPTION 'SUPER_ADMIN_ACCOUNT_TYPE_IMMUTABLE' USING ERRCODE = '42501';
  END IF;
  IF OLD.account_type IS NOT NULL AND OLD.account_type IS DISTINCT FROM NEW.account_type THEN
    RAISE EXCEPTION 'ACCOUNT_TYPE_IMMUTABLE' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_profile_registration()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- The explicitly provisioned Super Administrator has a private platform
  -- profile but is not a public member account category.
  IF NEW.account_type IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.admin_users a
    WHERE a.user_id = NEW.id AND a.is_super_admin
  ) THEN
    RAISE EXCEPTION 'ACCOUNT_CATEGORY_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.full_name IS NULL OR char_length(trim(NEW.full_name)) < 2 THEN
    RAISE EXCEPTION 'INVALID_FULL_NAME' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public,auth AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data,'{}'::jsonb);
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider','');
  supplied_token uuid;
  registration public.registration_tokens%ROWTYPE;
BEGIN
  IF provider = 'google' AND NULLIF(meta->>'registration_token','') IS NULL THEN RETURN NEW; END IF;
  IF NULLIF(meta->>'registration_token','') IS NULL THEN
    RAISE EXCEPTION 'SECURE_REGISTRATION_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  BEGIN
    supplied_token := (meta->>'registration_token')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_TOKEN' USING ERRCODE = 'P0001';
  END;
  SELECT * INTO registration FROM public.registration_tokens
  WHERE token_id = supplied_token AND lower(email) = lower(NEW.email) AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.profiles(id,full_name,account_type,city,state,country)
  VALUES(NEW.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country);

  IF registration.account_type IN ('model','agency') THEN
    INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number)
    VALUES(NEW.id,registration.contact_phone,registration.whatsapp_number);
  END IF;
  DELETE FROM public.registration_tokens WHERE token_id = supplied_token;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_model_approval_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT public.has_admin_permission('approve_models') THEN
      NEW.is_public := false; NEW.approval_status := 'pending';
      NEW.reviewed_at := NULL; NEW.reviewed_by := NULL; NEW.review_note := NULL;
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
    RAISE EXCEPTION 'MODEL_APPROVAL_REQUIRES_ADMIN' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_portfolio_photo_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_limit integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('model_photos:' || NEW.model_id::text,0));
  v_limit := CASE WHEN public.has_active_premium(NEW.model_id) THEN 20 ELSE 7 END;
  IF (SELECT count(*) FROM public.model_photos WHERE model_id = NEW.model_id AND id <> NEW.id) >= v_limit THEN
    RAISE EXCEPTION 'PORTFOLIO_LIMIT_REACHED' USING ERRCODE = 'P0001',
      HINT = format('Your portfolio limit is %s photos.',v_limit);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_model_photo_files()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public,storage AS $$
BEGIN
  IF TG_OP = 'INSERT' AND (NEW.thumb_path IS NULL OR NEW.width IS NULL OR NEW.height IS NULL) THEN
    RAISE EXCEPTION 'PHOTO_NOT_OPTIMISED' USING ERRCODE = 'P0001';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.storage_path IS DISTINCT FROM OLD.storage_path) AND NOT EXISTS (
    SELECT 1 FROM storage.objects o WHERE o.bucket_id='model-photos' AND o.name=NEW.storage_path
      AND o.metadata->>'mimetype' IN ('image/webp','image/jpeg')
      AND COALESCE((o.metadata->>'size')::bigint,0) BETWEEN 1 AND 10485760
  ) THEN RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001'; END IF;
  IF NEW.thumb_path IS NOT NULL AND (TG_OP='INSERT' OR NEW.thumb_path IS DISTINCT FROM OLD.thumb_path) AND NOT EXISTS (
    SELECT 1 FROM storage.objects o WHERE o.bucket_id='model-photos' AND o.name=NEW.thumb_path
      AND o.metadata->>'mimetype' IN ('image/webp','image/jpeg')
      AND COALESCE((o.metadata->>'size')::bigint,0) BETWEEN 1 AND 1572864
  ) THEN RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_model_avatar_files()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public,storage AS $$
BEGIN
  IF NEW.avatar_path IS NULL THEN NEW.avatar_thumb_path := NULL; RETURN NEW; END IF;
  IF TG_OP='INSERT' OR NEW.avatar_path IS DISTINCT FROM OLD.avatar_path OR NEW.avatar_thumb_path IS DISTINCT FROM OLD.avatar_thumb_path THEN
    IF NEW.avatar_thumb_path IS NULL OR NEW.avatar_thumb_path = NEW.avatar_path THEN
      RAISE EXCEPTION 'PHOTO_NOT_OPTIMISED' USING ERRCODE = 'P0001';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id='model-photos' AND o.name=NEW.avatar_path
        AND o.metadata->>'mimetype' IN ('image/webp','image/jpeg')
        AND COALESCE((o.metadata->>'size')::bigint,0) BETWEEN 1 AND 10485760
    ) OR NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id='model-photos' AND o.name=NEW.avatar_thumb_path
        AND o.metadata->>'mimetype' IN ('image/webp','image/jpeg')
        AND COALESCE((o.metadata->>'size')::bigint,0) BETWEEN 1 AND 1572864
    ) THEN RAISE EXCEPTION 'PHOTO_FILE_INVALID' USING ERRCODE = 'P0001'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.my_model_file_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public,storage AS $$
  SELECT count(*)::integer FROM storage.objects
  WHERE bucket_id='model-photos' AND (storage.foldername(name))[1]=auth.uid()::text;
$$;

CREATE OR REPLACE FUNCTION public.can_upload_model_file()
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public,storage AS $$
DECLARE v_user_id uuid := auth.uid(); v_limit integer; v_count integer;
BEGIN
  IF v_user_id IS NULL THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_model_files:' || v_user_id::text,0));
  v_limit := CASE WHEN public.has_active_premium(v_user_id) THEN 42 ELSE 16 END;
  SELECT count(*)::integer INTO v_count FROM storage.objects
  WHERE bucket_id='model-photos' AND (storage.foldername(name))[1]=v_user_id::text;
  RETURN v_count < v_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_founding_premium_after_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_grants integer;
BEGIN
  IF NEW.approval_status='approved' AND OLD.approval_status IS DISTINCT FROM 'approved' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_founding_premium_grants',0));
    IF NOT EXISTS (SELECT 1 FROM public.premium_memberships WHERE user_id=NEW.id AND source='founding_trial') THEN
      SELECT count(*) INTO v_grants FROM public.premium_memberships WHERE source='founding_trial';
      IF v_grants < 20 THEN
        INSERT INTO public.premium_memberships(user_id,status,source,starts_at,ends_at,auto_renew)
        VALUES(NEW.id,'active','founding_trial',now(),now()+interval '2 months',false);
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_chat_daily_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_day_start timestamptz; v_sent integer; v_sender_name text; v_recipient_name text;
BEGIN
  -- Preserve participant display names and never trust client-supplied timestamps.
  SELECT p.full_name INTO v_sender_name FROM public.profiles p WHERE p.id = NEW.sender_id;
  SELECT p.full_name INTO v_recipient_name FROM public.profiles p WHERE p.id = NEW.recipient_id;
  IF v_sender_name IS NULL OR v_recipient_name IS NULL THEN
    RAISE EXCEPTION 'CHAT_MEMBER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  NEW.sender_name_snapshot := v_sender_name;
  NEW.recipient_name_snapshot := v_recipient_name;
  NEW.created_at := now();
  NEW.read_at := NULL;
  IF public.has_active_premium(NEW.sender_id) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_chat_daily:' || NEW.sender_id::text,0));
  v_day_start := date_trunc('day',timezone('Asia/Kolkata',now())) AT TIME ZONE 'Asia/Kolkata';
  SELECT count(*) INTO v_sent FROM public.messages
  WHERE sender_id=NEW.sender_id AND created_at>=v_day_start AND created_at<v_day_start+interval '1 day';
  IF v_sent >= 10 THEN
    RAISE EXCEPTION 'CHAT_DAILY_LIMIT_REACHED' USING ERRCODE = 'P0001',
      HINT = 'You have reached 10 messages today. Upgrade to Premium for unlimited chat.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_model_approval_queue()
RETURNS TABLE (
  model_id uuid,full_name text,city text,state text,country text,bio text,
  categories text[],skills text[],avatar_path text,approval_status text,submitted_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT m.id,p.full_name,p.city,p.state,p.country,m.bio,m.categories,m.skills,
    m.avatar_path,m.approval_status,m.created_at
  FROM public.model_profiles m JOIN public.profiles p ON p.id=m.id
  WHERE m.approval_status IN ('pending','changes_requested','rejected')
  ORDER BY m.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_model_profile(_model_id uuid,_decision text,_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_admin_permission('approve_models') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _decision NOT IN ('approved','rejected','changes_requested') THEN
    RAISE EXCEPTION 'INVALID_REVIEW_DECISION' USING ERRCODE = '22023';
  END IF;
  IF _note IS NOT NULL AND char_length(_note)>1000 THEN
    RAISE EXCEPTION 'REVIEW_NOTE_TOO_LONG' USING ERRCODE = '22023';
  END IF;
  UPDATE public.model_profiles SET approval_status=_decision,is_public=(_decision='approved'),
    reviewed_at=now(),reviewed_by=auth.uid(),review_note=NULLIF(trim(_note),'')
  WHERE id=_model_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MODEL_PROFILE_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),'model_profile_reviewed','model_profile',_model_id::text,jsonb_build_object('decision',_decision));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_chat_messages(_limit integer DEFAULT 100,_before timestamptz DEFAULT NULL)
RETURNS SETOF public.messages LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_admin_permission('review_chats') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit < 1 OR _limit > 200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata)
  VALUES(auth.uid(),'chat_history_reviewed','messages',jsonb_build_object('limit',_limit,'before',_before));
  RETURN QUERY SELECT m.* FROM public.messages m
    WHERE _before IS NULL OR m.created_at < _before
    ORDER BY m.created_at DESC LIMIT _limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_private_model_contact(_model_id uuid)
RETURNS TABLE(model_id uuid,contact_phone text,whatsapp_number text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_admin_permission('view_private_contacts') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id)
  VALUES(auth.uid(),'private_member_contact_viewed','private_member_contacts',_model_id::text);
  RETURN QUERY SELECT c.model_id,c.contact_phone,c.whatsapp_number
    FROM public.model_private_contacts c WHERE c.model_id=_model_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_account_deletion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_full_name text; v_account_type text;
BEGIN
  SELECT p.full_name,p.account_type::text
    INTO v_full_name,v_account_type
  FROM public.profiles p WHERE p.id = OLD.id;
  INSERT INTO public.account_deletion_records(user_id,full_name_snapshot,account_type_snapshot)
  VALUES(OLD.id,v_full_name,v_account_type);
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_deleted_account_history(_limit integer DEFAULT 100)
RETURNS TABLE (
  id uuid,user_id uuid,full_name_snapshot text,account_type_snapshot text,deleted_at timestamptz
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_admin_permission('manage_members') OR public.has_admin_permission('view_audit_logs')) THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit < 1 OR _limit > 200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata)
  VALUES(auth.uid(),'deleted_account_history_viewed','account_deletion_records',jsonb_build_object('limit',_limit));
  RETURN QUERY SELECT d.id,d.user_id,d.full_name_snapshot,d.account_type_snapshot,d.deleted_at
    FROM public.account_deletion_records d ORDER BY d.deleted_at DESC LIMIT _limit;
END;
$$;


CREATE OR REPLACE FUNCTION public.get_admin_audit_logs(_limit integer DEFAULT 100,_before timestamptz DEFAULT NULL)
RETURNS SETOF public.admin_audit_logs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_admin_permission('view_audit_logs') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit < 1 OR _limit > 200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata)
  VALUES(auth.uid(),'audit_log_history_viewed','admin_audit_logs',jsonb_build_object('limit',_limit,'before',_before));
  RETURN QUERY SELECT a.* FROM public.admin_audit_logs a
    WHERE _before IS NULL OR a.created_at < _before
    ORDER BY a.created_at DESC LIMIT _limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_admin_permissions(_target_user_id uuid,_permissions text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_permissions text[] := COALESCE(_permissions,'{}'::text[]);
BEGIN
  IF COALESCE(auth.jwt()->>'aal','aal1') <> 'aal2' OR NOT EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id=auth.uid() AND a.is_super_admin
  ) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _target_user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id=_target_user_id AND a.is_super_admin
  ) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_PROTECTED' USING ERRCODE = '42501';
  END IF;
  IF NOT ('access_admin' = ANY(v_permissions)) THEN
    RAISE EXCEPTION 'ADMIN_ACCESS_PERMISSION_REQUIRED' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_permissions) p
    WHERE p NOT IN ('access_admin','approve_models','review_chats','view_private_contacts',
                    'manage_members','manage_castings','manage_enquiries','moderate_content','view_audit_logs')
  ) THEN
    RAISE EXCEPTION 'INVALID_ADMIN_PERMISSION' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.admin_users(user_id,is_super_admin,permissions)
  VALUES(_target_user_id,false,v_permissions)
  ON CONFLICT (user_id) DO UPDATE SET permissions=EXCLUDED.permissions;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),'admin_permissions_changed','admin_user',_target_user_id::text,
         jsonb_build_object('permissions',v_permissions));
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_admin_user(_target_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.jwt()->>'aal','aal1') <> 'aal2' OR NOT EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id=auth.uid() AND a.is_super_admin
  ) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _target_user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id=_target_user_id AND a.is_super_admin
  ) THEN
    RAISE EXCEPTION 'SUPER_ADMIN_PROTECTED' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.admin_users WHERE user_id=_target_user_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id)
  VALUES(auth.uid(),'admin_access_revoked','admin_user',_target_user_id::text);
END;
$$;

CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER model_profiles_set_updated_at BEFORE UPDATE ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER model_private_contacts_set_updated_at BEFORE UPDATE ON public.model_private_contacts
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER profiles_prevent_account_type_change BEFORE UPDATE OF account_type ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_account_type_change();
CREATE TRIGGER profiles_validate_registration BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_profile_registration();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER auth_user_deletion_audit BEFORE DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.log_account_deletion();
CREATE TRIGGER model_profiles_guard_approval BEFORE INSERT OR UPDATE ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_model_approval_fields();
CREATE TRIGGER model_profiles_founding_premium AFTER UPDATE OF approval_status ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.grant_founding_premium_after_approval();
CREATE TRIGGER model_photos_portfolio_limit BEFORE INSERT OR UPDATE OF model_id ON public.model_photos
FOR EACH ROW EXECUTE FUNCTION public.enforce_portfolio_photo_limit();
CREATE TRIGGER model_photos_validate_files BEFORE INSERT OR UPDATE OF storage_path,thumb_path ON public.model_photos
FOR EACH ROW EXECUTE FUNCTION public.validate_model_photo_files();
CREATE TRIGGER model_profiles_validate_avatar BEFORE INSERT OR UPDATE OF avatar_path,avatar_thumb_path ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_model_avatar_files();
CREATE TRIGGER messages_daily_limit BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_chat_daily_limit();

-- Storage policies enforce owner folders and the corresponding Regular/Premium file cap.
CREATE POLICY "Model media follow approved profile visibility" ON storage.objects
  FOR SELECT TO anon,authenticated
  USING (bucket_id='model-photos' AND (
    (storage.foldername(name))[1]=auth.uid()::text
    OR public.is_public_model((storage.foldername(name))[1])
  ));
CREATE POLICY "Members upload optimised photos to own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id='model-photos'
    AND (storage.foldername(name))[1]=auth.uid()::text
    AND lower(name) ~ '\.(webp|jpe?g)$'
    AND public.can_upload_model_file()
  );
CREATE POLICY "Members update own media files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id='model-photos' AND (storage.foldername(name))[1]=auth.uid()::text)
  WITH CHECK (bucket_id='model-photos' AND (storage.foldername(name))[1]=auth.uid()::text AND lower(name) ~ '\.(webp|jpe?g)$');
CREATE POLICY "Members delete own media files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id='model-photos' AND (storage.foldername(name))[1]=auth.uid()::text);


-- Member-facing Premium status. A Founding Member badge is permanent even after the
-- complimentary two-month Premium period expires; Premium itself is time-limited.
CREATE OR REPLACE FUNCTION public.get_my_premium_status()
RETURNS TABLE (
  is_active boolean,
  is_founding_member boolean,
  membership_status text,
  source text,
  starts_at timestamptz,
  ends_at timestamptz,
  auto_renew boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $my_premium_status$
  SELECT
    COALESCE(latest.status = 'active' AND latest.starts_at <= now() AND latest.ends_at > now(), false),
    EXISTS (
      SELECT 1 FROM public.premium_memberships founding
      WHERE founding.user_id = auth.uid() AND founding.source = 'founding_trial'
    ),
    CASE WHEN latest.status='active' AND latest.ends_at<=now() THEN 'expired' ELSE latest.status END,
    latest.source,
    latest.starts_at,
    latest.ends_at,
    COALESCE(latest.auto_renew, false)
  FROM (SELECT auth.uid() AS user_id) viewer
  LEFT JOIN LATERAL (
    SELECT pm.status,pm.source,pm.starts_at,pm.ends_at,pm.auto_renew
    FROM public.premium_memberships pm
    WHERE pm.user_id = viewer.user_id
    ORDER BY pm.created_at DESC
    LIMIT 1
  ) latest ON true
  WHERE viewer.user_id IS NOT NULL;
$my_premium_status$;

-- Administrative member directory. Email is only returned to an administrator
-- with manage_members permission; phone and WhatsApp fields are never included.
CREATE OR REPLACE FUNCTION public.admin_get_members(_search text DEFAULT NULL,_limit integer DEFAULT 100)
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  account_type text,
  model_approval_status text,
  premium_active boolean,
  premium_status text,
  premium_source text,
  premium_ends_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_get_members$
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit < 1 OR _limit > 200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata)
  VALUES(auth.uid(),'member_directory_viewed','profiles',jsonb_build_object('search_used',NULLIF(trim(_search),'') IS NOT NULL,'limit',_limit));
  RETURN QUERY
  SELECT p.id,u.email,p.full_name,p.account_type::text,m.approval_status,
    COALESCE(latest.status='active' AND latest.starts_at<=now() AND latest.ends_at>now(),false),
    CASE WHEN latest.status='active' AND latest.ends_at<=now() THEN 'expired' ELSE latest.status END,latest.source,latest.ends_at
  FROM public.profiles p
  JOIN auth.users u ON u.id=p.id
  LEFT JOIN public.model_profiles m ON m.id=p.id
  LEFT JOIN LATERAL (
    SELECT pm.status,pm.source,pm.starts_at,pm.ends_at
    FROM public.premium_memberships pm
    WHERE pm.user_id=p.id
    ORDER BY pm.created_at DESC LIMIT 1
  ) latest ON true
  WHERE NULLIF(trim(_search),'') IS NULL
    OR p.full_name ILIKE '%'||left(trim(_search),100)||'%'
    OR u.email ILIKE '%'||left(trim(_search),100)||'%'
  ORDER BY p.full_name ASC
  LIMIT _limit;
END;
$admin_get_members$;

CREATE OR REPLACE FUNCTION public.admin_grant_manual_premium(_user_id uuid,_months integer DEFAULT 1)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_grant_manual_premium$
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _months < 1 OR _months > 24 THEN RAISE EXCEPTION 'INVALID_PREMIUM_DURATION' USING ERRCODE = '22023'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p JOIN public.model_profiles m ON m.id=p.id
    WHERE p.id=_user_id AND p.account_type='model' AND m.approval_status='approved'
  ) THEN
    RAISE EXCEPTION 'MODEL_ACCOUNT_REQUIRED' USING ERRCODE = '22023';
  END IF;
  IF public.has_active_premium(_user_id) THEN
    RAISE EXCEPTION 'ACTIVE_PREMIUM_ALREADY_EXISTS' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.premium_memberships(user_id,status,source,starts_at,ends_at,auto_renew,created_by)
  VALUES(_user_id,'active','manual',now(),now()+make_interval(months => _months),false,auth.uid());
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  VALUES(auth.uid(),'manual_premium_granted','premium_membership',_user_id::text,jsonb_build_object('months',_months));
END;
$admin_grant_manual_premium$;

CREATE OR REPLACE FUNCTION public.admin_revoke_manual_premium(_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_revoke_manual_premium$
DECLARE v_membership_id uuid;
BEGIN
  IF NOT public.has_admin_permission('manage_members') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  SELECT pm.id INTO v_membership_id
  FROM public.premium_memberships pm
  WHERE pm.user_id=_user_id AND pm.source='manual' AND pm.status='active'
    AND pm.starts_at<=now() AND pm.ends_at>now()
  ORDER BY pm.created_at DESC LIMIT 1;
  IF v_membership_id IS NULL THEN RAISE EXCEPTION 'ACTIVE_MANUAL_PREMIUM_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
  UPDATE public.premium_memberships SET status='cancelled' WHERE id=v_membership_id;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,target_id)
  VALUES(auth.uid(),'manual_premium_revoked','premium_membership',_user_id::text);
END;
$admin_revoke_manual_premium$;

-- Contact lookup directory returns no private contact fields. Those are fetched
-- separately only after an administrator explicitly opens a model's contact card.
CREATE OR REPLACE FUNCTION public.admin_get_model_contact_directory(_search text DEFAULT NULL,_limit integer DEFAULT 100)
RETURNS TABLE(model_id uuid,full_name text,account_type text,city text,state text,country text,approval_status text,is_public boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_contact_directory$
BEGIN
  IF NOT public.has_admin_permission('view_private_contacts') THEN
    RAISE EXCEPTION 'ADMIN_PERMISSION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _limit < 1 OR _limit > 200 THEN RAISE EXCEPTION 'INVALID_PAGE_SIZE' USING ERRCODE = '22023'; END IF;
  RETURN QUERY
  SELECT p.id,p.full_name,p.account_type::text,p.city,p.state,p.country,COALESCE(m.approval_status,'not_applicable'),COALESCE(m.is_public,false)
  FROM public.profiles p LEFT JOIN public.model_profiles m ON m.id=p.id
  WHERE p.account_type IN ('model','agency')
    AND (NULLIF(trim(_search),'') IS NULL
    OR p.full_name ILIKE '%'||left(trim(_search),100)||'%'
    OR COALESCE(p.city,'') ILIKE '%'||left(trim(_search),100)||'%'
    OR COALESCE(p.state,'') ILIKE '%'||left(trim(_search),100)||'%')
  ORDER BY p.full_name ASC LIMIT _limit;
END;
$admin_contact_directory$;

-- MFA-gated Super Admin tools. The database, not the UI, enforces this restriction.
CREATE OR REPLACE FUNCTION public.is_super_admin_mfa()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $is_super_admin_mfa$
  SELECT COALESCE(auth.jwt()->>'aal','aal1')='aal2' AND EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id=auth.uid() AND a.is_super_admin
  );
$is_super_admin_mfa$;

CREATE OR REPLACE FUNCTION public.admin_get_admin_users()
RETURNS TABLE(user_id uuid,email text,permissions text[],is_super_admin boolean,created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_get_admin_users$
BEGIN
  IF NOT public.is_super_admin_mfa() THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type) VALUES(auth.uid(),'admin_directory_viewed','admin_users');
  RETURN QUERY
  SELECT a.user_id,u.email,a.permissions,a.is_super_admin,a.created_at
  FROM public.admin_users a JOIN auth.users u ON u.id=a.user_id
  ORDER BY a.is_super_admin DESC,a.created_at ASC;
END;
$admin_get_admin_users$;

CREATE OR REPLACE FUNCTION public.admin_find_user_by_email(_email text)
RETURNS TABLE(user_id uuid,email text,full_name text,account_type text,is_admin boolean,is_super_admin boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $admin_find_user_by_email$
BEGIN
  IF NOT public.is_super_admin_mfa() THEN RAISE EXCEPTION 'SUPER_ADMIN_REQUIRED' USING ERRCODE = '42501'; END IF;
  IF NULLIF(trim(_email),'') IS NULL OR char_length(_email)>254 THEN
    RAISE EXCEPTION 'INVALID_EMAIL' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.admin_audit_logs(admin_id,action,target_type,metadata) VALUES(auth.uid(),'admin_candidate_lookup','auth_user',jsonb_build_object('email_lookup_hash',md5(lower(trim(_email)))));
  RETURN QUERY
  SELECT u.id,u.email,p.full_name,p.account_type::text,EXISTS(
    SELECT 1 FROM public.admin_users a WHERE a.user_id=u.id
  ),COALESCE((SELECT a.is_super_admin FROM public.admin_users a WHERE a.user_id=u.id),false)
  FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id
  WHERE lower(u.email)=lower(trim(_email)) AND u.email_confirmed_at IS NOT NULL;
END;
$admin_find_user_by_email$;


CREATE OR REPLACE FUNCTION public.get_my_private_contact()
RETURNS TABLE(contact_phone text,whatsapp_number text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $my_private_contact$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.account_type IN ('model','agency')
  ) THEN
    RAISE EXCEPTION 'PRIVATE_CONTACT_ACCOUNT_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT c.contact_phone,c.whatsapp_number
    FROM public.model_private_contacts c WHERE c.model_id=auth.uid();
END;
$my_private_contact$;

CREATE OR REPLACE FUNCTION public.update_my_private_contact(_contact_phone text,_whatsapp_number text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $update_my_private_contact$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.account_type IN ('model','agency')
  ) THEN
    RAISE EXCEPTION 'PRIVATE_CONTACT_ACCOUNT_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF _contact_phone IS NULL OR _contact_phone !~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}
REVOKE ALL ON FUNCTION public.admin_get_members(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_grant_manual_premium(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_revoke_manual_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_model_contact_directory(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_super_admin_mfa() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_admin_users() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_registered_member(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.log_account_deletion() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.get_deleted_account_history(integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_admin_permissions(uuid,text[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.remove_admin_user(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.prevent_account_type_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_profile_registration() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.guard_model_approval_fields() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_portfolio_photo_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_photo_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_avatar_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.grant_founding_premium_after_approval() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_chat_daily_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_model_account(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_public_model(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_active_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_public_model_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_premium_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_chat_partner(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_model_approval_queue() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.review_model_profile(uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_private_model_contact(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.my_model_file_count() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.can_upload_model_file() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_premium_status() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_private_contact() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.update_my_private_contact(text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_members(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_grant_manual_premium(uuid,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_revoke_manual_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_model_contact_directory(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin_mfa() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_admin_users() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_model_account(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_registered_member(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_deleted_account_history(integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.set_admin_permissions(uuid,text[]) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.remove_admin_user(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_public_model(text) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_active_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_premium_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_chat_partner(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_model_approval_queue() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.review_model_profile(uuid,text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_private_model_contact(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.my_model_file_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_upload_model_file() TO authenticated;

COMMENT ON TABLE public.model_private_contacts IS 'Private phone and WhatsApp numbers for model and agency accounts. Only the account owner and authorised administrators can retrieve these values.';
COMMENT ON TABLE public.premium_memberships IS 'Premium entitlements. Active status and ends_at determine current access; complimentary founding trials never auto-renew.';
COMMENT ON TABLE public.messages IS 'Direct member messages. Regular members are limited to 10 sent messages per Asia/Kolkata calendar day; active Premium members are unlimited.';
COMMENT ON TABLE public.admin_audit_logs IS 'Audit trail for privileged administration and access to private model contacts or chat history.';

     OR _whatsapp_number IS NULL OR _whatsapp_number !~ '^(?:\+91[\s-]?)?[6-9][0-9]{9}
REVOKE ALL ON FUNCTION public.admin_get_members(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_grant_manual_premium(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_revoke_manual_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_model_contact_directory(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_super_admin_mfa() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_admin_users() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_registered_member(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.log_account_deletion() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.get_deleted_account_history(integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_admin_permissions(uuid,text[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.remove_admin_user(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.prevent_account_type_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_profile_registration() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.guard_model_approval_fields() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_portfolio_photo_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_photo_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_avatar_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.grant_founding_premium_after_approval() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_chat_daily_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_model_account(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_public_model(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_active_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_public_model_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_premium_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_chat_partner(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_model_approval_queue() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.review_model_profile(uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_private_model_contact(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.my_model_file_count() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.can_upload_model_file() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_premium_status() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_members(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_grant_manual_premium(uuid,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_revoke_manual_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_model_contact_directory(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin_mfa() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_admin_users() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_model_account(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_registered_member(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_deleted_account_history(integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.set_admin_permissions(uuid,text[]) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.remove_admin_user(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_public_model(text) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_active_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_premium_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_chat_partner(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_model_approval_queue() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.review_model_profile(uuid,text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_private_model_contact(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.my_model_file_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_upload_model_file() TO authenticated;

COMMENT ON TABLE public.premium_memberships IS 'Premium entitlements. Active status and ends_at determine current access; complimentary founding trials never auto-renew.';
COMMENT ON TABLE public.messages IS 'Direct member messages. Regular members are limited to 10 sent messages per Asia/Kolkata calendar day; active Premium members are unlimited.';
COMMENT ON TABLE public.admin_audit_logs IS 'Audit trail for privileged administration and access to private model contacts or chat history.';
 THEN
    RAISE EXCEPTION 'INVALID_PRIVATE_CONTACT_NUMBER' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number)
  VALUES(auth.uid(),trim(_contact_phone),trim(_whatsapp_number))
  ON CONFLICT (model_id) DO UPDATE
    SET contact_phone=EXCLUDED.contact_phone,
        whatsapp_number=EXCLUDED.whatsapp_number,
        updated_at=now();
END;
$update_my_private_contact$;

REVOKE ALL ON FUNCTION public.get_my_premium_status() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_my_private_contact() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_my_private_contact(text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_members(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_grant_manual_premium(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_revoke_manual_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_model_contact_directory(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_super_admin_mfa() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_get_admin_users() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_registered_member(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.log_account_deletion() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.get_deleted_account_history(integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.set_admin_permissions(uuid,text[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.remove_admin_user(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.prevent_account_type_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_profile_registration() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.guard_model_approval_fields() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_portfolio_photo_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_photo_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.validate_model_avatar_files() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.grant_founding_premium_after_approval() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.enforce_chat_daily_limit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.is_model_account(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.is_public_model(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_active_premium(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_public_model_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_premium_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_models() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_chat_partner(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_model_approval_queue() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.review_model_profile(uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_private_model_contact(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.my_model_file_count() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.can_upload_model_file() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_premium_status() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_members(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_grant_manual_premium(uuid,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_revoke_manual_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_model_contact_directory(text,integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin_mfa() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_admin_users() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_model_account(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_registered_member(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_deleted_account_history(integer) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_audit_logs(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.set_admin_permissions(uuid,text[]) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.remove_admin_user(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_public_model(text) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_active_premium(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_premium_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_models() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_chat_partner(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_model_approval_queue() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.review_model_profile(uuid,text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_chat_messages(integer,timestamptz) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_private_model_contact(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.my_model_file_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_upload_model_file() TO authenticated;

COMMENT ON TABLE public.premium_memberships IS 'Premium entitlements. Active status and ends_at determine current access; complimentary founding trials never auto-renew.';
COMMENT ON TABLE public.messages IS 'Direct member messages. Regular members are limited to 10 sent messages per Asia/Kolkata calendar day; active Premium members are unlimited.';
COMMENT ON TABLE public.admin_audit_logs IS 'Audit trail for privileged administration and access to private model contacts or chat history.';

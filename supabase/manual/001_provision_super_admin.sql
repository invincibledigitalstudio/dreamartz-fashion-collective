-- One-time Super Administrator provisioning template.
-- Run only after the initial DREAMARTZ migration has been applied and after
-- replacing the placeholder with the exact verified Auth user email.
-- Never expose a service-role key or password in this file.
DO $$
DECLARE v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower('REPLACE_WITH_VERIFIED_SUPER_ADMIN_EMAIL');

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Super Administrator Auth user was not found. Check the email and create/confirm the Auth user first.';
  END IF;

  INSERT INTO public.admin_users(user_id,is_super_admin,permissions)
  VALUES (
    v_user_id,
    true,
    ARRAY[
      'access_admin',
      'approve_models',
      'review_chats',
      'view_private_contacts',
      'manage_admins',
      'manage_members',
      'manage_castings',
      'manage_enquiries',
      'moderate_content',
      'view_audit_logs'
    ]::text[]
  )
  ON CONFLICT (user_id) DO UPDATE
    SET is_super_admin = true,
        permissions = EXCLUDED.permissions;

  -- Give the administrator a private profile row for authenticated app routing.
  -- A null account_type is allowed only for the provisioned Super Administrator.
  INSERT INTO public.profiles(id,full_name,account_type,country)
  SELECT u.id,
         LEFT(COALESCE(NULLIF(u.raw_user_meta_data->>'full_name',''),'DREAMARTZ Administrator'),120),
         NULL,
         'India'
  FROM auth.users u
  WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;
END $$;

-- Super Admin uses passwordless email OTP; delegated administrators use their assigned passwords.
-- The latest authentication method in Supabase's signed JWT is checked server-side.
create or replace function public.is_super_admin_mfa()
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select auth.uid() is not null
    and coalesce(auth.jwt()->'amr'->0->>'method','') = 'otp'
    and exists (
      select 1 from public.admin_users a
      where a.user_id = auth.uid() and a.is_super_admin = true
    );
$function$;

create or replace function public.has_admin_permission(_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select auth.uid() is not null
    and exists (
      select 1 from public.admin_users a
      where a.user_id = auth.uid()
        and (
          (a.is_super_admin and public.is_super_admin_mfa())
          or
          (not a.is_super_admin and _permission = any(a.permissions))
        )
    );
$function$;

create or replace function public.remove_admin_user(_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $function$
begin
  if not public.is_super_admin_mfa() then
    raise exception 'SUPER_ADMIN_REQUIRED' using errcode = '42501';
  end if;
  if _target_user_id = auth.uid() or exists (
    select 1 from public.admin_users a
    where a.user_id = _target_user_id and a.is_super_admin
  ) then
    raise exception 'SUPER_ADMIN_PROTECTED' using errcode = '42501';
  end if;
  delete from public.admin_users where user_id = _target_user_id;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id)
  values(auth.uid(),'admin_access_revoked','admin_user',_target_user_id::text);
end;
$function$;

create or replace function public.set_admin_permissions(_target_user_id uuid, _permissions text[])
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_permissions text[] := coalesce(_permissions,'{}'::text[]);
begin
  if not public.is_super_admin_mfa() then
    raise exception 'SUPER_ADMIN_REQUIRED' using errcode = '42501';
  end if;
  if _target_user_id = auth.uid() or exists (
    select 1 from public.admin_users a
    where a.user_id = _target_user_id and a.is_super_admin
  ) then
    raise exception 'SUPER_ADMIN_PROTECTED' using errcode = '42501';
  end if;
  if not ('access_admin' = any(v_permissions)) then
    raise exception 'ADMIN_ACCESS_PERMISSION_REQUIRED' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_permissions) p
    where p not in ('access_admin','approve_models','review_chats','view_private_contacts',
                    'manage_members','manage_castings','manage_enquiries','moderate_content','view_audit_logs')
  ) then
    raise exception 'INVALID_ADMIN_PERMISSION' using errcode = '22023';
  end if;
  insert into public.admin_users(user_id,is_super_admin,permissions)
  values(_target_user_id,false,v_permissions)
  on conflict (user_id) do update set permissions=excluded.permissions;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'admin_permissions_changed','admin_user',_target_user_id::text,
         jsonb_build_object('permissions',v_permissions));
end;
$function$;

comment on function public.is_super_admin_mfa() is
'Legacy function name retained for compatibility. Requires the latest Supabase authentication method to be email OTP for the Super Admin identity; TOTP is not required.';
comment on function public.has_admin_permission(text) is
'Checks administrator membership and permissions. Super Admin sessions must have a latest email OTP authentication method; delegated administrators use their password-authenticated sessions.';

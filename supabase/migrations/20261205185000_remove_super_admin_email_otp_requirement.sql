-- Super Admin access now uses the normal verified email/password session.
-- The function name is deliberately new so no OTP/MFA claim remains in the policy.
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.admin_users a
      where a.user_id = auth.uid()
        and a.is_super_admin = true
    );
$function$;

revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

create or replace function public.has_admin_permission(_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.admin_users a
      where a.user_id = auth.uid()
        and (
          a.is_super_admin
          or (not a.is_super_admin and _permission = any(a.permissions))
        )
    );
$function$;

revoke all on function public.has_admin_permission(text) from public, anon;
grant execute on function public.has_admin_permission(text) to authenticated;

drop function if exists public.is_super_admin_mfa();

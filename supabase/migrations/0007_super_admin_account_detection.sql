create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.is_admin_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.admin_users
      where user_id = auth.uid()
    );
$$;

revoke all on function private.is_admin_account() from public, anon, authenticated;
grant execute on function private.is_admin_account() to authenticated;

create or replace function public.is_admin_account()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_admin_account();
$$;

revoke all on function public.is_admin_account() from public, anon;
grant execute on function public.is_admin_account() to authenticated;

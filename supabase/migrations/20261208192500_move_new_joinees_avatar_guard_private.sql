create schema if not exists dreamartz_private;
revoke all on schema dreamartz_private from public;
grant usage on schema dreamartz_private to anon, authenticated;

create or replace function dreamartz_private.is_pending_model_avatar(_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, storage
as $$
  select exists (
    select 1
    from public.model_profiles m
    join public.profiles p on p.id = m.id
    where p.account_type = 'model'
      and p.approval_status = 'pending'
      and m.approval_status = 'pending'
      and p.provisional_access_started_at >= now() - interval '30 days'
      and _object_name in (m.avatar_path, m.avatar_thumb_path)
      and _object_name like m.id::text || '/avatar-%'
  );
$$;

revoke all on function dreamartz_private.is_pending_model_avatar(text) from public;
grant execute on function dreamartz_private.is_pending_model_avatar(text) to anon, authenticated;

drop policy if exists "Model media follow approved profile visibility" on storage.objects;
create policy "Model media follow approved profile visibility"
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'model-photos'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_public_model((storage.foldername(name))[1])
    or dreamartz_private.is_pending_model_avatar(name)
  )
);

drop function if exists public.is_pending_model_avatar(text);

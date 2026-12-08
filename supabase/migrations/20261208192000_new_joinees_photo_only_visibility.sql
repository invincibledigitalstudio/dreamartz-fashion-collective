-- Public New Joinees exposes profile pictures only.
-- Pending models may expose only the exact avatar and avatar thumbnail paths.
-- Approved models appear here only when their public profile is enabled.

create or replace function public.is_pending_model_avatar(_object_name text)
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

revoke all on function public.is_pending_model_avatar(text) from public;
grant execute on function public.is_pending_model_avatar(text) to anon, authenticated;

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
    or public.is_pending_model_avatar(name)
  )
);

drop function if exists public.get_new_joinees();
create function public.get_new_joinees()
returns table (
  id uuid,
  is_approved boolean,
  avatar_path text,
  avatar_thumb_path text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.approval_status = 'approved' as is_approved,
    m.avatar_path,
    m.avatar_thumb_path
  from public.profiles p
  join public.model_profiles m on m.id = p.id
  where p.account_type = 'model'
    and m.avatar_path is not null
    and p.provisional_access_started_at >= now() - interval '30 days'
    and (
      (
        p.approval_status = 'pending'
        and m.approval_status = 'pending'
      )
      or
      (
        p.approval_status = 'approved'
        and m.approval_status = 'approved'
        and m.is_public = true
      )
    )
  order by p.provisional_access_started_at desc, p.id desc;
$$;

revoke all on function public.get_new_joinees() from public;
grant execute on function public.get_new_joinees() to anon, authenticated;

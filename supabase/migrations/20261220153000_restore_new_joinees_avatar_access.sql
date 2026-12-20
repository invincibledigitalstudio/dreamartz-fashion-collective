-- Restore safe avatar-only access for pending models shown in the New Joinees photo wall.
-- This does not expose portfolio photos or private profile details.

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

drop policy if exists "Pending model avatar photos are visible in New Joinees" on storage.objects;
create policy "Pending model avatar photos are visible in New Joinees"
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'model-photos'
  and public.is_pending_model_avatar(name)
);

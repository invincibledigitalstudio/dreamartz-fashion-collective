-- Enforce the 24-hour provisional window in database-backed member features.

create or replace function public.can_use_member_features(_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=public,auth
as $$
  select _user_id=auth.uid() and exists (
    select 1 from public.profiles p
    where p.id=auth.uid()
      and (p.approval_status='approved' or
        (p.approval_status='pending'
         and p.provisional_access_started_at<=now()
         and p.provisional_access_started_at>now()-interval '24 hours'))
      and not exists(select 1 from public.admin_users a where a.user_id=p.id)
  );
$$;

create or replace function public.can_use_model_services()
returns boolean language sql stable security definer set search_path=public,auth
as $$
  select public.can_use_member_features(auth.uid()) and exists (
    select 1 from public.profiles p join public.model_profiles m on m.id=p.id
    where p.id=auth.uid() and p.account_type='model'
      and m.approval_status in ('pending','approved')
  );
$$;

create or replace function public.can_send_platform_messages()
returns boolean language sql stable security definer set search_path=public,auth
as $$ select public.can_use_member_features(auth.uid()); $$;

create or replace function public.get_public_models()
returns table (
  id uuid, full_name text, city text, country text, bio text,
  categories text[], skills text[], avatar_path text, avatar_thumb_path text,
  instagram_url text, website_url text, is_premium boolean, is_founding_member boolean, created_at timestamptz
)
language plpgsql stable security definer set search_path=public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in with an Agency / Casting account to search models.'; end if;
  if not public.can_use_member_features(auth.uid()) then
    raise exception 'Your provisional access period has ended. Administrator approval is required to continue.';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.account_type='agency'
      and nullif(btrim(p.agency_logo_path),'') is not null
      and (nullif(btrim(p.agency_website_url),'') is not null or nullif(btrim(p.agency_instagram_url),'') is not null)
  ) then raise exception 'Complete your Agency / Casting profile with a logo and website or Instagram link before searching models.'; end if;
  return query
  select m.id,p.full_name,p.city,p.country,m.bio,m.categories,m.skills,m.avatar_path,m.avatar_thumb_path,
    m.instagram_url,m.website_url,public.has_active_premium(m.id),
    exists(select 1 from public.premium_memberships pm where pm.user_id=m.id and pm.source='founding_trial'),
    m.created_at
  from public.model_profiles m join public.profiles p on p.id=m.id
  where p.account_type='model' and m.is_public=true and m.approval_status='approved'
  order by m.created_at desc limit 24;
end;
$$;

create or replace function public.get_chat_partner(_member_id uuid)
returns table(id uuid,full_name text,account_type text,city text,country text)
language plpgsql stable security definer set search_path=public
as $$
begin
  if auth.uid() is null or not public.can_use_member_features(auth.uid())
     or _member_id is null or _member_id=auth.uid() then return; end if;
  if not exists(select 1 from public.profiles p where p.id=_member_id) then return; end if;
  if not public.is_public_model(_member_id::text) and not exists (
    select 1 from public.messages m
    where (m.sender_id=auth.uid() and m.recipient_id=_member_id)
       or (m.sender_id=_member_id and m.recipient_id=auth.uid())
  ) then return; end if;
  return query select p.id,p.full_name,p.account_type::text,p.city,p.country
    from public.profiles p where p.id=_member_id;
end;
$$;

drop policy if exists "Participants view their messages" on public.messages;
create policy "Participants view their messages" on public.messages
for select to authenticated
using (
  (auth.uid()=sender_id or auth.uid()=recipient_id)
  and public.can_use_member_features(auth.uid())
);

grant execute on function public.can_use_member_features(uuid) to authenticated;

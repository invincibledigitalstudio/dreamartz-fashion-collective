create table public.child_artist_profiles (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  child_name text not null check (char_length(trim(child_name)) between 2 and 120),
  birth_date date not null,
  city text,
  state text,
  country text not null default 'India',
  bio text not null default '' check (char_length(bio) <= 2000),
  talent_categories text[] not null default '{}',
  skills text[] not null default '{}',
  guardian_consent boolean not null default false,
  guardian_consent_at timestamptz,
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected','changes_requested')),
  is_public boolean not null default false,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index child_artist_profiles_guardian_idx on public.child_artist_profiles(guardian_id);
create index child_artist_profiles_public_idx on public.child_artist_profiles(approval_status, birth_date) where is_public = true;

alter table public.child_artist_profiles enable row level security;
revoke all on public.child_artist_profiles from anon;
grant select, insert, update, delete on public.child_artist_profiles to authenticated;

create policy "Guardians can view their own child artist profiles"
on public.child_artist_profiles for select to authenticated
using (guardian_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type = 'guardian'
));

create policy "Guardians can create child artist profiles"
on public.child_artist_profiles for insert to authenticated
with check (guardian_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type = 'guardian'
) and approval_status = 'pending' and is_public = false and guardian_consent = true);

create policy "Guardians can update their own child artist profiles"
on public.child_artist_profiles for update to authenticated
using (guardian_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type = 'guardian'
))
with check (guardian_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type = 'guardian'
));

create policy "Guardians can delete their own child artist profiles"
on public.child_artist_profiles for delete to authenticated
using (guardian_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type = 'guardian'
));

create or replace function public.guard_child_artist_profile()
returns trigger language plpgsql security definer set search_path = public as $$
declare admin_review boolean := public.has_admin_permission('approve_models');
begin
  if new.birth_date >= current_date then raise exception 'CHILD_BIRTH_DATE_INVALID' using errcode = '22023'; end if;
  if new.birth_date <= (current_date - interval '18 years')::date then raise exception 'CHILD_ARTIST_MUST_BE_UNDER_18' using errcode = '22023'; end if;
  if not new.guardian_consent then raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode = '22023'; end if;
  if new.guardian_consent_at is null then new.guardian_consent_at := now(); end if;
  if tg_op = 'INSERT' then
    if not admin_review then
      if new.guardian_id <> auth.uid() or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_type = 'guardian') then
        raise exception 'GUARDIAN_ACCOUNT_REQUIRED' using errcode = '42501';
      end if;
      new.approval_status := 'pending'; new.is_public := false;
      new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
    end if;
  else
    if not admin_review then
      if new.guardian_id <> old.guardian_id or new.guardian_id <> auth.uid() then raise exception 'GUARDIAN_OWNERSHIP_IMMUTABLE' using errcode = '42501'; end if;
      new.approval_status := case when
        new.child_name is distinct from old.child_name or new.birth_date is distinct from old.birth_date
        or new.city is distinct from old.city or new.state is distinct from old.state
        or new.country is distinct from old.country or new.bio is distinct from old.bio
        or new.talent_categories is distinct from old.talent_categories or new.skills is distinct from old.skills
        then 'pending' else old.approval_status end;
      if new.approval_status = 'pending' then
        new.is_public := false; new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
      else
        new.is_public := old.is_public; new.reviewed_at := old.reviewed_at; new.reviewed_by := old.reviewed_by; new.review_note := old.review_note;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger child_artist_profile_guard before insert or update on public.child_artist_profiles
for each row execute function public.guard_child_artist_profile();

create or replace function public.get_public_child_artists()
returns table(id uuid, child_name text, age_years integer, city text, country text, bio text, talent_categories text[], skills text[], created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.child_name, date_part('year', age(current_date, c.birth_date))::integer,
    c.city, c.country, c.bio, c.talent_categories, c.skills, c.created_at
  from public.child_artist_profiles c
  where c.is_public = true and c.approval_status = 'approved'
    and c.birth_date > (current_date - interval '18 years')::date
  order by c.created_at desc limit 100;
$$;
revoke all on function public.get_public_child_artists() from public;
grant execute on function public.get_public_child_artists() to anon, authenticated;

create or replace function public.admin_get_child_artist_queue()
returns table(child_id uuid, child_name text, age_years integer, guardian_id uuid, guardian_name text, city text, state text, country text, bio text, talent_categories text[], skills text[], approval_status text, submitted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501'; end if;
  return query
  select c.id, c.child_name, date_part('year', age(current_date, c.birth_date))::integer,
    c.guardian_id, p.full_name, c.city, c.state, c.country, c.bio, c.talent_categories, c.skills, c.approval_status, c.created_at
  from public.child_artist_profiles c join public.profiles p on p.id = c.guardian_id
  where c.approval_status in ('pending','changes_requested','rejected')
  order by c.created_at asc;
end;
$$;
revoke all on function public.admin_get_child_artist_queue() from public;
grant execute on function public.admin_get_child_artist_queue() to authenticated;

create or replace function public.admin_review_child_artist(_child_id uuid, _decision text, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501'; end if;
  if _decision not in ('approved','rejected','changes_requested') then raise exception 'INVALID_REVIEW_DECISION' using errcode = '22023'; end if;
  if _note is not null and char_length(_note) > 1000 then raise exception 'REVIEW_NOTE_TOO_LONG' using errcode = '22023'; end if;
  update public.child_artist_profiles set approval_status = _decision,
    is_public = (_decision = 'approved' and birth_date > (current_date - interval '18 years')::date),
    reviewed_at = now(), reviewed_by = auth.uid(), review_note = nullif(trim(_note),'')
  where id = _child_id;
  if not found then raise exception 'CHILD_ARTIST_PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'child_artist_profile_reviewed','child_artist_profile',_child_id::text,jsonb_build_object('decision',_decision));
end;
$$;
revoke all on function public.admin_review_child_artist(uuid,text,text) from public;
grant execute on function public.admin_review_child_artist(uuid,text,text) to authenticated;

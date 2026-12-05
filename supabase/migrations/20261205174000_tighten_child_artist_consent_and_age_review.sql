create or replace function public.guard_child_artist_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare admin_review boolean := public.has_admin_permission('approve_models');
begin
  if new.birth_date >= current_date then raise exception 'CHILD_BIRTH_DATE_INVALID' using errcode = '22023'; end if;
  if new.birth_date <= (current_date - interval '18 years')::date then raise exception 'CHILD_ARTIST_MUST_BE_UNDER_18' using errcode = '22023'; end if;
  if not new.guardian_consent then raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode = '22023'; end if;
  if tg_op = 'INSERT' then
    new.guardian_consent_at := now();
    if not admin_review then
      if new.guardian_id <> auth.uid() or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_type = 'guardian') then
        raise exception 'GUARDIAN_ACCOUNT_REQUIRED' using errcode = '42501';
      end if;
      new.approval_status := 'pending'; new.is_public := false;
      new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
    end if;
  else
    if new.guardian_consent is distinct from old.guardian_consent or new.guardian_consent_at is null then
      new.guardian_consent_at := now();
    else new.guardian_consent_at := old.guardian_consent_at; end if;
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
    and c.birth_date > (current_date - interval '18 years')::date
  order by c.created_at asc;
end;
$$;
revoke all on function public.admin_get_child_artist_queue() from public, anon;
grant execute on function public.admin_get_child_artist_queue() to authenticated;

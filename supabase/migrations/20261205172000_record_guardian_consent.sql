alter table public.child_artist_profiles
  add column guardian_consent boolean not null default false,
  add column guardian_consent_at timestamptz;

create or replace function public.guard_child_artist_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_review boolean := public.has_admin_permission('approve_models');
begin
  if new.birth_date >= current_date then
    raise exception 'CHILD_BIRTH_DATE_INVALID' using errcode = '22023';
  end if;
  if new.birth_date <= (current_date - interval '18 years')::date then
    raise exception 'CHILD_ARTIST_MUST_BE_UNDER_18' using errcode = '22023';
  end if;
  if not new.guardian_consent then
    raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode = '22023';
  end if;
  if new.guardian_consent_at is null then new.guardian_consent_at := now(); end if;

  if tg_op = 'INSERT' then
    if not admin_review then
      if new.guardian_id <> auth.uid()
        or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_type = 'guardian') then
        raise exception 'GUARDIAN_ACCOUNT_REQUIRED' using errcode = '42501';
      end if;
      new.approval_status := 'pending';
      new.is_public := false;
      new.reviewed_at := null;
      new.reviewed_by := null;
      new.review_note := null;
    end if;
  else
    if not admin_review then
      if new.guardian_id <> old.guardian_id or new.guardian_id <> auth.uid() then
        raise exception 'GUARDIAN_OWNERSHIP_IMMUTABLE' using errcode = '42501';
      end if;
      new.approval_status := case when
        new.child_name is distinct from old.child_name
        or new.birth_date is distinct from old.birth_date
        or new.city is distinct from old.city
        or new.state is distinct from old.state
        or new.country is distinct from old.country
        or new.bio is distinct from old.bio
        or new.talent_categories is distinct from old.talent_categories
        or new.skills is distinct from old.skills
        then 'pending' else old.approval_status end;
      if new.approval_status = 'pending' then
        new.is_public := false;
        new.reviewed_at := null;
        new.reviewed_by := null;
        new.review_note := null;
      else
        new.is_public := old.is_public;
        new.reviewed_at := old.reviewed_at;
        new.reviewed_by := old.reviewed_by;
        new.review_note := old.review_note;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

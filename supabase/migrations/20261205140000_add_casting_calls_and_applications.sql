create table if not exists public.casting_calls (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 5 and 160),
  description text not null check (char_length(trim(description)) between 20 and 5000),
  requirements text not null default '' check (char_length(requirements) <= 3000),
  city text,
  state text,
  country text not null default 'India',
  shoot_dates text,
  compensation text,
  application_deadline date not null,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.casting_calls enable row level security;
revoke all on public.casting_calls from anon, authenticated;
grant select on public.casting_calls to anon, authenticated;
create policy "Public can view published casting calls"
on public.casting_calls for select to anon, authenticated
using (status = 'published' and application_deadline >= current_date);

create table if not exists public.casting_applications (
  id uuid primary key default gen_random_uuid(),
  casting_id uuid not null references public.casting_calls(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  cover_note text not null default '' check (char_length(cover_note) <= 1500),
  status text not null default 'submitted' check (status in ('submitted','shortlisted','rejected')),
  created_at timestamptz not null default now(),
  unique(casting_id,applicant_id)
);
alter table public.casting_applications enable row level security;
revoke all on public.casting_applications from anon, authenticated;
grant insert, select on public.casting_applications to authenticated;
create policy "Models apply to published casting calls"
on public.casting_applications for insert to authenticated
with check (
  applicant_id = auth.uid() and public.is_model_account(auth.uid()) and status = 'submitted'
  and exists (select 1 from public.casting_calls c where c.id = casting_id and c.status = 'published' and c.application_deadline >= current_date)
);
create policy "Models view their own casting applications"
on public.casting_applications for select to authenticated
using (applicant_id = auth.uid());

create or replace function public.admin_get_casting_calls(_limit integer default 100)
returns table(id uuid,title text,description text,requirements text,city text,state text,country text,shoot_dates text,compensation text,application_deadline date,status text,created_at timestamptz)
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_castings') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
  if _limit < 1 or _limit > 200 then raise exception 'INVALID_PAGE_SIZE' using errcode='22023'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,metadata)
  values(auth.uid(),'casting_calls_viewed','casting_calls',jsonb_build_object('limit',_limit));
  return query select c.id,c.title,c.description,c.requirements,c.city,c.state,c.country,c.shoot_dates,c.compensation,c.application_deadline,c.status,c.created_at
  from public.casting_calls c order by c.created_at desc limit _limit;
end;
$$;

create or replace function public.admin_save_casting_call(
  _id uuid, _title text, _description text, _requirements text, _city text, _state text,
  _country text, _shoot_dates text, _compensation text, _application_deadline date, _status text
)
returns uuid language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if not public.has_admin_permission('manage_castings') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
  if char_length(trim(coalesce(_title,''))) not between 5 and 160 or char_length(trim(coalesce(_description,''))) not between 20 and 5000 then raise exception 'INVALID_CASTING_DETAILS' using errcode='22023'; end if;
  if char_length(coalesce(_requirements,'')) > 3000 or _application_deadline is null then raise exception 'INVALID_CASTING_DETAILS' using errcode='22023'; end if;
  if _status not in ('draft','published','closed') then raise exception 'INVALID_CASTING_STATUS' using errcode='22023'; end if;
  if _id is null then
    insert into public.casting_calls(title,description,requirements,city,state,country,shoot_dates,compensation,application_deadline,status,created_by)
    values(trim(_title),trim(_description),coalesce(_requirements,''),nullif(trim(_city),''),nullif(trim(_state),''),coalesce(nullif(trim(_country),''),'India'),nullif(trim(_shoot_dates),''),nullif(trim(_compensation),''),_application_deadline,_status,auth.uid())
    returning id into v_id;
  else
    update public.casting_calls set title=trim(_title),description=trim(_description),requirements=coalesce(_requirements,''),
      city=nullif(trim(_city),''),state=nullif(trim(_state),''),country=coalesce(nullif(trim(_country),''),'India'),
      shoot_dates=nullif(trim(_shoot_dates),''),compensation=nullif(trim(_compensation),''),application_deadline=_application_deadline,status=_status,updated_at=now()
    where id=_id returning id into v_id;
    if v_id is null then raise exception 'CASTING_NOT_FOUND' using errcode='P0002'; end if;
  end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),case when _id is null then 'casting_call_created' else 'casting_call_updated' end,'casting_calls',v_id::text,jsonb_build_object('status',_status));
  return v_id;
end;
$$;

create or replace function public.admin_get_casting_applications(_casting_id uuid)
returns table(id uuid,casting_id uuid,applicant_id uuid,applicant_name text,applicant_email text,cover_note text,status text,created_at timestamptz)
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_castings') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id)
  values(auth.uid(),'casting_applications_viewed','casting_calls',_casting_id::text);
  return query select a.id,a.casting_id,a.applicant_id,p.full_name,u.email,a.cover_note,a.status,a.created_at
  from public.casting_applications a join public.profiles p on p.id=a.applicant_id join auth.users u on u.id=a.applicant_id
  where a.casting_id=_casting_id order by a.created_at desc;
end;
$$;

create or replace function public.admin_update_casting_application(_application_id uuid,_status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_castings') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
  if _status not in ('submitted','shortlisted','rejected') then raise exception 'INVALID_APPLICATION_STATUS' using errcode='22023'; end if;
  update public.casting_applications set status=_status where id=_application_id;
  if not found then raise exception 'APPLICATION_NOT_FOUND' using errcode='P0002'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'casting_application_updated','casting_applications',_application_id::text,jsonb_build_object('status',_status));
end;
$$;

revoke all on function public.admin_get_casting_calls(integer) from public,anon;
revoke all on function public.admin_save_casting_call(uuid,text,text,text,text,text,text,text,text,date,text) from public,anon;
revoke all on function public.admin_get_casting_applications(uuid) from public,anon;
revoke all on function public.admin_update_casting_application(uuid,text) from public,anon;
grant execute on function public.admin_get_casting_calls(integer) to authenticated;
grant execute on function public.admin_save_casting_call(uuid,text,text,text,text,text,text,text,text,date,text) to authenticated;
grant execute on function public.admin_get_casting_applications(uuid) to authenticated;
grant execute on function public.admin_update_casting_application(uuid,text) to authenticated;

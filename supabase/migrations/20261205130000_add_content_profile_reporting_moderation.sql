create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('fake_profile','inappropriate_content','harassment','impersonation','other')),
  details text not null default '' check (char_length(details) <= 1500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  constraint content_reports_no_self_report check (reporter_id <> target_user_id)
);
alter table public.content_reports enable row level security;
revoke all on public.content_reports from anon, authenticated;

create or replace function public.submit_content_report(_target_user_id uuid, _reason text, _details text default '')
returns uuid language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501'; end if;
  if _target_user_id is null or _target_user_id = auth.uid() then raise exception 'INVALID_REPORT_TARGET' using errcode = '22023'; end if;
  if _reason not in ('fake_profile','inappropriate_content','harassment','impersonation','other') then raise exception 'INVALID_REPORT_REASON' using errcode = '22023'; end if;
  if char_length(coalesce(_details,'')) > 1500 then raise exception 'REPORT_DETAILS_TOO_LONG' using errcode = '22023'; end if;
  if not public.is_public_model(_target_user_id::text) then raise exception 'REPORT_TARGET_NOT_AVAILABLE' using errcode = 'P0002'; end if;
  if (select count(*) from public.content_reports r where r.reporter_id=auth.uid() and r.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'REPORT_DAILY_LIMIT_REACHED' using errcode = 'P0001';
  end if;
  insert into public.content_reports(reporter_id,target_user_id,reason,details)
  values(auth.uid(),_target_user_id,_reason,trim(coalesce(_details,'')))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.admin_get_content_reports(_limit integer default 100)
returns table(id uuid, reporter_id uuid, target_user_id uuid, target_name text, reason text, details text, status text, created_at timestamptz, reviewed_at timestamptz, admin_note text)
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('moderate_content') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501'; end if;
  if _limit < 1 or _limit > 200 then raise exception 'INVALID_PAGE_SIZE' using errcode = '22023'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,metadata)
  values(auth.uid(),'content_reports_viewed','content_reports',jsonb_build_object('limit',_limit));
  return query
  select r.id,r.reporter_id,r.target_user_id,p.full_name,r.reason,r.details,r.status,r.created_at,r.reviewed_at,r.admin_note
  from public.content_reports r left join public.profiles p on p.id=r.target_user_id
  order by case r.status when 'open' then 0 when 'reviewing' then 1 else 2 end, r.created_at desc
  limit _limit;
end;
$$;

create or replace function public.admin_update_content_report(_report_id uuid,_status text,_admin_note text default null)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('moderate_content') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501'; end if;
  if _status not in ('open','reviewing','resolved','dismissed') then raise exception 'INVALID_REPORT_STATUS' using errcode = '22023'; end if;
  if char_length(coalesce(_admin_note,'')) > 1000 then raise exception 'ADMIN_NOTE_TOO_LONG' using errcode = '22023'; end if;
  update public.content_reports
  set status=_status, reviewed_at=case when _status in ('resolved','dismissed') then now() else null end,
      reviewed_by=auth.uid(), admin_note=nullif(trim(coalesce(_admin_note,'')),'')
  where id=_report_id;
  if not found then raise exception 'REPORT_NOT_FOUND' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'content_report_updated','content_reports',_report_id::text,jsonb_build_object('status',_status));
end;
$$;

revoke all on function public.submit_content_report(uuid,text,text) from public, anon;
revoke all on function public.admin_get_content_reports(integer) from public, anon;
revoke all on function public.admin_update_content_report(uuid,text,text) from public, anon;
grant execute on function public.submit_content_report(uuid,text,text) to authenticated;
grant execute on function public.admin_get_content_reports(integer) to authenticated;
grant execute on function public.admin_update_content_report(uuid,text,text) to authenticated;

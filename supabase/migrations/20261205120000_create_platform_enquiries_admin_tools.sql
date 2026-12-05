create table if not exists public.platform_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  topic text not null default 'general' check (topic in ('talent','brands_agencies','press_partnerships','general')),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  status text not null default 'new' check (status in ('new','in_progress','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);

alter table public.platform_enquiries enable row level security;
revoke all on public.platform_enquiries from anon, authenticated;
grant insert on public.platform_enquiries to anon, authenticated;
create policy "Anyone can submit a contact enquiry"
on public.platform_enquiries for insert to anon, authenticated
with check (
  status = 'new' and resolved_at is null and resolved_by is null
  and char_length(trim(name)) between 2 and 120
  and char_length(email) between 3 and 254
  and char_length(trim(message)) between 10 and 4000
);

create or replace function public.admin_get_enquiries(_limit integer default 100)
returns table(id uuid, name text, email text, topic text, message text, status text, created_at timestamptz, resolved_at timestamptz)
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_enquiries') then
    raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501';
  end if;
  if _limit < 1 or _limit > 200 then
    raise exception 'INVALID_PAGE_SIZE' using errcode = '22023';
  end if;
  insert into public.admin_audit_logs(admin_id, action, target_type, metadata)
  values(auth.uid(), 'enquiries_viewed', 'platform_enquiries', jsonb_build_object('limit', _limit));
  return query
  select e.id, e.name, e.email, e.topic, e.message, e.status, e.created_at, e.resolved_at
  from public.platform_enquiries e order by e.created_at desc limit _limit;
end;
$$;

create or replace function public.admin_update_enquiry_status(_enquiry_id uuid, _status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_enquiries') then
    raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501';
  end if;
  if _status not in ('new','in_progress','resolved') then
    raise exception 'INVALID_ENQUIRY_STATUS' using errcode = '22023';
  end if;
  update public.platform_enquiries
  set status = _status, updated_at = now(),
      resolved_at = case when _status = 'resolved' then now() else null end,
      resolved_by = case when _status = 'resolved' then auth.uid() else null end
  where id = _enquiry_id;
  if not found then raise exception 'ENQUIRY_NOT_FOUND' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(admin_id, action, target_type, target_id, metadata)
  values(auth.uid(), 'enquiry_status_updated', 'platform_enquiries', _enquiry_id::text, jsonb_build_object('status', _status));
end;
$$;

create or replace function public.admin_delete_enquiry(_enquiry_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_admin_permission('manage_enquiries') then
    raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode = '42501';
  end if;
  delete from public.platform_enquiries where id = _enquiry_id;
  if not found then raise exception 'ENQUIRY_NOT_FOUND' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(admin_id, action, target_type, target_id)
  values(auth.uid(), 'enquiry_deleted', 'platform_enquiries', _enquiry_id::text);
end;
$$;

revoke all on function public.admin_get_enquiries(integer) from public, anon;
revoke all on function public.admin_update_enquiry_status(uuid,text) from public, anon;
revoke all on function public.admin_delete_enquiry(uuid) from public, anon;
grant execute on function public.admin_get_enquiries(integer) to authenticated;
grant execute on function public.admin_update_enquiry_status(uuid,text) to authenticated;
grant execute on function public.admin_delete_enquiry(uuid) to authenticated;

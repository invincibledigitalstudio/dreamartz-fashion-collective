-- Grant all member categories a 24-hour provisional window while admin review is pending.
-- Public profile publishing remains approval-gated; the New Joinees RPC exposes only safe summary fields.

alter table public.profiles
  add column if not exists provisional_access_started_at timestamptz not null default now();

update public.profiles p
set provisional_access_started_at = p.created_at
where not exists (
  select 1 from public.admin_audit_logs a
  where a.action = 'member_account_resubmitted'
    and a.target_type = 'account'
    and a.target_id = p.id::text
);

create or replace function public.has_provisional_member_access(_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=public,auth
as $$
  select _user_id=auth.uid() and exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.approval_status='pending'
      and p.provisional_access_started_at<=now()
      and p.provisional_access_started_at>now()-interval '24 hours'
      and not exists(select 1 from public.admin_users a where a.user_id=p.id)
  );
$$;

create or replace function public.is_registered_member(_user_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id=_user_id and (
      p.approval_status='approved' or
      (p.approval_status='pending'
       and p.provisional_access_started_at<=now()
       and p.provisional_access_started_at>now()-interval '24 hours')
    )
  );
$$;

create or replace function public.can_use_model_services()
returns boolean language sql stable security definer set search_path=public,auth
as $$
  select exists (
    select 1 from public.profiles p join public.model_profiles m on m.id=p.id
    where p.id=auth.uid() and p.account_type='model'
      and (p.approval_status='approved' or
        (p.approval_status='pending'
         and p.provisional_access_started_at<=now()
         and p.provisional_access_started_at>now()-interval '24 hours'))
      and m.approval_status in ('pending','approved')
  );
$$;

create or replace function public.can_send_platform_messages()
returns boolean language sql stable security definer set search_path=public,auth
as $$
  select exists (
    select 1 from public.profiles p
    where p.id=auth.uid()
      and (p.approval_status='approved' or
        (p.approval_status='pending'
         and p.provisional_access_started_at<=now()
         and p.provisional_access_started_at>now()-interval '24 hours'))
      and not exists(select 1 from public.admin_users a where a.user_id=p.id)
  );
$$;

create or replace function public.get_new_joinees()
returns table(id uuid,full_name text,city text,country text,joined_at timestamptz,approval_status text)
language sql stable security definer set search_path=public
as $$
  select p.id,p.full_name,p.city,p.country,p.provisional_access_started_at,p.approval_status
  from public.profiles p join public.model_profiles m on m.id=p.id
  where p.account_type='model'
    and p.approval_status in ('pending','approved')
    and m.approval_status in ('pending','approved')
    and p.provisional_access_started_at>=now()-interval '30 days'
  order by p.provisional_access_started_at desc limit 12;
$$;

revoke all on function public.has_provisional_member_access(uuid) from public,anon;
grant execute on function public.has_provisional_member_access(uuid) to authenticated;
revoke all on function public.get_new_joinees() from public;
grant execute on function public.get_new_joinees() to anon,authenticated;

create or replace function public.resubmit_rejected_member_account(_user_id uuid,_token_id uuid)
returns void language plpgsql security definer set search_path=public,auth
as $$
declare r public.registration_tokens%rowtype;
declare p public.profiles%rowtype;
begin
  select * into p from public.profiles where id=_user_id for update;
  if not found or p.approval_status<>'rejected' then
    raise exception 'ACCOUNT_NOT_ELIGIBLE_FOR_RESUBMISSION' using errcode='P0001';
  end if;
  select * into r from public.registration_tokens
   where token_id=_token_id and lower(email)=(select lower(email) from auth.users where id=_user_id)
     and expires_at>now() for update;
  if not found then raise exception 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' using errcode='P0001'; end if;
  if p.account_type::text<>r.account_type::text then
    raise exception 'ACCOUNT_CATEGORY_CANNOT_BE_CHANGED' using errcode='P0001';
  end if;

  update public.profiles set full_name=r.full_name,city=r.city,state=r.state,country=r.country,
    approval_status='pending',provisional_access_started_at=now(),reviewed_at=null,
    reviewed_by=null,review_note=null,updated_at=now() where id=_user_id;

  if r.account_type in ('model','agency') then
    insert into public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
    values(_user_id,r.contact_phone,r.whatsapp_number,case when r.account_type='model' then r.birth_date else null end)
    on conflict(model_id) do update set contact_phone=excluded.contact_phone,
      whatsapp_number=excluded.whatsapp_number,birth_date=excluded.birth_date,updated_at=now();
  end if;

  if r.account_type='model' then
    insert into public.model_profiles(id,gender,birth_date,height_cm,show_height,bust_cm,chest_cm,waist_cm,hips_cm,
      clothing_size,hair_colour,eye_colour,experience_years,approval_status,is_public,reviewed_at,reviewed_by,review_note)
    values(_user_id,r.gender,r.birth_date,r.height_cm,false,r.bust_cm,r.chest_cm,r.waist_cm,r.hips_cm,
      r.clothing_size,r.hair_colour,r.eye_colour,coalesce(r.experience_years,0),'pending',false,null,null,null)
    on conflict(id) do update set gender=excluded.gender,birth_date=excluded.birth_date,
      height_cm=excluded.height_cm,bust_cm=excluded.bust_cm,chest_cm=excluded.chest_cm,
      waist_cm=excluded.waist_cm,hips_cm=excluded.hips_cm,clothing_size=excluded.clothing_size,
      hair_colour=excluded.hair_colour,eye_colour=excluded.eye_colour,
      experience_years=excluded.experience_years,approval_status='pending',is_public=false,
      reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now();
  end if;

  delete from public.registration_tokens where token_id=_token_id;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(null,'member_account_resubmitted','account',_user_id::text,
    jsonb_build_object('account_type',r.account_type::text,'previous_status','rejected'));
end;
$$;

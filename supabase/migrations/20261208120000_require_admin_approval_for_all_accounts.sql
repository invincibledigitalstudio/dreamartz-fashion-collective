-- All member account types require explicit administrator approval.
alter table public.profiles
  add column if not exists approval_status text not null default 'pending',
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text;
alter table public.profiles drop constraint if exists profiles_approval_status_check;
alter table public.profiles add constraint profiles_approval_status_check check (approval_status in ('pending','approved','rejected','changes_requested'));
alter table public.profiles drop constraint if exists profiles_review_note_check;
alter table public.profiles add constraint profiles_review_note_check check (review_note is null or char_length(review_note)<=1000);

update public.profiles p set approval_status =
  case when exists(select 1 from public.admin_users a where a.user_id=p.id) then 'approved'
       when p.account_type='model' then coalesce((select m.approval_status from public.model_profiles m where m.id=p.id),'pending')
       else p.approval_status end;

create or replace function public.prevent_member_approval_self_change()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
 if auth.uid()=old.id and (
  new.approval_status is distinct from old.approval_status or new.reviewed_at is distinct from old.reviewed_at
  or new.reviewed_by is distinct from old.reviewed_by or new.review_note is distinct from old.review_note
 ) then raise exception 'APPROVAL_FIELDS_ARE_ADMIN_ONLY' using errcode='42501'; end if;
 return new;
end; $$;
drop trigger if exists prevent_member_approval_self_change on public.profiles;
create trigger prevent_member_approval_self_change before update on public.profiles
for each row execute function public.prevent_member_approval_self_change();

create or replace function public.is_registered_member(_user_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=_user_id and approval_status='approved'); $$;

create or replace function public.can_use_model_services()
returns boolean language sql stable security definer set search_path=public,auth
as $$ select exists(select 1 from public.profiles p join public.model_profiles m on m.id=p.id
 where p.id=auth.uid() and p.account_type='model' and p.approval_status='approved' and m.approval_status='approved'); $$;

create or replace function public.can_send_platform_messages()
returns boolean language sql stable security definer set search_path=public,auth
as $$ select exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'
 and (p.account_type<>'model' or public.can_use_model_services())); $$;

create or replace function public.get_account_approval_queue()
returns table(user_id uuid,full_name text,email text,account_type text,city text,state text,country text,approval_status text,submitted_at timestamptz,review_note text)
language plpgsql stable security definer set search_path=public
as $$
begin
 if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
 return query select p.id,p.full_name,u.email,p.account_type::text,p.city,p.state,p.country,p.approval_status,p.created_at,p.review_note
 from public.profiles p join auth.users u on u.id=p.id
 where p.approval_status in ('pending','changes_requested') and p.account_type<>'model'
 and not exists(select 1 from public.admin_users a where a.user_id=p.id) order by p.created_at;
end; $$;

create or replace function public.get_pending_account_approval_count()
returns integer language plpgsql stable security definer set search_path=public
as $$
declare n integer;
begin
 if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
 select count(*)::integer into n from public.profiles p
 where p.approval_status in ('pending','changes_requested')
 and not exists(select 1 from public.admin_users a where a.user_id=p.id);
 return n;
end; $$;

create or replace function public.review_member_account(_user_id uuid,_decision text,_note text default null)
returns void language plpgsql security definer set search_path=public
as $$
declare v_type text;
begin
 if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
 if _decision not in ('approved','rejected','changes_requested') then raise exception 'INVALID_REVIEW_DECISION' using errcode='22023'; end if;
 if _note is not null and char_length(_note)>1000 then raise exception 'REVIEW_NOTE_TOO_LONG' using errcode='22023'; end if;
 select account_type::text into v_type from public.profiles where id=_user_id for update;
 if not found then raise exception 'ACCOUNT_NOT_FOUND' using errcode='P0002'; end if;
 if exists(select 1 from public.admin_users where user_id=_user_id) then raise exception 'ADMIN_ACCOUNT_CANNOT_BE_REVIEWED' using errcode='42501'; end if;
 update public.profiles set approval_status=_decision,reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(trim(_note),'') where id=_user_id;
 if v_type='model' then update public.model_profiles set approval_status=_decision,is_public=(_decision='approved'),
 reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(trim(_note),'') where id=_user_id; end if;
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 values(auth.uid(),'member_account_reviewed','account',_user_id::text,jsonb_build_object('decision',_decision,'account_type',v_type));
end; $$;

create or replace function public.review_model_profile(_model_id uuid,_decision text,_note text default null)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if not public.has_admin_permission('approve_models') then raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501'; end if;
 if _decision not in ('approved','rejected','changes_requested') then raise exception 'INVALID_REVIEW_DECISION' using errcode='22023'; end if;
 if _note is not null and char_length(_note)>1000 then raise exception 'REVIEW_NOTE_TOO_LONG' using errcode='22023'; end if;
 update public.model_profiles set approval_status=_decision,is_public=(_decision='approved'),reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(trim(_note),'') where id=_model_id;
 if not found then raise exception 'MODEL_PROFILE_NOT_FOUND' using errcode='P0002'; end if;
 update public.profiles set approval_status=_decision,reviewed_at=now(),reviewed_by=auth.uid(),review_note=nullif(trim(_note),'') where id=_model_id;
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata) values(auth.uid(),'model_profile_reviewed','model_profile',_model_id::text,jsonb_build_object('decision',_decision));
end; $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public,auth
as $$
declare meta jsonb:=coalesce(new.raw_user_meta_data,'{}'::jsonb); provider text:=coalesce(new.raw_app_meta_data->>'provider',''); supplied_token uuid; registration public.registration_tokens%rowtype;
begin
 if provider='google' and nullif(meta->>'registration_token','') is null then return new; end if;
 if nullif(meta->>'registration_token','') is null then raise exception 'SECURE_REGISTRATION_REQUIRED' using errcode='P0001'; end if;
 begin supplied_token:=(meta->>'registration_token')::uuid; exception when invalid_text_representation then raise exception 'INVALID_REGISTRATION_TOKEN' using errcode='P0001'; end;
 select * into registration from public.registration_tokens where token_id=supplied_token and lower(email)=lower(new.email) and expires_at>now() for update;
 if not found then raise exception 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' using errcode='P0001'; end if;
 if registration.account_type='model' and (registration.birth_date is null or registration.birth_date>=current_date or registration.birth_date>(current_date-interval '18 years')::date) then raise exception 'MODEL_MUST_BE_AT_LEAST_18' using errcode='22023'; end if;
 insert into public.profiles(id,full_name,account_type,city,state,country,approval_status) values(new.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country,'pending');
 if registration.account_type in ('model','agency') then insert into public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date) values(new.id,registration.contact_phone,registration.whatsapp_number,case when registration.account_type='model' then registration.birth_date else null end); end if;
 if registration.account_type='model' then insert into public.model_profiles(id,gender,height_cm,show_height,bust_cm,chest_cm,waist_cm,hips_cm,clothing_size,hair_colour,eye_colour,experience_years)
 values(new.id,registration.gender,registration.height_cm,false,registration.bust_cm,registration.chest_cm,registration.waist_cm,registration.hips_cm,registration.clothing_size,registration.hair_colour,registration.eye_colour,coalesce(registration.experience_years,0)) on conflict(id) do nothing; end if;
 delete from public.registration_tokens where token_id=supplied_token; return new;
end; $$;

grant execute on function public.get_account_approval_queue() to authenticated;
grant execute on function public.get_pending_account_approval_count() to authenticated;
grant execute on function public.review_member_account(uuid,text,text) to authenticated;

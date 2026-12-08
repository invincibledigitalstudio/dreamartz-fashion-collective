-- Allow rejected accounts to resubmit with the same email identity.
-- The Edge Function calls this with the service-role key only.
create or replace function public.resubmit_rejected_member_account(_user_id uuid, _token_id uuid)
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
 approval_status='pending',reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now() where id=_user_id;
 if r.account_type in ('model','agency') then
   insert into public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
   values(_user_id,r.contact_phone,r.whatsapp_number,case when r.account_type='model' then r.birth_date else null end)
   on conflict(model_id) do update set contact_phone=excluded.contact_phone,whatsapp_number=excluded.whatsapp_number,
   birth_date=excluded.birth_date,updated_at=now();
 end if;
 if r.account_type='model' then
   insert into public.model_profiles(id,gender,birth_date,height_cm,show_height,bust_cm,chest_cm,waist_cm,hips_cm,
    clothing_size,hair_colour,eye_colour,experience_years,approval_status,is_public,reviewed_at,reviewed_by,review_note)
   values(_user_id,r.gender,r.birth_date,r.height_cm,false,r.bust_cm,r.chest_cm,r.waist_cm,r.hips_cm,
    r.clothing_size,r.hair_colour,r.eye_colour,coalesce(r.experience_years,0),'pending',false,null,null,null)
   on conflict(id) do update set gender=excluded.gender,birth_date=excluded.birth_date,height_cm=excluded.height_cm,
    bust_cm=excluded.bust_cm,chest_cm=excluded.chest_cm,waist_cm=excluded.waist_cm,hips_cm=excluded.hips_cm,
    clothing_size=excluded.clothing_size,hair_colour=excluded.hair_colour,eye_colour=excluded.eye_colour,
    experience_years=excluded.experience_years,approval_status='pending',is_public=false,
    reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now();
 end if;
 delete from public.registration_tokens where token_id=_token_id;
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 values(null,'member_account_resubmitted','account',_user_id::text,
 jsonb_build_object('account_type',r.account_type::text,'previous_status','rejected'));
end; $$;
revoke all on function public.resubmit_rejected_member_account(uuid,uuid) from public,anon,authenticated;
grant execute on function public.resubmit_rejected_member_account(uuid,uuid) to service_role;

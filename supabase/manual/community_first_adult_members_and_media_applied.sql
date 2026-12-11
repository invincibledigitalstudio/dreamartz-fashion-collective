-- Applied directly to Supabase project slpuvvtxdudfacqlnthy on 2026-12-11.
-- Adult member accounts and adult image uploads are community-first.
-- Child artist photos/profiles and editorial videos remain moderated.

create or replace function public.guard_model_approval_fields()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is null or not public.has_admin_permission('approve_models') then
      new.is_public:=true; new.approval_status:='approved';
      new.reviewed_at:=null; new.reviewed_by:=null; new.review_note:=null;
    end if;
    return new;
  end if;
  if auth.uid() is null then return new; end if;
  if (old.approval_status is distinct from new.approval_status
      or old.reviewed_at is distinct from new.reviewed_at
      or old.reviewed_by is distinct from new.reviewed_by
      or old.review_note is distinct from new.review_note)
      and not public.has_admin_permission('approve_models') then
    raise exception 'MODEL_APPROVAL_REQUIRES_ADMIN' using errcode='42501';
  end if;
  if new.is_public and new.approval_status<>'approved' then
    raise exception 'MODEL_APPROVAL_REQUIRED' using errcode='42501';
  end if;
  return new;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare
  meta jsonb:=coalesce(new.raw_user_meta_data,'{}'::jsonb);
  provider text:=coalesce(new.raw_app_meta_data->>'provider','');
  supplied_token uuid;
  registration public.registration_tokens%rowtype;
begin
  if provider='google' and nullif(meta->>'registration_token','') is null then return new; end if;
  if nullif(meta->>'registration_token','') is null then raise exception 'SECURE_REGISTRATION_REQUIRED' using errcode='P0001'; end if;
  begin supplied_token:=(meta->>'registration_token')::uuid;
  exception when invalid_text_representation then raise exception 'INVALID_REGISTRATION_TOKEN' using errcode='P0001'; end;
  select * into registration from public.registration_tokens
    where token_id=supplied_token and lower(email)=lower(new.email) and expires_at>now() for update;
  if not found then raise exception 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' using errcode='P0001'; end if;
  if registration.account_type='model' and (registration.birth_date is null or registration.birth_date>=current_date
      or registration.birth_date>(current_date-interval '18 years')::date) then
    raise exception 'MODEL_MUST_BE_AT_LEAST_18' using errcode='22023';
  end if;
  insert into public.profiles(id,full_name,account_type,city,state,country,approval_status)
    values(new.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country,'approved');
  if registration.account_type in ('model','agency') then
    insert into public.model_private_contacts(model_id,contact_phone,whatsapp_number,birth_date)
      values(new.id,registration.contact_phone,registration.whatsapp_number,
        case when registration.account_type='model' then registration.birth_date else null end);
  end if;
  if registration.account_type='model' then
    insert into public.model_profiles(id,gender,height_cm,show_height,bust_cm,chest_cm,waist_cm,hips_cm,
      clothing_size,hair_colour,eye_colour,experience_years)
    values(new.id,registration.gender,registration.height_cm,false,registration.bust_cm,registration.chest_cm,
      registration.waist_cm,registration.hips_cm,registration.clothing_size,registration.hair_colour,
      registration.eye_colour,coalesce(registration.experience_years,0)) on conflict(id) do nothing;
  end if;
  delete from public.registration_tokens where token_id=supplied_token;
  return new;
end $$;

alter table public.model_photos alter column moderation_status set default 'approved';
drop trigger if exists model_photo_pending_guard on public.model_photos;

create or replace function public.capture_model_photo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_owner_type text;
begin
  if tg_op='UPDATE' and public.is_platform_admin() then
    update public.platform_media set caption=new.caption,updated_at=now()
      where owner_id=new.model_id and storage_path=new.storage_path;
    return new;
  end if;
  select p.account_type::text into v_owner_type from public.profiles p where p.id=new.model_id;
  if tg_op='UPDATE' and old.storage_path is distinct from new.storage_path then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now()
      where storage_path=old.storage_path and owner_id=new.model_id;
  end if;
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,caption,mime_type,file_size_bytes,policy_acknowledged,moderation_status)
  values(new.model_id,coalesce(v_owner_type,'model'),'profile_gallery','image','model-photos',new.storage_path,new.caption,
    case when lower(new.storage_path) like '%.png' then 'image/png' when lower(new.storage_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true,'approved')
  on conflict(storage_path) do update set caption=excluded.caption,updated_at=now()
    where public.platform_media.moderation_status not in ('blocked','removed','rejected');
  return new;
end $$;

create or replace function public.capture_model_avatar_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.avatar_path is distinct from new.avatar_path and old.avatar_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now()
      where owner_id=new.id and storage_path=old.avatar_path;
  end if;
  if tg_op='UPDATE' and old.avatar_thumb_path is distinct from new.avatar_thumb_path and old.avatar_thumb_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now()
      where owner_id=new.id and storage_path=old.avatar_thumb_path;
  end if;
  if new.avatar_path is not null and (tg_op='INSERT' or new.avatar_path is distinct from old.avatar_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged,moderation_status)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_path,
      case when lower(new.avatar_path) like '%.png' then 'image/png' when lower(new.avatar_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true,'approved')
    on conflict(storage_path) do update set updated_at=now()
      where public.platform_media.moderation_status not in ('blocked','removed','rejected');
  end if;
  if new.avatar_thumb_path is not null and (tg_op='INSERT' or new.avatar_thumb_path is distinct from old.avatar_thumb_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged,moderation_status)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_thumb_path,
      case when lower(new.avatar_thumb_path) like '%.png' then 'image/png' when lower(new.avatar_thumb_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true,'approved')
    on conflict(storage_path) do update set updated_at=now()
      where public.platform_media.moderation_status not in ('blocked','removed','rejected');
  end if;
  return new;
end $$;

create or replace function public.capture_agency_logo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.agency_logo_path is distinct from new.agency_logo_path and old.agency_logo_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now()
      where owner_id=new.id and storage_path=old.agency_logo_path;
  end if;
  if new.agency_logo_path is not null and (tg_op='INSERT' or new.agency_logo_path is distinct from old.agency_logo_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged,moderation_status)
    values(new.id,'agency','agency_logo','image','agency-logos',new.agency_logo_path,
      case when lower(new.agency_logo_path) like '%.png' then 'image/png' when lower(new.agency_logo_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true,'approved')
    on conflict(storage_path) do update set updated_at=now()
      where public.platform_media.moderation_status not in ('blocked','removed','rejected');
  end if;
  return new;
end $$;

create or replace function public.register_platform_media(
  _media_scope text,_media_type text,_bucket_id text,_storage_path text,_mime_type text,
  _file_size_bytes bigint,_caption text default '',_subject_id uuid default null,
  _guardian_consent boolean default false,_policy_acknowledged boolean default false
) returns uuid language plpgsql security definer set search_path=public,storage as $$
declare v_account_type text; v_id uuid; v_status text;
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
  select p.account_type::text into v_account_type from public.profiles p where p.id=auth.uid();
  if v_account_type is null then raise exception 'MEMBER_PROFILE_REQUIRED' using errcode='42501'; end if;
  if v_account_type not in ('model','agency','photographer','makeup_artist','stylist','brand','guardian') then raise exception 'ACCOUNT_CATEGORY_NOT_ALLOWED' using errcode='42501'; end if;
  if not public.can_use_member_features(auth.uid()) then raise exception 'MEMBER_FEATURES_NOT_AVAILABLE' using errcode='42501'; end if;
  if _policy_acknowledged is distinct from true then raise exception 'CONTENT_POLICY_ACCEPTANCE_REQUIRED' using errcode='22023'; end if;
  if _media_scope not in ('profile_avatar','profile_gallery','agency_logo','portfolio','editorial_video','child_artist_photo','other') then raise exception 'INVALID_MEDIA_SCOPE' using errcode='22023'; end if;
  if _media_type not in ('image','video') or _file_size_bytes<=0 or _file_size_bytes>104857600 then raise exception 'INVALID_MEDIA_FILE' using errcode='22023'; end if;
  if _storage_path is null or (storage.foldername(_storage_path))[1] is distinct from auth.uid()::text then raise exception 'INVALID_MEDIA_PATH' using errcode='42501'; end if;
  if _media_scope='editorial_video' and (_media_type<>'video' or _bucket_id<>'platform-media' or _mime_type not in ('video/mp4','video/webm')) then raise exception 'INVALID_EDITORIAL_VIDEO' using errcode='22023'; end if;
  if _media_scope='child_artist_photo' then
    if v_account_type<>'guardian' or _media_type<>'image' or _subject_id is null or _guardian_consent is distinct from true
      or not exists(select 1 from public.child_artist_profiles c where c.id=_subject_id and c.guardian_id=auth.uid() and c.guardian_consent=true) then raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode='42501'; end if;
  elsif v_account_type='guardian' then raise exception 'GUARDIAN_UPLOAD_SCOPE_RESTRICTED' using errcode='42501';
  end if;
  if _media_scope<>'editorial_video' and _media_type<>'image' then raise exception 'VIDEO_UPLOADS_ONLY_ALLOWED_IN_EDITORIAL' using errcode='22023'; end if;
  if _mime_type not in ('image/jpeg','image/png','image/webp','video/mp4','video/webm') then raise exception 'UNSUPPORTED_MEDIA_TYPE' using errcode='22023'; end if;
  if _bucket_id not in ('platform-media','model-photos','agency-logos') then raise exception 'INVALID_MEDIA_BUCKET' using errcode='22023'; end if;
  v_status:=case when _media_scope in ('child_artist_photo','editorial_video') then 'pending' else 'approved' end;
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,subject_id,caption,mime_type,file_size_bytes,guardian_consent,policy_acknowledged,moderation_status)
  values(auth.uid(),v_account_type,_media_scope,_media_type,_bucket_id,_storage_path,_subject_id,coalesce(_caption,''),_mime_type,_file_size_bytes,_guardian_consent,true,v_status)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) from public,anon;
grant execute on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) to authenticated;

drop policy if exists "Platform media owner upload" on storage.objects;
create policy "Platform media owner upload" on storage.objects for insert to authenticated
with check (
  bucket_id='platform-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.platform_media m where m.owner_id=auth.uid() and m.bucket_id='platform-media'
    and m.storage_path=name and m.moderation_status in ('pending','approved')
    and (m.moderation_status='pending' or m.media_scope not in ('child_artist_photo','editorial_video')))
);

update public.model_photos set moderation_status='approved' where moderation_status='pending';
update public.platform_media set moderation_status='approved',reviewed_by=null,reviewed_at=null,moderation_note=null,updated_at=now()
where moderation_status='pending' and media_scope not in ('child_artist_photo','editorial_video');

update public.model_profiles set approval_status='approved',
  is_public=case when approval_status in ('pending','changes_requested') then true else is_public end,
  reviewed_at=null,reviewed_by=null,review_note=null
where approval_status in ('pending','changes_requested');

update public.profiles p set approval_status='approved',reviewed_at=null,reviewed_by=null,review_note=null
where p.approval_status in ('pending','changes_requested')
  and not exists(select 1 from public.admin_users a where a.user_id=p.id);

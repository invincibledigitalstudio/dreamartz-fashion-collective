-- Allow parents and legal guardians to use their regular DreamArtz member account
-- for child artist management. Legacy guardian-only accounts remain supported.

drop policy if exists "Guardians can view their own child artist profiles" on public.child_artist_profiles;
drop policy if exists "Guardians can create child artist profiles" on public.child_artist_profiles;
drop policy if exists "Guardians can update their own child artist profiles" on public.child_artist_profiles;
drop policy if exists "Guardians can delete their own child artist profiles" on public.child_artist_profiles;

create policy "Members can view child profiles they manage"
on public.child_artist_profiles for select to authenticated
using (
  guardian_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type is not null)
);

create policy "Members can create child profiles with guardian consent"
on public.child_artist_profiles for insert to authenticated
with check (
  guardian_id = (select auth.uid())
  and public.can_use_member_features((select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type is not null)
  and approval_status = 'pending'
  and is_public = false
  and guardian_consent = true
);

create policy "Members can update child profiles they manage"
on public.child_artist_profiles for update to authenticated
using (
  guardian_id = (select auth.uid())
  and public.can_use_member_features((select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type is not null)
)
with check (
  guardian_id = (select auth.uid())
  and public.can_use_member_features((select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type is not null)
);

create policy "Members can delete child profiles they manage"
on public.child_artist_profiles for delete to authenticated
using (
  guardian_id = (select auth.uid())
  and public.can_use_member_features((select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_type is not null)
);

create or replace function public.guard_child_artist_profile()
returns trigger language plpgsql security definer set search_path = public as $$
declare admin_review boolean := public.has_admin_permission('approve_models');
begin
  if new.birth_date >= current_date then raise exception 'CHILD_BIRTH_DATE_INVALID' using errcode = '22023'; end if;
  if new.birth_date <= (current_date - interval '18 years')::date then raise exception 'CHILD_ARTIST_MUST_BE_UNDER_18' using errcode = '22023'; end if;

  if tg_op = 'INSERT' then
    if not admin_review then
      if new.guardian_id <> auth.uid() or not exists (
        select 1 from public.profiles p where p.id = auth.uid() and p.account_type is not null
      ) then
        raise exception 'MEMBER_ACCOUNT_REQUIRED' using errcode = '42501';
      end if;
      if new.guardian_consent is not true then
        raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode = '42501';
      end if;
      new.approval_status := 'pending'; new.is_public := false;
      new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
    end if;
  else
    if not admin_review then
      if new.guardian_id <> old.guardian_id or new.guardian_id <> auth.uid() then
        raise exception 'GUARDIAN_OWNERSHIP_IMMUTABLE' using errcode = '42501';
      end if;
      if new.guardian_consent is not true then
        raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode = '42501';
      end if;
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

create or replace function public.register_platform_media(
  _media_scope text, _media_type text, _bucket_id text, _storage_path text,
  _mime_type text, _file_size_bytes bigint, _caption text default '',
  _subject_id uuid default null, _guardian_consent boolean default false,
  _policy_acknowledged boolean default false
)
returns uuid language plpgsql security definer set search_path = public, storage as $$
declare v_account_type text; v_id uuid; v_status text;
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
  select p.account_type::text into v_account_type from public.profiles p where p.id=auth.uid();
  if v_account_type is null then raise exception 'MEMBER_PROFILE_REQUIRED' using errcode='42501'; end if;
  if v_account_type not in ('model','agency','photographer','makeup_artist','stylist','brand','guardian') then
    raise exception 'ACCOUNT_CATEGORY_NOT_ALLOWED' using errcode='42501';
  end if;
  if not public.can_use_member_features(auth.uid()) then raise exception 'MEMBER_FEATURES_NOT_AVAILABLE' using errcode='42501'; end if;
  if _policy_acknowledged is distinct from true then raise exception 'CONTENT_POLICY_ACCEPTANCE_REQUIRED' using errcode='22023'; end if;
  if _media_scope not in ('profile_avatar','profile_gallery','agency_logo','portfolio','editorial_video','child_artist_photo','other') then raise exception 'INVALID_MEDIA_SCOPE' using errcode='22023'; end if;
  if _media_type not in ('image','video') or _file_size_bytes<=0 or _file_size_bytes>104857600 then raise exception 'INVALID_MEDIA_FILE' using errcode='22023'; end if;
  if _storage_path is null or (storage.foldername(_storage_path))[1] is distinct from auth.uid()::text then raise exception 'INVALID_MEDIA_PATH' using errcode='42501'; end if;
  if _media_scope='editorial_video' and (_media_type<>'video' or _bucket_id<>'platform-media' or _mime_type not in ('video/mp4','video/webm')) then raise exception 'INVALID_EDITORIAL_VIDEO' using errcode='22023'; end if;
  if _media_scope='child_artist_photo' then
    if _media_type<>'image' or _subject_id is null or _guardian_consent is distinct from true
      or not exists(select 1 from public.child_artist_profiles c where c.id=_subject_id and c.guardian_id=auth.uid() and c.guardian_consent=true) then
      raise exception 'GUARDIAN_CONSENT_REQUIRED' using errcode='42501';
    end if;
  elsif v_account_type='guardian' then
    raise exception 'GUARDIAN_UPLOAD_SCOPE_RESTRICTED' using errcode='42501';
  end if;
  if _media_scope<>'editorial_video' and _media_type<>'image' then raise exception 'VIDEO_UPLOADS_ONLY_ALLOWED_IN_EDITORIAL' using errcode='22023'; end if;
  if _mime_type not in ('image/jpeg','image/png','image/webp','video/mp4','video/webm') then raise exception 'UNSUPPORTED_MEDIA_TYPE' using errcode='22023'; end if;
  if _bucket_id not in ('platform-media','model-photos','agency-logos') then raise exception 'INVALID_MEDIA_BUCKET' using errcode='22023'; end if;
  v_status := case when _media_scope in ('child_artist_photo','editorial_video') then 'pending' else 'approved' end;
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,subject_id,caption,mime_type,file_size_bytes,guardian_consent,policy_acknowledged,moderation_status)
  values(auth.uid(),v_account_type,_media_scope,_media_type,_bucket_id,_storage_path,_subject_id,coalesce(_caption,''),_mime_type,_file_size_bytes,_guardian_consent,true,v_status)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) from public;
grant execute on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) to authenticated;

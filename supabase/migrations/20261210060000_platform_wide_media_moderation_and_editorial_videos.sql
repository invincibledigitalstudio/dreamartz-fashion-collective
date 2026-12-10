-- Applied directly to Supabase project slpuvvtxdudfacqlnthy on 2026-12-10.
-- Platform-wide media quarantine, Editorial video publishing and Super Admin moderation.
-- All uploads are private until approved. The platform prohibits nudity, pornography,
-- sexually explicit material and exploitative content across all six professional categories.

create table public.platform_media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  account_type text not null check (account_type in ('model','agency','photographer','makeup_artist','stylist','brand','guardian')),
  media_scope text not null check (media_scope in ('profile_avatar','profile_gallery','agency_logo','portfolio','editorial_video','child_artist_photo','other')),
  media_type text not null check (media_type in ('image','video')),
  bucket_id text not null,
  storage_path text not null unique,
  subject_id uuid,
  caption text not null default '' check (char_length(caption) <= 1200),
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  guardian_consent boolean not null default false,
  policy_acknowledged boolean not null default false,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected','removed','blocked')),
  moderation_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_media_policy_ack check (policy_acknowledged = true),
  constraint platform_media_mime check (
    (media_type='image' and mime_type in ('image/jpeg','image/png','image/webp'))
    or (media_type='video' and mime_type in ('video/mp4','video/webm'))
  ),
  constraint platform_media_bucket check (
    (media_scope='editorial_video' and media_type='video' and bucket_id='platform-media')
    or (media_scope<>'editorial_video' and bucket_id in ('platform-media','model-photos','agency-logos'))
  )
);
create index platform_media_review_queue_idx on public.platform_media(moderation_status,created_at desc);
create index platform_media_owner_idx on public.platform_media(owner_id,created_at desc);
create index platform_media_public_feed_idx on public.platform_media(media_scope,moderation_status,created_at desc);
alter table public.platform_media enable row level security;
revoke all on public.platform_media from anon,authenticated;
grant select on public.platform_media to anon,authenticated;
create policy "Owners and Super Admin can view media records" on public.platform_media
for select to authenticated using (owner_id=(select auth.uid()) or public.is_super_admin());
create policy "Public can read approved public media metadata" on public.platform_media
for select to anon,authenticated using (
  moderation_status='approved' and (
    (media_scope='child_artist_photo' and exists(
      select 1 from public.child_artist_profiles c where c.id=subject_id and c.is_public=true
        and c.approval_status='approved' and c.guardian_consent=true
        and c.birth_date > (current_date - interval '18 years')::date
    ))
    or (media_scope<>'child_artist_photo' and exists(
      select 1 from public.profiles p where p.id=owner_id and p.approval_status='approved'
    ))
  )
);

alter table public.model_photos
  add column moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected','removed','blocked')),
  add column moderated_at timestamptz,
  add column moderated_by uuid references auth.users(id) on delete set null;
drop policy "Approved public model photos are viewable" on public.model_photos;
create policy "Owners and approved public model photos are viewable" on public.model_photos
for select to anon,authenticated using (auth.uid()=model_id or (moderation_status='approved' and public.is_public_model(model_id::text)));

create or replace function public.keep_model_photo_pending()
returns trigger language plpgsql set search_path=public as $$
begin
  if not public.is_super_admin() then
    new.moderation_status:='pending'; new.moderated_at:=null; new.moderated_by:=null;
  end if;
  return new;
end $$;
create trigger model_photo_pending_guard before insert or update on public.model_photos
for each row execute function public.keep_model_photo_pending();

create or replace function public.capture_model_photo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_owner_type text;
begin
  select p.account_type::text into v_owner_type from public.profiles p where p.id=new.model_id;
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,caption,mime_type,file_size_bytes,policy_acknowledged)
  values(new.model_id,coalesce(v_owner_type,'model'),'profile_gallery','image','model-photos',new.storage_path,new.caption,
    case when lower(new.storage_path) like '%.png' then 'image/png' when lower(new.storage_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
  on conflict(storage_path) do nothing;
  return new;
end $$;
create trigger model_photo_media_moderation after insert on public.model_photos
for each row execute function public.capture_model_photo_for_moderation();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('platform-media','platform-media',false,104857600,array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=104857600,allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm'];

create policy "Platform media owner upload" on storage.objects for insert to authenticated
with check (bucket_id='platform-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.platform_media m where m.owner_id=auth.uid() and m.bucket_id='platform-media' and m.storage_path=name and m.moderation_status='pending'));
create policy "Platform media private read" on storage.objects for select to anon,authenticated
using (bucket_id='platform-media' and (
  (select auth.uid())::text=(storage.foldername(name))[1] or public.is_super_admin()
  or exists(select 1 from public.platform_media m where m.bucket_id='platform-media' and m.storage_path=name and m.moderation_status='approved'
    and ((m.media_scope='child_artist_photo' and exists(select 1 from public.child_artist_profiles c where c.id=m.subject_id and c.is_public=true
      and c.approval_status='approved' and c.guardian_consent=true and c.birth_date > (current_date - interval '18 years')::date))
    or (m.media_scope<>'child_artist_photo' and exists(select 1 from public.profiles p where p.id=m.owner_id and p.approval_status='approved'))))
));
create policy "Platform media owner delete pending" on storage.objects for delete to authenticated
using (bucket_id='platform-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.platform_media m where m.owner_id=auth.uid() and m.storage_path=name and m.moderation_status in ('pending','rejected')));

drop policy "Model media follow approved profile visibility" on storage.objects;
create policy "Model media owner admin or approved asset" on storage.objects for select to anon,authenticated
using (bucket_id='model-photos' and (
  (storage.foldername(name))[1]=(select auth.uid())::text or public.is_super_admin()
  or exists(select 1 from public.model_photos mp where mp.moderation_status='approved' and (mp.storage_path=name or mp.thumb_path=name) and public.is_public_model(mp.model_id::text))
  or exists(select 1 from public.platform_media pm where pm.storage_path=name and pm.moderation_status='approved' and pm.media_scope='profile_avatar'
    and exists(select 1 from public.profiles p where p.id=pm.owner_id and p.approval_status='approved'))
));

create or replace function public.capture_model_avatar_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.avatar_path is not null and (tg_op='INSERT' or new.avatar_path is distinct from old.avatar_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_path,
      case when lower(new.avatar_path) like '%.png' then 'image/png' when lower(new.avatar_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do nothing;
  end if;
  if new.avatar_thumb_path is not null and (tg_op='INSERT' or new.avatar_thumb_path is distinct from old.avatar_thumb_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_thumb_path,
      case when lower(new.avatar_thumb_path) like '%.png' then 'image/png' when lower(new.avatar_thumb_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do nothing;
  end if;
  return new;
end $$;
create trigger model_avatar_media_moderation after insert or update of avatar_path,avatar_thumb_path on public.model_profiles
for each row execute function public.capture_model_avatar_for_moderation();

create or replace function public.capture_agency_logo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.agency_logo_path is not null and (tg_op='INSERT' or new.agency_logo_path is distinct from old.agency_logo_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'agency','agency_logo','image','agency-logos',new.agency_logo_path,
      case when lower(new.agency_logo_path) like '%.png' then 'image/png' when lower(new.agency_logo_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do nothing;
  end if;
  return new;
end $$;
create trigger agency_logo_media_moderation after insert or update of agency_logo_path on public.profiles
for each row execute function public.capture_agency_logo_for_moderation();

drop policy "Agency users can read own logo" on storage.objects;
create policy "Agency logo owner admin or approved asset" on storage.objects for select to anon,authenticated
using (bucket_id='agency-logos' and (
  (storage.foldername(name))[1]=(select auth.uid())::text or public.is_super_admin()
  or exists(select 1 from public.platform_media m join public.profiles p on p.id=m.owner_id
    where m.bucket_id='agency-logos' and m.storage_path=name and m.moderation_status='approved' and p.approval_status='approved')
));

create or replace function public.register_platform_media(
  _media_scope text,_media_type text,_bucket_id text,_storage_path text,_mime_type text,
  _file_size_bytes bigint,_caption text default '',_subject_id uuid default null,
  _guardian_consent boolean default false,_policy_acknowledged boolean default false
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_account_type text; v_id uuid;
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
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,subject_id,caption,mime_type,file_size_bytes,guardian_consent,policy_acknowledged)
  values(auth.uid(),v_account_type,_media_scope,_media_type,_bucket_id,_storage_path,_subject_id,coalesce(_caption,''),_mime_type,_file_size_bytes,_guardian_consent,true)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) from public,anon;
grant execute on function public.register_platform_media(text,text,text,text,text,bigint,text,uuid,boolean,boolean) to authenticated;

create or replace function public.admin_get_media_moderation_queue(_limit integer default 100)
returns table(id uuid,owner_id uuid,owner_name text,account_type text,media_scope text,media_type text,bucket_id text,storage_path text,subject_id uuid,caption text,mime_type text,file_size_bytes bigint,guardian_consent boolean,moderation_status text,created_at timestamptz)
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_super_admin() then raise exception 'SUPER_ADMIN_REQUIRED' using errcode='42501'; end if;
  if _limit<1 or _limit>200 then raise exception 'INVALID_PAGE_SIZE' using errcode='22023'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,metadata) values(auth.uid(),'media_moderation_queue_viewed','platform_media',jsonb_build_object('limit',_limit));
  return query select m.id,m.owner_id,p.full_name,m.account_type,m.media_scope,m.media_type,m.bucket_id,m.storage_path,m.subject_id,m.caption,m.mime_type,m.file_size_bytes,m.guardian_consent,m.moderation_status,m.created_at
    from public.platform_media m join public.profiles p on p.id=m.owner_id where m.moderation_status in ('pending','rejected') order by m.created_at asc limit _limit;
end $$;
revoke all on function public.admin_get_media_moderation_queue(integer) from public,anon;
grant execute on function public.admin_get_media_moderation_queue(integer) to authenticated;

create or replace function public.admin_review_platform_media(_media_id uuid,_decision text,_note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare v_media public.platform_media%rowtype;
begin
  if not public.is_super_admin() then raise exception 'SUPER_ADMIN_REQUIRED' using errcode='42501'; end if;
  if _decision not in ('approved','rejected','removed','blocked') then raise exception 'INVALID_MEDIA_DECISION' using errcode='22023'; end if;
  if char_length(coalesce(_note,''))>1000 then raise exception 'MODERATION_NOTE_TOO_LONG' using errcode='22023'; end if;
  select * into v_media from public.platform_media where id=_media_id for update;
  if not found then raise exception 'MEDIA_NOT_FOUND' using errcode='P0002'; end if;
  if v_media.media_scope='child_artist_photo' and _decision='approved' and (
    v_media.guardian_consent is not true or not exists(select 1 from public.child_artist_profiles c where c.id=v_media.subject_id and c.guardian_id=v_media.owner_id
      and c.guardian_consent=true and c.approval_status='approved' and c.is_public=true and c.birth_date > (current_date - interval '18 years')::date)
  ) then raise exception 'CHILD_PROFILE_AND_GUARDIAN_APPROVAL_REQUIRED' using errcode='42501'; end if;
  update public.platform_media set moderation_status=_decision,moderation_note=nullif(trim(coalesce(_note,'')),''),
    reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=_media_id;
  if v_media.media_scope='profile_gallery' then update public.model_photos set moderation_status=_decision,moderated_by=auth.uid(),moderated_at=now()
    where model_id=v_media.owner_id and storage_path=v_media.storage_path; end if;
  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'platform_media_reviewed','platform_media',_media_id::text,jsonb_build_object('decision',_decision,'scope',v_media.media_scope,'owner_id',v_media.owner_id));
end $$;
revoke all on function public.admin_review_platform_media(uuid,text,text) from public,anon;
grant execute on function public.admin_review_platform_media(uuid,text,text) to authenticated;

create or replace function public.get_public_editorial_videos(_limit integer default 30,_before timestamptz default null)
returns table(id uuid,owner_id uuid,creator_name text,account_type text,caption text,storage_path text,created_at timestamptz)
language sql stable security definer set search_path=public as $$
  select m.id,m.owner_id,p.full_name,m.account_type,m.caption,m.storage_path,m.created_at from public.platform_media m
  join public.profiles p on p.id=m.owner_id where m.media_scope='editorial_video' and m.media_type='video'
    and m.moderation_status='approved' and p.approval_status='approved' and (_before is null or m.created_at<_before)
  order by m.created_at desc limit least(greatest(_limit,1),30);
$$;
revoke all on function public.get_public_editorial_videos(integer,timestamptz) from public;
grant execute on function public.get_public_editorial_videos(integer,timestamptz) to anon,authenticated;

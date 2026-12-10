-- Applied directly to Supabase project slpuvvtxdudfacqlnthy on 2026-12-10.
-- Re-review updated model photos and retire replaced avatar/logo paths.
-- Require an approved professional account before submitting Editorial videos.

create or replace function public.capture_model_photo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_owner_type text;
begin
  if tg_op='UPDATE' and public.is_super_admin() then
    update public.platform_media set caption=new.caption,updated_at=now()
    where owner_id=new.model_id and storage_path=new.storage_path;
    return new;
  end if;
  select p.account_type::text into v_owner_type from public.profiles p where p.id=new.model_id;
  if tg_op='UPDATE' and old.storage_path is distinct from new.storage_path then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now()
    where storage_path=old.storage_path and owner_id=new.model_id;
  end if;
  insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,caption,mime_type,file_size_bytes,policy_acknowledged)
  values(new.model_id,coalesce(v_owner_type,'model'),'profile_gallery','image','model-photos',new.storage_path,new.caption,
    case when lower(new.storage_path) like '%.png' then 'image/png' when lower(new.storage_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
  on conflict(storage_path) do update set moderation_status='pending',moderation_note=null,reviewed_by=null,reviewed_at=null,updated_at=now();
  return new;
end $$;
drop trigger if exists model_photo_media_moderation on public.model_photos;
create trigger model_photo_media_moderation after insert or update of storage_path,caption on public.model_photos
for each row execute function public.capture_model_photo_for_moderation();

create or replace function public.capture_model_avatar_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.avatar_path is distinct from new.avatar_path and old.avatar_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now() where owner_id=new.id and storage_path=old.avatar_path;
  end if;
  if tg_op='UPDATE' and old.avatar_thumb_path is distinct from new.avatar_thumb_path and old.avatar_thumb_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now() where owner_id=new.id and storage_path=old.avatar_thumb_path;
  end if;
  if new.avatar_path is not null and (tg_op='INSERT' or new.avatar_path is distinct from old.avatar_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_path,
      case when lower(new.avatar_path) like '%.png' then 'image/png' when lower(new.avatar_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do update set moderation_status='pending',moderation_note=null,reviewed_by=null,reviewed_at=null,updated_at=now();
  end if;
  if new.avatar_thumb_path is not null and (tg_op='INSERT' or new.avatar_thumb_path is distinct from old.avatar_thumb_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'model','profile_avatar','image','model-photos',new.avatar_thumb_path,
      case when lower(new.avatar_thumb_path) like '%.png' then 'image/png' when lower(new.avatar_thumb_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do update set moderation_status='pending',moderation_note=null,reviewed_by=null,reviewed_at=null,updated_at=now();
  end if;
  return new;
end $$;

create or replace function public.capture_agency_logo_for_moderation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.agency_logo_path is distinct from new.agency_logo_path and old.agency_logo_path is not null then
    update public.platform_media set moderation_status='removed',reviewed_at=now(),updated_at=now() where owner_id=new.id and storage_path=old.agency_logo_path;
  end if;
  if new.agency_logo_path is not null and (tg_op='INSERT' or new.agency_logo_path is distinct from old.agency_logo_path) then
    insert into public.platform_media(owner_id,account_type,media_scope,media_type,bucket_id,storage_path,mime_type,file_size_bytes,policy_acknowledged)
    values(new.id,'agency','agency_logo','image','agency-logos',new.agency_logo_path,
      case when lower(new.agency_logo_path) like '%.png' then 'image/png' when lower(new.agency_logo_path) like '%.webp' then 'image/webp' else 'image/jpeg' end,1,true)
    on conflict(storage_path) do update set moderation_status='pending',moderation_note=null,reviewed_by=null,reviewed_at=null,updated_at=now();
  end if;
  return new;
end $$;

create or replace function public.guard_editorial_video_publication()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.media_scope='editorial_video' then
    if new.media_type<>'video' then raise exception 'EDITORIAL_REQUIRES_VIDEO' using errcode='22023'; end if;
    if not exists(select 1 from public.profiles p where p.id=new.owner_id and p.approval_status='approved'
      and p.account_type::text in ('model','agency','photographer','makeup_artist','stylist','brand')) then
      raise exception 'APPROVED_MEMBER_ACCOUNT_REQUIRED_FOR_EDITORIAL' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists editorial_video_eligibility_guard on public.platform_media;
create trigger editorial_video_eligibility_guard before insert or update on public.platform_media
for each row execute function public.guard_editorial_video_publication();

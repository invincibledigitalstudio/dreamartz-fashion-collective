-- Store model measurements in inches at full two-decimal precision.
alter table public.model_profiles
  add column if not exists height_in numeric(6,2),
  add column if not exists bust_in numeric(6,2),
  add column if not exists chest_in numeric(6,2),
  add column if not exists waist_in numeric(6,2),
  add column if not exists hips_in numeric(6,2);

-- Preserve existing members' measurements when moving from legacy whole-centimetre values.
update public.model_profiles
set height_in = coalesce(height_in, round(height_cm::numeric / 2.54, 2)),
    bust_in = coalesce(bust_in, round(bust_cm::numeric / 2.54, 2)),
    chest_in = coalesce(chest_in, round(chest_cm::numeric / 2.54, 2)),
    waist_in = coalesce(waist_in, round(waist_cm::numeric / 2.54, 2)),
    hips_in = coalesce(hips_in, round(hips_cm::numeric / 2.54, 2));

create or replace function public.guard_model_approval_fields()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_profile_status text;
begin
  if tg_op='INSERT' then
    select approval_status into v_profile_status from public.profiles where id=new.id;
    if v_profile_status='pending' then
      new.is_public:=false;
      new.approval_status:='pending';
      new.reviewed_at:=null;
      new.reviewed_by:=null;
      new.review_note:=null;
    elsif auth.uid() is null or not public.has_admin_permission('approve_models') then
      new.is_public:=false;
      new.approval_status:=coalesce(v_profile_status,'pending');
      new.reviewed_at:=null;
      new.reviewed_by:=null;
      new.review_note:=null;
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
  if new.is_public then
    if new.approval_status<>'approved' then
      raise exception 'MODEL_APPROVAL_REQUIRED' using errcode='42501';
    end if;
    if not exists (
      select 1 from public.model_private_contacts c
      where c.model_id=new.id and nullif(trim(c.contact_phone),'') is not null
        and nullif(trim(c.whatsapp_number),'') is not null
    ) or new.gender is null or new.birth_date is null or new.height_in is null
      or new.waist_in is null or new.hips_in is null
      or nullif(trim(new.clothing_size),'') is null
      or nullif(trim(new.hair_colour),'') is null
      or nullif(trim(new.eye_colour),'') is null
      or cardinality(new.categories)=0 or cardinality(new.skills)=0
      or new.avatar_path is null
      or not exists (select 1 from public.model_photos photo where photo.model_id=new.id)
      or (new.gender='female' and new.bust_in is null)
      or (new.gender='male' and new.chest_in is null)
      or (new.gender in ('non_binary','other') and new.bust_in is null and new.chest_in is null) then
      raise exception 'MODEL_PROFILE_INCOMPLETE' using errcode='22023';
    end if;
  end if;
  return new;
end;
$function$;

drop function public.get_public_model_profile(uuid);
create function public.get_public_model_profile(_model_id uuid)
returns table(
  id uuid, full_name text, city text, country text, bio text, gender text,
  age_years integer, height_in numeric(6,2), categories text[], skills text[],
  experience_years integer, avatar_path text, avatar_thumb_path text,
  instagram_url text, website_url text, is_premium boolean, is_founding_member boolean,
  bust_in numeric(6,2), chest_in numeric(6,2), waist_in numeric(6,2), hips_in numeric(6,2),
  clothing_size text, hair_colour text, eye_colour text
)
language sql stable security definer
set search_path to 'public'
as $function$
  select m.id,p.full_name,p.city,p.country,m.bio,
    case when m.show_gender then m.gender end,
    case when m.show_age and m.birth_date is not null then date_part('year',age(m.birth_date))::integer end,
    case when m.show_height then m.height_in end,
    m.categories,m.skills,m.experience_years,m.avatar_path,m.avatar_thumb_path,
    m.instagram_url,m.website_url,
    public.has_active_premium(m.id),
    exists(select 1 from public.premium_memberships pm where pm.user_id=m.id and pm.source='founding_trial'),
    m.bust_in,m.chest_in,m.waist_in,m.hips_in,m.clothing_size,m.hair_colour,m.eye_colour
  from public.model_profiles m join public.profiles p on p.id=m.id
  where m.id=_model_id and m.is_public=true and m.approval_status='approved' and p.account_type='model';
$function$;
grant execute on function public.get_public_model_profile(uuid) to anon, authenticated;

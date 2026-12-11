-- Temporarily allow newly registered adult model accounts to publish and use member features without manual account approval.
-- The one-month window starts when this migration is applied. Child artist and media moderation remain unchanged.

create table if not exists public.platform_feature_flags (
  flag_key text primary key,
  enabled_until timestamptz not null
);
alter table public.platform_feature_flags enable row level security;
revoke all on public.platform_feature_flags from anon, authenticated;

insert into public.platform_feature_flags(flag_key, enabled_until)
values ('model_auto_approval_until', now() + interval '1 month')
on conflict (flag_key) do update set enabled_until = excluded.enabled_until;

create or replace function public.model_auto_approval_active()
returns boolean language sql stable security definer set search_path=public
as $function$
  select coalesce((
    select enabled_until > now()
    from public.platform_feature_flags
    where flag_key='model_auto_approval_until'
  ), false);
$function$;
revoke all on function public.model_auto_approval_active() from public;
grant execute on function public.model_auto_approval_active() to authenticated, anon;

create or replace function public.guard_model_approval_fields()
returns trigger language plpgsql security definer set search_path=public
as $function$
begin
  if tg_op = 'INSERT' then
    if not public.has_admin_permission('approve_models') then
      if public.model_auto_approval_active() then
        new.is_public := true; new.approval_status := 'approved';
      else
        new.is_public := false; new.approval_status := 'pending';
      end if;
      new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
    end if;
    return new;
  end if;
  if (
    old.is_public is distinct from new.is_public
    or old.approval_status is distinct from new.approval_status
    or old.reviewed_at is distinct from new.reviewed_at
    or old.reviewed_by is distinct from new.reviewed_by
    or old.review_note is distinct from new.review_note
  ) and not public.has_admin_permission('approve_models') then
    raise exception 'MODEL_APPROVAL_REQUIRES_ADMIN' using errcode='42501';
  end if;
  return new;
end;
$function$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public,auth
as $function$
declare
 meta jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb);
 provider text := coalesce(new.raw_app_meta_data->>'provider','');
 supplied_token uuid;
 registration public.registration_tokens%rowtype;
 model_auto_approved boolean := public.model_auto_approval_active();
begin
 if provider='google' and nullif(meta->>'registration_token','') is null then return new; end if;
 if nullif(meta->>'registration_token','') is null then
   raise exception 'SECURE_REGISTRATION_REQUIRED' using errcode='P0001';
 end if;
 begin supplied_token := (meta->>'registration_token')::uuid;
 exception when invalid_text_representation then raise exception 'INVALID_REGISTRATION_TOKEN' using errcode='P0001'; end;
 select * into registration from public.registration_tokens
 where token_id=supplied_token and lower(email)=lower(new.email) and expires_at>now() for update;
 if not found then raise exception 'REGISTRATION_TOKEN_INVALID_OR_EXPIRED' using errcode='P0001'; end if;
 if registration.account_type='model' and (registration.birth_date is null or registration.birth_date>=current_date or registration.birth_date>(current_date-interval '18 years')::date) then
   raise exception 'MODEL_MUST_BE_AT_LEAST_18' using errcode='22023';
 end if;
 insert into public.profiles(id,full_name,account_type,city,state,country,approval_status)
 values(new.id,registration.full_name,registration.account_type,registration.city,registration.state,registration.country,
   case when registration.account_type='model' and model_auto_approved then 'approved' else 'pending' end);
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
     registration.eye_colour,coalesce(registration.experience_years,0))
   on conflict(id) do nothing;
 end if;
 delete from public.registration_tokens where token_id=supplied_token;
 return new;
end;
$function$;

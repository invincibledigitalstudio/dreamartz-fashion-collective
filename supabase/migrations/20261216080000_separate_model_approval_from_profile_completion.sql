create or replace function public.review_model_profile(_model_id uuid, _decision text, _note text default null)
returns void
language plpgsql
security definer
set search_path=public
as $function$
declare
  v_existing_public boolean;
begin
  if not public.has_admin_permission('approve_models') then
    raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501';
  end if;
  if _decision not in ('approved','rejected','changes_requested') then
    raise exception 'INVALID_REVIEW_DECISION' using errcode='22023';
  end if;
  if _note is not null and char_length(_note)>1000 then
    raise exception 'REVIEW_NOTE_TOO_LONG' using errcode='22023';
  end if;

  select is_public into v_existing_public
  from public.model_profiles where id=_model_id;
  if not found then
    raise exception 'MODEL_PROFILE_NOT_FOUND' using errcode='P0002';
  end if;

  update public.model_profiles
  set approval_status=_decision,
      is_public=case when _decision='approved' then coalesce(v_existing_public,false) else false end,
      reviewed_at=now(),
      reviewed_by=auth.uid(),
      review_note=nullif(trim(_note),'')
  where id=_model_id;

  update public.profiles
  set approval_status=_decision,
      reviewed_at=now(),
      reviewed_by=auth.uid(),
      review_note=nullif(trim(_note),'')
  where id=_model_id;

  insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
  values(auth.uid(),'model_profile_reviewed','model_profile',_model_id::text,jsonb_build_object('decision',_decision));
end;
$function$;

-- Applied directly to Supabase project slpuvvtxdudfacqlnthy on 2026-12-11.
-- System triggers must not be callable as public RPC endpoints.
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
revoke all on function public.guard_model_approval_fields() from public,anon,authenticated;
revoke all on function public.handle_new_user() from public,anon,authenticated;
revoke all on function public.capture_model_photo_for_moderation() from public,anon,authenticated;
revoke all on function public.capture_model_avatar_for_moderation() from public,anon,authenticated;
revoke all on function public.capture_agency_logo_for_moderation() from public,anon,authenticated;

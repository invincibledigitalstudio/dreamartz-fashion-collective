create or replace function public.admin_get_model_review_profile(_model_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path=public
as $function$
declare v_result jsonb;
begin
 if not public.has_admin_permission('approve_models') then
   raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501';
 end if;
 select jsonb_build_object(
  'profile',(to_jsonb(p)-'updated_at')||jsonb_build_object('email',u.email),
  'model',to_jsonb(m)-'updated_at',
  'photos',coalesce((select jsonb_agg(to_jsonb(ph) order by ph.sort_order,ph.created_at) from public.model_photos ph where ph.model_id=m.id),'[]'::jsonb),
  'premium',coalesce((select jsonb_agg(to_jsonb(pm) order by pm.created_at desc) from public.premium_memberships pm where pm.user_id=m.id),'[]'::jsonb)
 ) into v_result
 from public.profiles p
 join public.model_profiles m on m.id=p.id
 join auth.users u on u.id=p.id
 where p.id=_model_id and p.account_type='model';
 if v_result is null then
   raise exception 'MODEL_NOT_FOUND' using errcode='P0002';
 end if;
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,metadata)
 values(auth.uid(),'model_full_profile_viewed','model',_model_id::text,'{}'::jsonb);
 return v_result;
end;
$function$;

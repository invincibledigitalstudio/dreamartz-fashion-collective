create or replace function public.get_account_approval_queue()
returns table(user_id uuid, full_name text, email text, account_type text, city text, state text,
 country text, approval_status text, submitted_at timestamptz, review_note text)
language plpgsql stable security definer set search_path=public
as $$
begin
 if not public.has_admin_permission('approve_models') then
   raise exception 'ADMIN_PERMISSION_REQUIRED' using errcode='42501';
 end if;
 return query
 select p.id, p.full_name::text, u.email::text, p.account_type::text,
        p.city::text, p.state::text, p.country::text,
        p.approval_status::text, p.created_at, p.review_note::text
 from public.profiles p join auth.users u on u.id=p.id
 where p.approval_status in ('pending','changes_requested')
   and p.account_type <> 'model'
   and not exists(select 1 from public.admin_users a where a.user_id=p.id)
 order by p.created_at asc;
end; $$;
notify pgrst, 'reload schema';

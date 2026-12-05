revoke all on function public.guard_child_artist_profile() from public, anon, authenticated;
revoke all on function public.admin_get_child_artist_queue() from public, anon;
grant execute on function public.admin_get_child_artist_queue() to authenticated;
revoke all on function public.admin_review_child_artist(uuid,text,text) from public, anon;
grant execute on function public.admin_review_child_artist(uuid,text,text) to authenticated;

create or replace function public.get_public_child_artists()
returns table(id uuid, child_name text, age_years integer, city text, country text, bio text, talent_categories text[], skills text[], created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, split_part(trim(c.child_name), ' ', 1),
    date_part('year', age(current_date, c.birth_date))::integer,
    null::text, c.country, c.bio, c.talent_categories, c.skills, c.created_at
  from public.child_artist_profiles c
  where c.is_public = true and c.approval_status = 'approved'
    and c.birth_date > (current_date - interval '18 years')::date
  order by c.created_at desc limit 100;
$$;
revoke all on function public.get_public_child_artists() from public;
grant execute on function public.get_public_child_artists() to anon, authenticated;

create table if not exists public.wish_wall_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  display_name text not null default 'DreamArtz Member' check (char_length(display_name) between 1 and 120),
  avatar_path text,
  status text not null default 'approved' check (status in ('approved','removed')),
  created_at timestamptz not null default now()
);

create index if not exists wish_wall_posts_created_at_idx on public.wish_wall_posts (created_at desc);
alter table public.wish_wall_posts enable row level security;
grant select on public.wish_wall_posts to anon, authenticated;
grant insert, delete on public.wish_wall_posts to authenticated;

drop policy if exists "Anyone can view approved wish wall posts" on public.wish_wall_posts;
create policy "Anyone can view approved wish wall posts" on public.wish_wall_posts
for select to anon, authenticated using (status = 'approved');

drop policy if exists "Members can post their own wishes" on public.wish_wall_posts;
create policy "Members can post their own wishes" on public.wish_wall_posts
for insert to authenticated with check (user_id = (select auth.uid()) and status = 'approved');

drop policy if exists "Members can delete own wishes or admins can moderate" on public.wish_wall_posts;
create policy "Members can delete own wishes or admins can moderate" on public.wish_wall_posts
for delete to authenticated using (
  user_id = (select auth.uid()) or public.has_admin_permission('moderate_content')
);

create or replace function public.set_wish_wall_author()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'You can only post wishes from your own account';
  end if;
  select coalesce(nullif(trim(p.full_name), ''), 'DreamArtz Member') into new.display_name
  from public.profiles p where p.id = new.user_id;
  select mp.avatar_path into new.avatar_path from public.model_profiles mp where mp.id = new.user_id;
  new.display_name := coalesce(nullif(new.display_name, ''), 'DreamArtz Member');
  new.status := 'approved';
  return new;
end;
$$;
revoke all on function public.set_wish_wall_author() from public, anon, authenticated;
drop trigger if exists wish_wall_set_author on public.wish_wall_posts;
create trigger wish_wall_set_author before insert on public.wish_wall_posts
for each row execute function public.set_wish_wall_author();

do $
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'wish_wall_posts'
    ) then
    alter publication supabase_realtime add table public.wish_wall_posts;
  end if;
end;
$;

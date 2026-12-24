create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

drop policy if exists "Anyone can view approved wish wall posts" on public.wish_wall_posts;
create policy "Anyone can view approved wish wall posts" on public.wish_wall_posts
for select to anon, authenticated
using (status = 'approved' and created_at > now() - interval '7 days');

select cron.schedule(
  'dreamartz-wish-wall-expiry',
  '*/15 * * * *',
  $$ delete from public.wish_wall_posts where created_at <= now() - interval '7 days' $$
);

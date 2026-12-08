-- Apply the same 24-hour provisional feature window to Guardian child-profile management.

drop policy if exists "Guardians can create child artist profiles" on public.child_artist_profiles;
create policy "Guardians can create child artist profiles" on public.child_artist_profiles
for insert to authenticated
with check (
  guardian_id=auth.uid()
  and public.can_use_member_features(auth.uid())
  and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_type='guardian')
  and approval_status='pending' and is_public=false
);

drop policy if exists "Guardians can update their own child artist profiles" on public.child_artist_profiles;
create policy "Guardians can update their own child artist profiles" on public.child_artist_profiles
for update to authenticated
using (
  guardian_id=auth.uid()
  and public.can_use_member_features(auth.uid())
  and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_type='guardian')
)
with check (
  guardian_id=auth.uid()
  and public.can_use_member_features(auth.uid())
  and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_type='guardian')
);

drop policy if exists "Guardians can delete their own child artist profiles" on public.child_artist_profiles;
create policy "Guardians can delete their own child artist profiles" on public.child_artist_profiles
for delete to authenticated
using (
  guardian_id=auth.uid()
  and public.can_use_member_features(auth.uid())
  and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_type='guardian')
);

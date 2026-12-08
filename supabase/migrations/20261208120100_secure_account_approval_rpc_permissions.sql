revoke all on function public.get_account_approval_queue() from public, anon;
revoke all on function public.get_pending_account_approval_count() from public, anon;
revoke all on function public.review_member_account(uuid,text,text) from public, anon;
revoke all on function public.prevent_member_approval_self_change() from public, anon, authenticated;
grant execute on function public.get_account_approval_queue() to authenticated;
grant execute on function public.get_pending_account_approval_count() to authenticated;
grant execute on function public.review_member_account(uuid,text,text) to authenticated;

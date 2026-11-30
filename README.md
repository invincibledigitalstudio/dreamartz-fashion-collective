DREAMARTZ — Progress and next steps (paused)

STATUS: Paused at database blocker.

WHAT EXISTS:
- Landing page + auth + migrations 0000-0005 saved in GitHub
- 7-photo limit SQL function written (saved in chat, needs to be added to migrations)
- Edge Function register-member written (not deployed)

BLOCKER:
- Supabase project is Lovable Cloud-managed.
- SQL Editor inaccessible. Cannot run migrations.
- No automated way to transfer a Lovable Cloud project to own account.

DECISION:
- Create own Supabase project (free tier) when resuming.
- Then run migrations 0000→0005 in order, then 7-photo function.
- Then deploy register-member, then wire Join page to token flow.

STOPPING POINT:
- Nothing applied. DB still empty. No deploys.

RESUME WITH:
"Continue DREAMARTZ — create own Supabase project."

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## Development and platform ownership

Lovable remains available as a code editor/backup, but DREAMARTZ uses its own
external Supabase project as the database source of truth.

- **Database.** New database changes belong in timestamped
  `supabase/migrations/` files. The older `drizzle/migrations/` history is
  retained for reference only and must not be used to deploy the external
  Supabase schema. Never apply a bootstrap migration to a populated database.
- **Generated files.** Do not hand-edit files whose headers say they are
  automatically generated. Regenerate Supabase types after applying schema
  migrations.
- **AI gateway.** Keep model calls on a server-side gateway; never expose
  provider keys in browser code.
- **Secrets.** Keep all Supabase service-role keys, function secrets and
  provider credentials out of Git. Use Supabase project secrets.
<!-- LOVABLE:END -->

## Project rules
- Site-wide header/footer live in `src/components/site/` and are mounted once in `src/routes/__root.tsx` — keeps every page consistent.
- All colors come from tokens in `src/styles.css` (ink/ivory/gold + shadcn vars); use Button variants `luxe`, `couture`, `ink`, `quiet` instead of ad-hoc classes — keeps theming in one place.
- Sample talent/castings data lives in `src/lib/sample-data.ts` until a real backend replaces it — makes it easy to swap out.
- Auth state comes from the single `AuthProvider` listener in `src/hooks/use-auth.tsx`; members-only pages live under `src/routes/_authenticated/` (client-side gate that redirects to `/login?redirect=`) — one listener avoids refresh storms and one gate keeps protection consistent.
- Member profiles are created by the database trigger only after the `register-member` Edge Function supplies a valid one-use registration token. Never add a direct public Auth signup path that bypasses this flow. Model phone and WhatsApp details stay in the private contacts table and are never returned by public profile RPCs.
- AI features call Lovable AI Gateway only from `*.server.ts` modules, loaded inside `requireSupabaseAuth` server functions in `*.functions.ts` that also check the caller's account type — keeps keys and prompts off the browser and limits tools to the right accounts.
- Model portfolio files live in a private storage bucket in `<userId>/` folders; visitors read public profiles only via the `get_public_model_profile` database function plus short-lived signed links, never the raw profile table — keeps hidden profiles, hidden fields and birth dates private.
- Model profile form rules (bio, height, links, photo type/size, ordering) live in `src/lib/model-profile.ts`, shared by the editor and tests.
- Portfolio photo count limits are enforced by a database trigger on model photos as well as in the editor — the client check alone can be bypassed.

- Premium visibility is based only on an approved, public model profile with an active membership period; expired memberships must disappear from Premium listings automatically.
- Portfolio limits are enforced in the database: 7 photos for Regular members and 20 for active Premium members. Storage policies must allow the matching original/thumbnail/avatar file counts without relying on client checks.
- Chat quotas are enforced by the database using the Asia/Kolkata calendar day: 10 messages per Regular member, with the 11th rejected; active Premium members have no daily cap. Never rely on frontend-only limits.
- Administrator RPCs must require an AAL2 (MFA-verified) session. Private contact and admin chat-history access must use audited server-side functions, not direct table access.

- Account deletion must retain a minimal deletion-history record and preserve direct-message history for authorised admin review; never cascade-delete chat records when an Auth user is removed.

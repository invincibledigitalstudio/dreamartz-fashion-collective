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
- Member profiles are created by a database trigger from sign-up metadata; form validation rules live in `src/lib/auth.ts` and are shared by every form — keeps sign-up and profile edits consistent.
- AI features call Lovable AI Gateway only from `*.server.ts` modules, loaded inside `requireSupabaseAuth` server functions in `*.functions.ts` that also check the caller's account type — keeps keys and prompts off the browser and limits tools to the right accounts.
- Model portfolio files live in a private storage bucket in `<userId>/` folders; visitors read public profiles only via the `get_public_model_profile` database function plus short-lived signed links, never the raw profile table — keeps hidden profiles, hidden fields and birth dates private.
- Model profile form rules (bio, height, links, photo type/size, ordering) live in `src/lib/model-profile.ts`, shared by the editor and tests.
- Portfolio photo count limits are enforced by a database trigger on model photos as well as in the editor — the client check alone can be bypassed.

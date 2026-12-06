<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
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
- Premium discovery fails closed until a trusted approval and active-membership backend exists; public visibility alone never proves eligibility.
- Messaging and profile reactions remain read-only preparation states until authenticated storage, authorization and moderation exist — avoids fake sends and unsafe writes.
- Register the generated app worker only through register-app-worker.ts; cache only allowlisted visitor-independent editorial HTML and hashed static assets, never member/API/auth responses — protects private data and previews.
- Child discovery uses a safe authenticated RPC projection; child photo URLs are signed server-side only after the caller passes that RPC, while guardians/admins read their own review media through storage RLS — prevents raw private child/contact access.
- Child media uses immutable storage paths and review-resetting database triggers; never allow in-place storage overwrite — approved URLs cannot be replaced with unreviewed content.
- Child conversations reuse member messages with a server-created guardian/agency authorization link; guardians always use the sender-wide regular daily limit — children never become chat identities.
- Child feature migration checks prerequisite guardian, agency, moderation and messaging schema before changing anything; never replay the unrelated initial schema to make a feature migration pass — the connected database can lag repository migrations.
- Registration receipts require both a created-user marker and successful transport; provider errors use a safe code-mapped message, and missing approval state denies publishing and member interactions while preserving owner-only editing — email acceptance is neither inbox delivery nor approval.

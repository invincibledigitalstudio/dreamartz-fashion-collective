# DREAMARTZ independent development transition

## Working branch

All transition work must target `security-registration-approval`.

- Repository: `invincibledigitalstudio/dreamartz-fashion-collective`
- Current inspected branch head: `9b4be87cbd71692ba3cb26a6d211a9d66cc54069`
- Preserve `main` and `dreamartz-backup-before-independent-development`.
- Do not force-push, rebase published history, merge into `main`, or deploy production changes without explicit approval.

## Current stack

- TanStack Start, React 19, TypeScript, Vite, Tailwind CSS 4.
- Supabase project reference in `supabase/config.toml`: `slpuvvtxdudfacqlnthy`.
- Vercel production URL: https://dreamartz.vercel.app/
- Package scripts include `npm run dev`, `npm run build`, `npm run lint`, and `npm test`.
- The repository has `bun.lock` and `bunfig.toml`; inspect package-manager compatibility before choosing a local install command.

## Lovable dependencies still present

Independent development is not yet complete. The application currently still includes:
- `@lovable.dev/vite-tanstack-config` in `vite.config.ts` and `package.json`.
- Lovable preview authentication storage in `src/integrations/supabase/previewAuthStorage.ts`.
- Lovable AI Gateway calls in `src/lib/casting-brief.server.ts`, requiring `LOVABLE_API_KEY`.
- Lovable-specific error reporting and generated integration files.

Do not remove these dependencies until their replacement behavior has been implemented and tested. In particular, preserve Supabase session persistence when replacing preview-only auth behavior.

## Database migration blockers

The migration history must be repaired before any database write:
- Drizzle journal references `0003_limit_portfolio_to_15_photos`, but that SQL file is absent.
- Drizzle migrations 0000, 0001, 0002, 0004, 0005, and 0006 exist.
- The separate Supabase migration `supabase/migrations/0006_seven_photo_limit.sql` depends on `public.model_photos` and cannot be applied before the core schema.
- `drizzle/schema.ts` is intentionally blank and marked auto-generated.
- Prior SQL checks against the intended Supabase project reported no public application tables and no migration history in the checked locations. Confirm the live dashboard project reference and database state again before planning a migration.

Never run `drizzle-kit push`, `supabase db push`, or any production SQL migration until the complete ordered migration chain has been reconstructed, reviewed, and explicitly approved.

## Safe transition sequence

1. Set up a local development environment and clone this repository.
2. Run dependency installation, build, lint, and tests without changing production.
3. Replace Lovable-specific build, preview-auth, AI gateway, and telemetry dependencies deliberately, preserving current application behavior or documenting features that require a separate provider/key.
4. Consolidate the database migrations into one complete, ordered Supabase migration history; resolve the missing 0003 entry and the separate seven-photo migration.
5. Validate migrations against a disposable local/test database before any production application.
6. Verify Vercel environment variables and preview deployment without changing the production branch.
7. Only after successful testing and explicit approval, plan production migration and deployment.

## Secrets and production safety

- Never commit `.env` files, Supabase service-role keys, database passwords, or provider API keys.
- Use local `.env.local` for development and Vercel/Supabase secret settings for hosted environments.
- Never ask the project owner to paste secret values into chat.
- Keep the `model-photos` bucket private. Do not weaken storage policies or expose private model contact details.

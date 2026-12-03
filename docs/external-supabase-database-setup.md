# External Supabase database setup

The external Supabase project is the database source of truth for DREAMARTZ. New database changes belong in timestamped files under `supabase/migrations/`. The old `drizzle/migrations/` directory is retained as historical project material and is not the deployment source of truth.

## Current bootstrap

- `20261130210000_dreamartz_initial_schema.sql` creates the initial application schema for a fresh, empty public schema.
- It includes secure registration tokens, private model contact storage, approval workflow, administrator permissions, audit logging, Premium memberships, founding trials, portfolio entitlements, and server-enforced chat limits.
- Regular models receive 7 portfolio photos; active Premium models receive 20.
- The storage file cap is 16 files for Regular members and 42 for Premium members (original + thumbnail for each portfolio image, plus avatar + avatar thumbnail).
- The first 20 models approved through the review function receive a 2-month complimentary founding trial. It does not auto-renew.
- Regular members can send 10 messages per Asia/Kolkata calendar day. The database rejects the 11th message. Active Premium members are not subject to this daily limit.
- Premium membership rows are read-only to members. Trusted server-side processes must grant or update paid/manual memberships.

## Super Administrator

The Super Admin Auth user must exist before provisioning. Use the separate template at `supabase/manual/001_provision_super_admin.sql` after replacing its email placeholder with the verified Auth email. This is deliberately not part of the automatic migration so a migration cannot silently grant administrator privileges in the wrong Supabase project.

All administrator RPCs require an authenticated AAL2 session (TOTP MFA). Super Administrator permissions are stored in `admin_users`, which has no direct client access. Only the Super Administrator can grant or revoke other administrators' permissions; those functions refuse to modify or remove the Super Administrator. Private-contact, chat-history, deleted-account-history and audit-log access is recorded in `admin_audit_logs`.

Account deletion is recorded before the Auth identity is removed. Direct messages retain participant IDs and display-name snapshots so authorised administrators can review chat history after an account is deleted. Deleted-account history is available only through an MFA-gated administrator RPC.

## Administration and Premium experience

The authenticated `/admin-tools` page provides permission-scoped sections for:
- Member directory and manual Premium grants for approved model profiles (1–24 months, no auto-renewal); active manual grants can be revoked.
- Private model phone and WhatsApp lookup. The directory does not return contact details; an administrator must explicitly reveal one model's details, which writes an audit record.
- Read-only review of recent chat messages through the audited administrator RPC.
- Administrator audit events and retained account-deletion history.
- Super Admin-only administrator lookup, permission assignment and access revocation. Super Admin tools require AAL2/TOTP and cannot modify or remove the Super Admin account.

The model account page displays current Premium status, expiry and permanent Founding Member recognition. The public `/premium` page explains the membership benefits. Premium checkout/payment processing is not implemented; the current admin grant is a non-renewing courtesy grant, not a payment transaction.

## Important deployment boundary

These files do not apply themselves to Supabase and do not deploy Edge Functions or the website. Before applying the migration, confirm the target project is the intended external DREAMARTZ project and that its public schema is empty. Apply the migration once, then provision the Super Administrator, deploy the `register-member` Edge Function with the required server secrets, regenerate Supabase TypeScript types, and run application tests. Do not run this bootstrap against an existing populated database.

- Account deletion is recorded before the Auth identity is removed. Direct messages keep participant IDs and display-name snapshots so authorised administrators can review chat history after an account is deleted. Deleted-account history is available only through an MFA-gated, audited administrator RPC.

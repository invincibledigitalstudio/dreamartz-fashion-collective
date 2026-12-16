-- Restore mandatory manual approval for newly registered adult model accounts.
-- All pending member accounts retain a 24-hour provisional service window.
-- Accounts are never deleted automatically when that window expires.
update public.platform_feature_flags
set enabled_until = now() - interval '1 second'
where flag_key = 'model_auto_approval_until';

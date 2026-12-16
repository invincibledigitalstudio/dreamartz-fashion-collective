-- Remove all remaining centimetre columns now that application and registration
-- code store and consume inches directly.
alter table public.model_profiles
  drop constraint if exists model_profile_measurements_valid,
  drop constraint if exists model_profiles_height_cm_check,
  drop column if exists height_cm,
  drop column if exists bust_cm,
  drop column if exists chest_cm,
  drop column if exists waist_cm,
  drop column if exists hips_cm;

alter table public.registration_tokens
  drop constraint if exists registration_model_measurements_valid,
  drop column if exists height_cm,
  drop column if exists bust_cm,
  drop column if exists chest_cm,
  drop column if exists waist_cm,
  drop column if exists hips_cm;

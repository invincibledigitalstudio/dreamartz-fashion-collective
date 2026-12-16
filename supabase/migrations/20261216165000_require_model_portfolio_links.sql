-- Require both social and portfolio links before a model can publish their profile.
CREATE OR REPLACE FUNCTION public.guard_model_portfolio_links()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.is_public AND (
    NULLIF(trim(NEW.instagram_url),'') IS NULL
    OR NULLIF(trim(NEW.website_url),'') IS NULL
  ) THEN
    RAISE EXCEPTION 'MODEL_PORTFOLIO_LINKS_REQUIRED' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS model_profiles_portfolio_links_guard ON public.model_profiles;
CREATE TRIGGER model_profiles_portfolio_links_guard
BEFORE INSERT OR UPDATE OF is_public,instagram_url,website_url
ON public.model_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_model_portfolio_links();

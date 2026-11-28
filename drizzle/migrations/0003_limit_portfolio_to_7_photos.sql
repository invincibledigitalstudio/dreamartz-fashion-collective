
-- Each model may have at most 7 portfolio photos (existing photos are never removed; only new additions are blocked)
CREATE OR REPLACE FUNCTION public.enforce_portfolio_photo_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Serialise additions per model so simultaneous uploads can't exceed the limit
  PERFORM pg_advisory_xact_lock(hashtext('model_photos:' || NEW.model_id::text));

  IF (
    SELECT count(*)
    FROM public.model_photos
    WHERE model_id = NEW.model_id
      AND id <> NEW.id
  ) >= 7 THEN
    RAISE EXCEPTION 'PORTFOLIO_LIMIT_REACHED'
      USING ERRCODE = 'P0001',
      HINT = 'You have reached your portfolio limit of 7 photos.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_portfolio_photo_limit()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER model_photos_portfolio_limit
  BEFORE INSERT OR UPDATE OF model_id
  ON public.model_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_portfolio_photo_limit();

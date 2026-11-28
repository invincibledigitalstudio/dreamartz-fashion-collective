-- Each model may have at most 7 portfolio photos
CREATE OR REPLACE FUNCTION public.enforce_portfolio_photo_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('model_photos:' || NEW.model_id::text));
  IF (SELECT count(*) FROM public.model_photos WHERE model_id = NEW.model_id AND id <> NEW.id) >= 7 THEN
    RAISE EXCEPTION 'PORTFOLIO_LIMIT_REACHED' USING ERRCODE = 'P0001',
      HINT = 'You have reached your portfolio limit of 7 photos.';
  END IF;
  RETURN NEW;
END;
$$;

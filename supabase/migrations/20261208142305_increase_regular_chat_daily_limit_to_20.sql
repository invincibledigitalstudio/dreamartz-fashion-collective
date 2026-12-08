CREATE OR REPLACE FUNCTION public.enforce_chat_daily_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_day_start timestamptz;
  v_sent integer;
  v_sender_name text;
  v_recipient_name text;
BEGIN
  SELECT p.full_name INTO v_sender_name FROM public.profiles p WHERE p.id = NEW.sender_id;
  SELECT p.full_name INTO v_recipient_name FROM public.profiles p WHERE p.id = NEW.recipient_id;
  IF v_sender_name IS NULL OR v_recipient_name IS NULL THEN
    RAISE EXCEPTION 'CHAT_MEMBER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  NEW.sender_name_snapshot := v_sender_name;
  NEW.recipient_name_snapshot := v_recipient_name;
  NEW.created_at := now();
  NEW.read_at := NULL;
  IF public.has_active_premium(NEW.sender_id) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('dreamartz_chat_daily:' || NEW.sender_id::text,0));
  v_day_start := date_trunc('day',timezone('Asia/Kolkata',now())) AT TIME ZONE 'Asia/Kolkata';
  SELECT count(*) INTO v_sent FROM public.messages
  WHERE sender_id=NEW.sender_id AND created_at>=v_day_start AND created_at<v_day_start+interval '1 day';
  IF v_sent >= 20 THEN
    RAISE EXCEPTION 'CHAT_DAILY_LIMIT_REACHED' USING ERRCODE = 'P0001',
      HINT = 'You have reached 20 messages today. Upgrade to Premium for unlimited chat.';
  END IF;
  RETURN NEW;
END;
$function$;

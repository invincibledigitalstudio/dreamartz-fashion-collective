-- International contact number support (E.164).
-- India remains the default country in the application; all countries may register.

ALTER TABLE public.registration_tokens
  DROP CONSTRAINT IF EXISTS registration_phone_format,
  DROP CONSTRAINT IF EXISTS registration_whatsapp_format;
ALTER TABLE public.registration_tokens
  ADD CONSTRAINT registration_phone_format CHECK (
    contact_phone IS NULL OR contact_phone ~ '^\\+[1-9][0-9]{7,14}$' OR contact_phone ~ '^[6-9][0-9]{9}$'
  ),
  ADD CONSTRAINT registration_whatsapp_format CHECK (
    whatsapp_number IS NULL OR whatsapp_number ~ '^\\+[1-9][0-9]{7,14}$' OR whatsapp_number ~ '^[6-9][0-9]{9}$'
  );

ALTER TABLE public.model_private_contacts
  DROP CONSTRAINT IF EXISTS model_contact_phone_format,
  DROP CONSTRAINT IF EXISTS model_whatsapp_number_format;
ALTER TABLE public.model_private_contacts
  ADD CONSTRAINT model_contact_phone_format CHECK (contact_phone ~ '^\\+[1-9][0-9]{7,14}$' OR contact_phone ~ '^[6-9][0-9]{9}$'),
  ADD CONSTRAINT model_whatsapp_number_format CHECK (whatsapp_number ~ '^\\+[1-9][0-9]{7,14}$' OR whatsapp_number ~ '^[6-9][0-9]{9}$');

CREATE OR REPLACE FUNCTION public.update_my_private_contact(_contact_phone text,_whatsapp_number text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $update_my_private_contact$
DECLARE
  phone_value text := regexp_replace(trim(COALESCE(_contact_phone,'')), '[[:space:]().-]', '', 'g');
  whatsapp_value text := regexp_replace(trim(COALESCE(_whatsapp_number,'')), '[[:space:]().-]', '', 'g');
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.account_type IN ('model','agency')
  ) THEN
    RAISE EXCEPTION 'PRIVATE_CONTACT_ACCOUNT_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF phone_value !~ '^\\+[1-9][0-9]{7,14}$' OR whatsapp_value !~ '^\\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'INVALID_PRIVATE_CONTACT_NUMBER' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.model_private_contacts(model_id,contact_phone,whatsapp_number)
  VALUES(auth.uid(),phone_value,whatsapp_value)
  ON CONFLICT (model_id) DO UPDATE
    SET contact_phone=EXCLUDED.contact_phone,
        whatsapp_number=EXCLUDED.whatsapp_number,
        updated_at=now();
END;
$update_my_private_contact$;

REVOKE ALL ON FUNCTION public.update_my_private_contact(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_my_private_contact(text,text) TO authenticated;

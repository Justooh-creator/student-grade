CREATE OR REPLACE FUNCTION public.dev_lock_school_term(_school uuid, _term_key text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE k text := trim(coalesce(_term_key, ''));
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Developer only' USING ERRCODE = '42501'; END IF;
  IF k !~ '^[0-9]{4}/[0-9]{4} Term [123]$' THEN RAISE EXCEPTION 'Unknown term'; END IF;
  UPDATE public.schools
     SET print_term_key = k, first_printed_at = COALESCE(first_printed_at, now())
   WHERE id = _school;
  IF NOT FOUND THEN RAISE EXCEPTION 'School not found'; END IF;
END $function$;

REVOKE ALL ON FUNCTION public.dev_lock_school_term(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_lock_school_term(uuid, text) TO authenticated, service_role;
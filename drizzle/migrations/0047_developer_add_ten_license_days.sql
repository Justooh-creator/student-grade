CREATE OR REPLACE FUNCTION public.dev_set_school_license(_school uuid, _action text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE base timestamptz; cur timestamptz; perm boolean;
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Developer only' USING ERRCODE = '42501'; END IF;
  SELECT license_expires_at, license_permanent, GREATEST(COALESCE(license_expires_at, now()), now())
    INTO cur, perm, base FROM public.schools WHERE id = _school FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'School not found'; END IF;
  IF _action = 'term' THEN
    UPDATE public.schools SET license_expires_at = base + interval '100 days', license_terms = 1,
      first_printed_at = NULL, print_term_key = NULL WHERE id = _school;
  ELSIF _action = 'year' THEN
    UPDATE public.schools SET license_expires_at = base + interval '365 days', license_terms = 3,
      first_printed_at = NULL, print_term_key = NULL WHERE id = _school;
  ELSIF _action = 'add' THEN
    IF perm OR cur IS NULL OR cur <= now() THEN
      RAISE EXCEPTION 'This school has no active dated license to extend';
    END IF;
    UPDATE public.schools SET license_expires_at = cur + interval '10 days' WHERE id = _school;
  ELSIF _action = 'reduce' THEN
    IF perm OR cur IS NULL OR cur <= now() THEN
      RAISE EXCEPTION 'This school has no active dated license to reduce';
    END IF;
    UPDATE public.schools SET license_expires_at = GREATEST(cur - interval '10 days', now()) WHERE id = _school;
  ELSIF _action = 'expire' THEN
    UPDATE public.schools SET license_expires_at = now(), license_permanent = false WHERE id = _school;
  ELSIF _action = 'reset_lock' THEN
    UPDATE public.schools SET first_printed_at = NULL, print_term_key = NULL WHERE id = _school;
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
END $function$;
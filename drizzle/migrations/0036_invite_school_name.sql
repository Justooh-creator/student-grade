CREATE OR REPLACE FUNCTION public.invite_school_name(_code text)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT s.name FROM public.schools s
  WHERE upper(trim(_code)) ~ '^[A-Z0-9]{6}$' AND s.join_code = upper(trim(_code))
  LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.invite_school_name(text) FROM public;
GRANT EXECUTE ON FUNCTION public.invite_school_name(text) TO anon, authenticated, service_role;
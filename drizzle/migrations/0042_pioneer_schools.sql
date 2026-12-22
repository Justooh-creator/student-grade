CREATE TABLE public.pioneer_schools (
  school_id uuid PRIMARY KEY REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year text NOT NULL DEFAULT '2026/2027',
  granted_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pioneer_schools TO authenticated;
GRANT ALL ON public.pioneer_schools TO service_role;
ALTER TABLE public.pioneer_schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff and developer read pioneer badge" ON public.pioneer_schools
  FOR SELECT TO authenticated
  USING ((SELECT public.is_school_member(school_id)) OR (SELECT public.is_developer()));

INSERT INTO public.pioneer_schools (school_id)
SELECT s.id FROM public.schools s
WHERE s.first_printed_at IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.school_members m WHERE m.school_id = s.id);

CREATE OR REPLACE FUNCTION public.dev_set_school_pioneer(_school uuid, _on boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Developer only' USING ERRCODE = '42501'; END IF;
  IF _on THEN
    INSERT INTO public.pioneer_schools (school_id) VALUES (_school) ON CONFLICT (school_id) DO NOTHING;
  ELSE
    DELETE FROM public.pioneer_schools WHERE school_id = _school;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.dev_set_school_pioneer(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_set_school_pioneer(uuid, boolean) TO authenticated;
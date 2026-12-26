CREATE TABLE public.school_removed_members(
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  teacher_name text NOT NULL DEFAULT '',
  teacher_email text NOT NULL DEFAULT '',
  removed_by uuid,
  removed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, user_id)
);
GRANT SELECT ON public.school_removed_members TO authenticated;
GRANT ALL ON public.school_removed_members TO service_role;
ALTER TABLE public.school_removed_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Heads read removed staff" ON public.school_removed_members FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer());

CREATE OR REPLACE FUNCTION public.remove_member(_member uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m public.school_members;
BEGIN
  SELECT * INTO m FROM public.school_members WHERE id = _member;
  IF m IS NULL OR NOT public.is_school_admin(m.school_id) THEN RAISE EXCEPTION 'Only a school admin can do this'; END IF;
  IF m.user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot remove yourself here'; END IF;
  INSERT INTO public.school_removed_members (school_id, user_id, teacher_name, teacher_email, removed_by)
  SELECT m.school_id, m.user_id,
         coalesce((SELECT p.display_name FROM public.profiles p WHERE p.id = m.user_id), ''),
         coalesce((SELECT p.email FROM public.profiles p WHERE p.id = m.user_id), ''),
         auth.uid()
  ON CONFLICT (school_id, user_id) DO UPDATE
    SET teacher_name = EXCLUDED.teacher_name, teacher_email = EXCLUDED.teacher_email,
        removed_by = EXCLUDED.removed_by, removed_at = now();
  DELETE FROM public.school_members WHERE id = _member;
END $$;

CREATE OR REPLACE FUNCTION public.join_school(_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE sid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT id INTO sid FROM public.schools WHERE join_code = upper(trim(_code));
  IF sid IS NULL THEN RAISE EXCEPTION 'School code not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.school_removed_members r WHERE r.school_id = sid AND r.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'You were removed from this school. Please ask your headteacher to add you back.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.school_members (school_id, user_id) VALUES (sid, auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  RETURN sid;
END $$;

CREATE OR REPLACE FUNCTION public.readmit_member(_school uuid, _user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT (public.is_school_admin(_school) OR public.is_developer()) THEN
    RAISE EXCEPTION 'Only a headteacher can do this' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.school_removed_members r WHERE r.school_id = _school AND r.user_id = _user) THEN
    RAISE EXCEPTION 'This teacher is not on the removed list';
  END IF;
  IF EXISTS (SELECT 1 FROM public.school_members m WHERE m.user_id = _user AND m.school_id <> _school) THEN
    RAISE EXCEPTION 'This teacher has already joined another school';
  END IF;
  INSERT INTO public.school_members (school_id, user_id) VALUES (_school, _user) ON CONFLICT (user_id) DO NOTHING;
  DELETE FROM public.school_removed_members r WHERE r.school_id = _school AND r.user_id = _user;
END $$;
REVOKE ALL ON FUNCTION public.readmit_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.readmit_member(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.remove_member(uuid), public.join_school(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_member(uuid), public.join_school(text) TO authenticated;
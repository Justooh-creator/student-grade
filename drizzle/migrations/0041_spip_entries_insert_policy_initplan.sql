DROP POLICY "Heads record SPIP entries" ON public.spip_entries;
CREATE POLICY "Heads record SPIP entries" ON public.spip_entries FOR INSERT TO authenticated
  WITH CHECK ((public.is_school_admin(school_id) OR public.is_developer()) AND created_by = (select auth.uid()));
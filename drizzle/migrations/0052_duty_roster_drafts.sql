CREATE TABLE public.duty_roster_drafts (
  school_id uuid PRIMARY KEY REFERENCES public.schools(id) ON DELETE CASCADE,
  updated_by uuid NOT NULL,
  plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.duty_roster_drafts IS 'Private unpublished duty plan per school; kept apart from duty_rosters so reminders and staff views never read drafts.';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.duty_roster_drafts TO authenticated;
GRANT ALL ON public.duty_roster_drafts TO service_role;
ALTER TABLE public.duty_roster_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Heads read roster draft" ON public.duty_roster_drafts FOR SELECT TO authenticated USING (public.is_school_admin(school_id));
CREATE POLICY "Heads insert roster draft" ON public.duty_roster_drafts FOR INSERT TO authenticated WITH CHECK (public.is_school_admin(school_id) AND updated_by = auth.uid());
CREATE POLICY "Heads update roster draft" ON public.duty_roster_drafts FOR UPDATE TO authenticated USING (public.is_school_admin(school_id)) WITH CHECK (public.is_school_admin(school_id) AND updated_by = auth.uid());
CREATE POLICY "Heads delete roster draft" ON public.duty_roster_drafts FOR DELETE TO authenticated USING (public.is_school_admin(school_id));
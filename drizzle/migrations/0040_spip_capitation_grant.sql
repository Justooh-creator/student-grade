CREATE TABLE public.spip_plans (
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year text NOT NULL CHECK (char_length(academic_year) BETWEEN 1 AND 20),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 20),
  rate_per_learner numeric(10,2) NOT NULL DEFAULT 0 CHECK (rate_per_learner >= 0),
  smc_chair text NOT NULL DEFAULT '' CHECK (char_length(smc_chair) <= 100),
  siso_name text NOT NULL DEFAULT '' CHECK (char_length(siso_name) <= 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, academic_year, term)
);

CREATE TABLE public.spip_budgets (
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year text NOT NULL CHECK (char_length(academic_year) BETWEEN 1 AND 20),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 20),
  category text NOT NULL CHECK (category IN ('tlm','inset','repairs','sports','sanitation','admin')),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, academic_year, term, category)
);

CREATE TABLE public.spip_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year text NOT NULL CHECK (char_length(academic_year) BETWEEN 1 AND 20),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 20),
  kind text NOT NULL CHECK (kind IN ('income','expense')),
  entry_date date NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 200),
  payee text NOT NULL DEFAULT '' CHECK (char_length(payee) <= 120),
  pv_no text NOT NULL DEFAULT '' CHECK (char_length(pv_no) <= 40),
  receipt_ref text NOT NULL DEFAULT '' CHECK (char_length(receipt_ref) <= 40),
  category text NOT NULL DEFAULT '' CHECK (category IN ('','tlm','inset','repairs','sports','sanitation','admin')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'expense') = (category <> ''))
);
CREATE INDEX spip_entries_term_idx ON public.spip_entries (school_id, academic_year, term, entry_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.spip_plans, public.spip_budgets, public.spip_entries TO authenticated;
GRANT ALL ON public.spip_plans, public.spip_budgets, public.spip_entries TO service_role;

ALTER TABLE public.spip_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spip_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spip_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Heads manage SPIP plans" ON public.spip_plans FOR ALL TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer())
  WITH CHECK (public.is_school_admin(school_id) OR public.is_developer());
CREATE POLICY "Heads manage SPIP budgets" ON public.spip_budgets FOR ALL TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer())
  WITH CHECK (public.is_school_admin(school_id) OR public.is_developer());
CREATE POLICY "Heads read SPIP entries" ON public.spip_entries FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer());
CREATE POLICY "Heads record SPIP entries" ON public.spip_entries FOR INSERT TO authenticated
  WITH CHECK ((public.is_school_admin(school_id) OR public.is_developer()) AND created_by = auth.uid());
CREATE POLICY "Heads remove SPIP entries" ON public.spip_entries FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer());
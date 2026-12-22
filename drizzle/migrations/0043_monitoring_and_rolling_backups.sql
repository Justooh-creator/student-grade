CREATE TABLE public.app_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('crash','sync','scan','other')),
  severity text NOT NULL CHECK (severity IN ('critical','routine')),
  message text NOT NULL,
  route text,
  detail text,
  device text,
  user_id uuid,
  school_id uuid,
  occurrences integer NOT NULL DEFAULT 1,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  alerted_at timestamptz,
  resolved_at timestamptz
);
CREATE INDEX app_incidents_last_seen_idx ON public.app_incidents (last_seen DESC);
CREATE INDEX app_incidents_fingerprint_idx ON public.app_incidents (fingerprint, last_seen DESC);
CREATE INDEX app_incidents_school_idx ON public.app_incidents (school_id);
GRANT SELECT ON public.app_incidents TO authenticated;
GRANT ALL ON public.app_incidents TO service_role;
ALTER TABLE public.app_incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Developer reads incidents" ON public.app_incidents FOR SELECT TO authenticated USING (public.is_developer());

CREATE TABLE public.school_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  school_name text NOT NULL DEFAULT '',
  taken_at timestamptz NOT NULL DEFAULT now(),
  academic_year text NOT NULL DEFAULT '',
  term text NOT NULL DEFAULT '',
  learners integer NOT NULL DEFAULT 0,
  bytes integer NOT NULL DEFAULT 0,
  checksum text NOT NULL,
  payload jsonb NOT NULL
);
CREATE INDEX school_backups_school_idx ON public.school_backups (school_id, taken_at DESC);
GRANT SELECT ON public.school_backups TO authenticated;
GRANT ALL ON public.school_backups TO service_role;
ALTER TABLE public.school_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Head or developer reads school backups" ON public.school_backups FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_developer());

CREATE TABLE public.backup_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  schools integer NOT NULL DEFAULT 0,
  created integer NOT NULL DEFAULT 0,
  unchanged integer NOT NULL DEFAULT 0,
  failed integer NOT NULL DEFAULT 0,
  note text
);
CREATE INDEX backup_runs_ran_at_idx ON public.backup_runs (ran_at DESC);
GRANT SELECT ON public.backup_runs TO authenticated;
GRANT ALL ON public.backup_runs TO service_role;
ALTER TABLE public.backup_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Developer reads backup runs" ON public.backup_runs FOR SELECT TO authenticated USING (public.is_developer());

-- Report a problem from the signed-in account. Repeats within a day are counted on the same row.
CREATE OR REPLACE FUNCTION public.report_incident(_kind text, _message text, _route text DEFAULT NULL, _detail text DEFAULT NULL, _device text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_kind text := CASE WHEN _kind IN ('crash','sync','scan') THEN _kind ELSE 'other' END;
  v_msg text := left(btrim(coalesce(_message, '')), 300);
  v_school uuid;
  v_fp text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  IF v_msg = '' THEN v_msg := 'Unknown problem'; END IF;
  SELECT school_id INTO v_school FROM public.school_members WHERE user_id = v_uid ORDER BY created_at LIMIT 1;
  v_fp := md5(v_kind || '|' || left(regexp_replace(lower(v_msg), '[0-9]+', '#', 'g'), 160));

  UPDATE public.app_incidents
     SET occurrences = occurrences + 1, last_seen = now()
   WHERE id = (
     SELECT id FROM public.app_incidents
      WHERE fingerprint = v_fp AND resolved_at IS NULL AND last_seen > now() - interval '24 hours'
        AND ((v_school IS NOT NULL AND school_id = v_school) OR (v_school IS NULL AND user_id = v_uid))
      ORDER BY last_seen DESC LIMIT 1)
  RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN RETURN jsonb_build_object('id', v_id, 'alert', false); END IF;

  INSERT INTO public.app_incidents (fingerprint, kind, severity, message, route, detail, device, user_id, school_id)
  VALUES (v_fp, v_kind, CASE WHEN v_kind IN ('crash','sync') THEN 'critical' ELSE 'routine' END, v_msg,
          left(_route, 120), left(_detail, 2000), left(_device, 200), v_uid, v_school)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('id', v_id, 'alert', v_kind IN ('crash','sync'));
END $$;
REVOKE ALL ON FUNCTION public.report_incident(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_incident(text, text, text, text, text) TO authenticated;

-- One school's records as an EduReport backup file, with attendance, fees and SPIP beside it.
CREATE OR REPLACE FUNCTION public.build_school_backup(_school uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'format', 'edureport-backup',
    'version', 3,
    'schoolId', s.id,
    'termKey', NULL,
    'data', jsonb_build_object(
      'school', coalesce(s.details, '{}'::jsonb) || jsonb_build_object('name', coalesce(nullif(s.details->>'name', ''), s.name)),
      'students', coalesce((SELECT jsonb_agg(st.data ORDER BY st.id) FROM public.school_students st WHERE st.school_id = s.id), '[]'::jsonb)),
    'extras', jsonb_build_object(
      'attendance', coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.attendance_date, a.class_id) FROM public.daily_attendance a WHERE a.school_id = s.id), '[]'::jsonb),
      'earlyLearners', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.id) FROM public.attendance_early_learners e WHERE e.school_id = s.id), '[]'::jsonb),
      'feeItems', coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.fee_items f WHERE f.school_id = s.id), '[]'::jsonb),
      'feePayments', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.fee_payments p WHERE p.school_id = s.id), '[]'::jsonb),
      'feeProfiles', coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.learner_id) FROM public.learner_fee_profiles l WHERE l.school_id = s.id), '[]'::jsonb),
      'spipPlans', coalesce((SELECT jsonb_agg(to_jsonb(sp) ORDER BY sp.academic_year, sp.term) FROM public.spip_plans sp WHERE sp.school_id = s.id), '[]'::jsonb),
      'spipBudgets', coalesce((SELECT jsonb_agg(to_jsonb(sb) ORDER BY sb.academic_year, sb.term, sb.category) FROM public.spip_budgets sb WHERE sb.school_id = s.id), '[]'::jsonb),
      'spipEntries', coalesce((SELECT jsonb_agg(to_jsonb(se) ORDER BY se.id) FROM public.spip_entries se WHERE se.school_id = s.id), '[]'::jsonb)))
  FROM public.schools s WHERE s.id = _school
$$;
REVOKE ALL ON FUNCTION public.build_school_backup(uuid) FROM PUBLIC, anon, authenticated;

-- Nightly: copy every staffed school whose records changed, then trim to the newest 7 copies
-- per school while always keeping the last copy of each term.
CREATE OR REPLACE FUNCTION public.run_school_backups()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  r record;
  v_payload jsonb;
  v_sum text;
  v_last text;
  v_schools int := 0; v_created int := 0; v_same int := 0; v_failed int := 0;
  v_note text;
BEGIN
  FOR r IN SELECT s.id, s.name, s.details FROM public.schools s
            WHERE EXISTS (SELECT 1 FROM public.school_members m WHERE m.school_id = s.id) ORDER BY s.id LOOP
    v_schools := v_schools + 1;
    BEGIN
      v_payload := public.build_school_backup(r.id);
      v_sum := md5(v_payload::text);
      SELECT checksum INTO v_last FROM public.school_backups WHERE school_id = r.id ORDER BY taken_at DESC LIMIT 1;
      IF v_last IS NOT DISTINCT FROM v_sum THEN
        v_same := v_same + 1;
      ELSE
        INSERT INTO public.school_backups (school_id, school_name, academic_year, term, learners, bytes, checksum, payload)
        VALUES (r.id, coalesce(nullif(r.details->>'name', ''), r.name, ''), coalesce(r.details->>'academicYear', ''), coalesce(r.details->>'term', ''),
                jsonb_array_length(v_payload->'data'->'students'), octet_length(v_payload::text), v_sum,
                v_payload || jsonb_build_object('createdAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
        v_created := v_created + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_failed := v_failed + 1;
      v_note := left(coalesce(v_note || '; ', '') || coalesce(r.name, r.id::text) || ': ' || SQLERRM, 500);
    END;
  END LOOP;

  DELETE FROM public.school_backups b USING (
    SELECT id,
           row_number() OVER (PARTITION BY school_id ORDER BY taken_at DESC) AS recent,
           row_number() OVER (PARTITION BY school_id, academic_year, term ORDER BY taken_at DESC) AS in_term
      FROM public.school_backups) k
   WHERE b.id = k.id AND k.recent > 7 AND k.in_term > 1;

  INSERT INTO public.backup_runs (schools, created, unchanged, failed, note) VALUES (v_schools, v_created, v_same, v_failed, v_note);
  DELETE FROM public.backup_runs WHERE id NOT IN (SELECT id FROM public.backup_runs ORDER BY ran_at DESC LIMIT 90);
  RETURN jsonb_build_object('schools', v_schools, 'created', v_created, 'unchanged', v_same, 'failed', v_failed);
END $$;
REVOKE ALL ON FUNCTION public.run_school_backups() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_school_backups() TO service_role;

-- Counts shared by the developer panel and the daily summary.
CREATE OR REPLACE FUNCTION public.health_counts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'open', (SELECT count(*) FROM public.app_incidents WHERE resolved_at IS NULL),
    'open_critical', (SELECT count(*) FROM public.app_incidents WHERE resolved_at IS NULL AND severity = 'critical'),
    'new_24h', (SELECT count(*) FROM public.app_incidents WHERE first_seen > now() - interval '24 hours'),
    'critical_24h', (SELECT count(*) FROM public.app_incidents WHERE first_seen > now() - interval '24 hours' AND severity = 'critical'),
    'schools_24h', (SELECT count(DISTINCT school_id) FROM public.app_incidents WHERE last_seen > now() - interval '24 hours' AND school_id IS NOT NULL),
    'pending_clashes', (SELECT count(*) FROM public.school_sync_conflicts WHERE resolved_at IS NULL)
                     + (SELECT count(*) FROM public.student_sync_conflicts WHERE resolved_at IS NULL),
    'last_backup_at', (SELECT max(ran_at) FROM public.backup_runs),
    'last_backup_failed', coalesce((SELECT failed FROM public.backup_runs ORDER BY ran_at DESC LIMIT 1), 0),
    'schools_backed_up', (SELECT count(DISTINCT school_id) FROM public.school_backups),
    'staffed_schools', (SELECT count(DISTINCT school_id) FROM public.school_members),
    'backup_copies', (SELECT count(*) FROM public.school_backups),
    'backup_bytes', coalesce((SELECT pg_total_relation_size('public.school_backups')), 0))
$$;
REVOKE ALL ON FUNCTION public.health_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.health_counts() TO service_role;

CREATE OR REPLACE FUNCTION public.dev_health_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Only the developer can view app health.'; END IF;
  RETURN jsonb_build_object(
    'counts', public.health_counts(),
    'incidents', coalesce((
      SELECT jsonb_agg(x ORDER BY x.last_seen DESC) FROM (
        SELECT i.id, i.kind, i.severity, i.message, i.route, i.device, i.occurrences, i.first_seen, i.last_seen, i.resolved_at,
               coalesce(nullif(s.details->>'name', ''), s.name, 'No school yet') AS school,
               coalesce(nullif(p.display_name, ''), p.email, 'Unknown') AS person
          FROM public.app_incidents i
          LEFT JOIN public.schools s ON s.id = i.school_id
          LEFT JOIN public.profiles p ON p.id = i.user_id
         ORDER BY i.last_seen DESC LIMIT 40) x), '[]'::jsonb),
    'backups', coalesce((
      SELECT jsonb_agg(y ORDER BY y.school) FROM (
        SELECT b.school_id, max(b.school_name) AS school, count(*) AS copies, max(b.taken_at) AS latest_at,
               (array_agg(b.id ORDER BY b.taken_at DESC))[1] AS latest_id,
               (array_agg(b.learners ORDER BY b.taken_at DESC))[1] AS learners,
               (array_agg(b.academic_year || ' ' || b.term ORDER BY b.taken_at DESC))[1] AS term
          FROM public.school_backups b GROUP BY b.school_id) y), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.dev_health_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_health_overview() TO authenticated;

CREATE OR REPLACE FUNCTION public.dev_resolve_incidents(_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Only the developer can clear incidents.'; END IF;
  UPDATE public.app_incidents SET resolved_at = now() WHERE resolved_at IS NULL AND (_ids IS NULL OR id = ANY(_ids));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.dev_resolve_incidents(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_resolve_incidents(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.dev_run_backups()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_developer() THEN RAISE EXCEPTION 'Only the developer can run backups.'; END IF;
  RETURN public.run_school_backups();
END $$;
REVOKE ALL ON FUNCTION public.dev_run_backups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_run_backups() TO authenticated;
CREATE OR REPLACE FUNCTION public.term_order(_key text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT coalesce(substring(_key from '^([0-9]{4})')::int, 0) * 10 + coalesce(substring(_key from 'Term ([123])$')::int, 0)
$$;

CREATE OR REPLACE FUNCTION public.term_pesewas(_v text)
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN m IS NULL THEN 0
    ELSE left(split_part(m, '.', 1), 12)::bigint * 100 + rpad(left(split_part(m, '.', 2), 2), 2, '0')::bigint END
  FROM (SELECT substring(replace(coalesce(_v, ''), ',', '') from '[0-9]+(\.[0-9]+)?') AS m) x
$$;

CREATE OR REPLACE FUNCTION public.term_rolled_fees(_f jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE owed bigint; nxt text; o jsonb := '{}'::jsonb;
BEGIN
  IF jsonb_typeof(_f) IS DISTINCT FROM 'object' THEN RETURN NULL; END IF;
  owed := public.term_pesewas(_f->>'arrears') + public.term_pesewas(_f->>'levies')
    + coalesce((SELECT sum(public.term_pesewas(i->>'amount'))
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_f->'items') = 'array' THEN _f->'items' ELSE '[]'::jsonb END) i
        WHERE jsonb_typeof(i) = 'object'), 0);
  nxt := btrim(coalesce(_f->>'nextTerm', ''), E' \t\n\r');
  IF owed > 0 THEN o := o || jsonb_build_object('arrears', (owed / 100)::text || '.' || lpad((owed % 100)::text, 2, '0')); END IF;
  IF nxt <> '' THEN o := o || jsonb_build_object('levies', nxt); END IF;
  IF o = '{}'::jsonb THEN RETURN NULL; END IF;
  RETURN o;
END $$;

CREATE OR REPLACE FUNCTION public.term_has_work(_r jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT EXISTS (
      SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(_r->'scores') = 'object' THEN _r->'scores' ELSE '{}'::jsonb END) s,
        jsonb_each(CASE WHEN jsonb_typeof(s.value) = 'object' THEN s.value ELSE '{}'::jsonb END) f
      WHERE f.value <> 'null'::jsonb AND f.value <> '""'::jsonb)
    OR coalesce(_r->>'attendance', '') <> '' OR coalesce(_r->>'conduct', '') <> '' OR coalesce(_r->>'interest', '') <> ''
    OR coalesce(_r->>'remark', '') <> '' OR coalesce(_r->>'headRemark', '') <> '' OR coalesce(_r->>'promotion', '') <> ''
$$;

CREATE OR REPLACE FUNCTION public.term_swap_student(_data jsonb, _old text, _new text, _forward boolean, _discard boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE f text[] := ARRAY['scores','attendance','conduct','interest','remark','headRemark','promotion','fees'];
  k text; stash jsonb := '{}'::jsonb; terms jsonb; nxt jsonb; load jsonb; rf jsonb;
BEGIN
  terms := CASE WHEN jsonb_typeof(_data->'terms') = 'object' THEN _data->'terms' ELSE '{}'::jsonb END;
  nxt := _data - 'terms';
  FOREACH k IN ARRAY f LOOP
    IF _data ? k THEN stash := stash || jsonb_build_object(k, _data->k); nxt := nxt - k; END IF;
  END LOOP;
  load := CASE WHEN jsonb_typeof(terms->_new) = 'object' THEN terms->_new ELSE NULL END;
  terms := (terms - _old) - _new;
  IF NOT _discard AND stash <> '{}'::jsonb THEN terms := terms || jsonb_build_object(_old, stash); END IF;
  IF load IS NULL THEN
    load := '{}'::jsonb;
    IF _forward THEN
      rf := public.term_rolled_fees(stash->'fees');
      IF rf IS NOT NULL THEN load := jsonb_build_object('fees', rf); END IF;
    END IF;
  END IF;
  nxt := nxt || load;
  IF terms <> '{}'::jsonb THEN nxt := nxt || jsonb_build_object('terms', terms); END IF;
  RETURN nxt;
END $$;

CREATE OR REPLACE FUNCTION public.switch_school_term(_school uuid, _term text, _year text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.schools; old_key text; new_key text; fwd boolean; discard boolean := false; closed jsonb; n integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF NOT (public.is_school_admin(_school) OR public.is_developer()) THEN
    RAISE EXCEPTION 'Only the headteacher can change the term' USING ERRCODE = '42501';
  END IF;
  IF _term IS NULL OR _term NOT IN ('Term 1','Term 2','Term 3') OR _year IS NULL OR _year !~ '^[0-9]{4}/[0-9]{4}$' THEN
    RAISE EXCEPTION 'Invalid term or academic year';
  END IF;
  SELECT * INTO s FROM public.schools WHERE id = _school FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'School not found'; END IF;
  old_key := coalesce(nullif(s.details->>'academicYear', ''), '2026/2027') || ' ' || coalesce(nullif(s.details->>'term', ''), 'Term 1');
  new_key := _year || ' ' || _term;
  closed := CASE WHEN jsonb_typeof(s.details->'closedTerms') = 'array' THEN s.details->'closedTerms' ELSE '[]'::jsonb END;
  IF old_key = new_key THEN
    RETURN jsonb_build_object('changed', false, 'term_key', new_key, 'closed', closed ? new_key, 'learners', 0);
  END IF;
  fwd := public.term_order(new_key) > public.term_order(old_key);
  IF fwd THEN
    IF NOT closed ? old_key THEN closed := closed || to_jsonb(old_key); END IF;
  ELSE
    discard := NOT EXISTS (SELECT 1 FROM public.school_students WHERE school_id = _school AND public.term_has_work(data));
    IF discard AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(closed) c WHERE c <> new_key AND public.term_order(c) > public.term_order(new_key)
    ) THEN
      closed := closed - new_key;
    END IF;
  END IF;
  UPDATE public.school_students
    SET data = public.term_swap_student(data, old_key, new_key, fwd, discard), updated_at = now(), updated_by = auth.uid()
    WHERE school_id = _school;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.schools
    SET details = details || jsonb_build_object('term', _term, 'academicYear', _year, 'closedTerms', closed), updated_at = now()
    WHERE id = _school;
  RETURN jsonb_build_object('changed', true, 'term_key', new_key, 'closed', closed ? new_key, 'learners', n);
END $$;

REVOKE EXECUTE ON FUNCTION public.switch_school_term(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.switch_school_term(uuid, text, text) TO authenticated, service_role;
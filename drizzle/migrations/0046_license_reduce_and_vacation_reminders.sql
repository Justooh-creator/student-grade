CREATE OR REPLACE FUNCTION public.dev_set_school_license(_school uuid, _action text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  ELSIF _action = 'reduce' THEN
    -- Shorten an active dated license by 10 days; it can reach "now" but never go further back.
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

CREATE OR REPLACE FUNCTION public.sync_school_changes(_school uuid, _ops jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE cur_details jsonb; cur_name text; res jsonb; merged jsonb; c jsonb; cpath text[]; nm text;
 allowed jsonb; denied jsonb := '[]'::jsonb; uid uuid := auth.uid(); authoritative boolean;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
 IF _school IS NULL OR NOT public.is_school_member(_school) THEN
  RAISE EXCEPTION 'You are not a member of this school' USING ERRCODE = '42501';
 END IF;
 IF jsonb_typeof(_ops) IS DISTINCT FROM 'array' OR jsonb_array_length(_ops) > 400 THEN
  RAISE EXCEPTION 'Invalid sync batch';
 END IF;
 SELECT details, name INTO cur_details, cur_name FROM public.schools WHERE id = _school FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'School not found' USING ERRCODE = '42501'; END IF;
 authoritative := public.is_school_admin(_school) OR public.is_developer();
 IF NOT authoritative THEN
  SELECT coalesce(jsonb_agg(o ORDER BY ord) FILTER (WHERE NOT locked), '[]'::jsonb),
   coalesce(jsonb_agg(jsonb_build_object('p', o->'p', 'reason', 'head-only') ORDER BY ord) FILTER (WHERE locked), '[]'::jsonb)
  INTO allowed, denied FROM (
   SELECT value AS o, ordinality AS ord,
    (jsonb_typeof(value->'p') = 'array' AND coalesce(value->'p'->>0, '') = ANY (ARRAY[
    'name','address','contactPhone','contactEmail','motto','emisCode','streams','region','district',
    'term','academicYear','headTeacher','vacationDate','reopeningDate','totalAttendance',
    'closedTerms','classAssignments','subjectAssignments','vacationReminders'])) AS locked
   FROM jsonb_array_elements(_ops) WITH ORDINALITY
  ) t;
  _ops := allowed;
 END IF;
 IF authoritative THEN res := public.merge_head_school_ops(cur_details, _ops);
 ELSE res := public.merge_school_ops(cur_details, _ops); END IF;
 merged := res->'data';
 IF merged IS DISTINCT FROM cur_details THEN
  nm := CASE WHEN coalesce(trim(merged->>'name'), '') <> '' THEN left(merged->>'name', 200) ELSE cur_name END;
  UPDATE public.schools SET details = merged, name = nm, updated_at = now() WHERE id = _school
   RETURNING details, name INTO merged, cur_name;
 ELSE merged := cur_details; END IF;
 FOR c IN SELECT value FROM jsonb_array_elements(res->'conflicts') LOOP
  cpath := ARRAY(SELECT jsonb_array_elements_text(c->'p'));
  IF NOT EXISTS (SELECT 1 FROM public.school_sync_conflicts WHERE school_id = _school AND path = cpath
   AND local_value = c->'local' AND raised_by = uid AND resolved_at IS NULL) THEN
   INSERT INTO public.school_sync_conflicts(school_id,path,base_value,cloud_value,local_value,raised_by)
    VALUES(_school,cpath,c->'base',c->'cloud',c->'local',uid);
  END IF;
 END LOOP;
 RETURN jsonb_build_object('data',merged,'name',cur_name,'conflicts',res->'conflicts','invalid',(res->'invalid') || denied);
END $function$;
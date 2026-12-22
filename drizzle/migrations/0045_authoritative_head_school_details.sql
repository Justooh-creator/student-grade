CREATE OR REPLACE FUNCTION public.merge_head_school_ops(_details jsonb, _ops jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO public AS $$
DECLARE d jsonb := CASE WHEN jsonb_typeof(_details) = 'object' THEN _details ELSE '{}'::jsonb END;
 op jsonb; res jsonb; clash jsonb; bad jsonb := '[]'::jsonb;
BEGIN
 IF jsonb_typeof(_ops) IS DISTINCT FROM 'array' THEN
  RETURN jsonb_build_object('data', d, 'conflicts', '[]'::jsonb, 'invalid', bad);
 END IF;
 FOR op IN SELECT value FROM jsonb_array_elements(_ops) LOOP
  res := public.merge_school_ops(d, jsonb_build_array(op));
  clash := res->'conflicts'->0;
  IF clash IS NOT NULL THEN
   res := public.merge_school_ops(d, jsonb_build_array(op || jsonb_build_object('b', clash->'cloud')));
  END IF;
  d := res->'data'; bad := bad || (res->'invalid');
 END LOOP;
 RETURN jsonb_build_object('data', d, 'conflicts', '[]'::jsonb, 'invalid', bad);
END $$;
REVOKE ALL ON FUNCTION public.merge_head_school_ops(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_head_school_ops(jsonb,jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_school_changes(_school uuid, _ops jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO public AS $$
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
    'closedTerms','classAssignments','subjectAssignments'])) AS locked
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
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_school_changes(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_school_changes(uuid,jsonb) TO authenticated;
-- Run against the live schema; every fixture and conflict is rolled back.
DO $test$
DECLARE
  school uuid;
  teacher uuid;
  previous_claims text := current_setting('request.jwt.claims', true);
  answer jsonb;
  stored jsonb;
  candidate jsonb;
  fixture text := 'name-guard-regression-' || gen_random_uuid()::text;
BEGIN
  SELECT school_id, user_id INTO school, teacher
  FROM public.school_members WHERE role = 'headteacher' LIMIT 1;
  IF school IS NULL THEN RAISE EXCEPTION 'Name guard tests need a school head'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', teacher, 'role', 'authenticated')::text, true);
  BEGIN
    answer := public.sync_student_changes(school, jsonb_build_array(jsonb_build_object(
      'id', fixture, 'create', true, 'classId', 'b4', 'ops', jsonb_build_array(
        jsonb_build_object('p', ARRAY['name'], 'b', NULL, 'v', 'Ama Mensah'),
        jsonb_build_object('p', ARRAY['admissionNo'], 'b', NULL, 'v', '4156'),
        jsonb_build_object('p', ARRAY['scores','Mathematics','test1'], 'b', NULL, 'v', 17)
      ))));
    IF answer #>> '{results,0,data,name}' IS DISTINCT FROM 'Ama Mensah'
       OR answer #> '{results,0,conflicts}' IS DISTINCT FROM '[]'::jsonb THEN
      RAISE EXCEPTION 'First sync must save the real name without a placeholder conflict';
    END IF;

    answer := public.sync_student_changes(school, jsonb_build_array(jsonb_build_object(
      'id', fixture, 'ops', jsonb_build_array(jsonb_build_object('p', ARRAY['name'], 'b', 'Ama Mensah', 'v', NULL)))));
    SELECT data INTO stored FROM public.school_students WHERE id = fixture;
    IF stored->>'name' IS DISTINCT FROM 'Learner 4156'
       OR answer #>> '{results,0,data,name}' IS DISTINCT FROM 'Learner 4156'
       OR stored #> '{scores,Mathematics,test1}' IS DISTINCT FROM '17'::jsonb THEN
      RAISE EXCEPTION 'Cleared name must return Learner 4156 and preserve SBA';
    END IF;

    FOR candidate IN SELECT value FROM jsonb_array_elements('[null,"","   ","\t\n",42,{},[]]'::jsonb) LOOP
      UPDATE public.school_students SET data = jsonb_set(data, '{name}', candidate) WHERE id = fixture;
      SELECT data INTO stored FROM public.school_students WHERE id = fixture;
      IF stored->>'name' IS DISTINCT FROM 'Learner 4156' THEN
        RAISE EXCEPTION 'Invalid name must become Learner 4156: %', candidate;
      END IF;
    END LOOP;

    UPDATE public.school_students SET data = data - 'name' - 'admissionNo' WHERE id = fixture;
    SELECT data INTO stored FROM public.school_students WHERE id = fixture;
    IF stored->>'name' IS DISTINCT FROM 'Learner ' || fixture THEN
      RAISE EXCEPTION 'Missing admission number must fall back to the learner ID';
    END IF;

    UPDATE public.school_students SET data = jsonb_set(data, '{name}', '"  Ama Mensah  "') WHERE id = fixture;
    SELECT data INTO stored FROM public.school_students WHERE id = fixture;
    IF stored->>'name' IS DISTINCT FROM '  Ama Mensah  ' THEN
      RAISE EXCEPTION 'Valid existing names must stay unchanged';
    END IF;

    answer := public.sync_student_changes(school, jsonb_build_array(jsonb_build_object(
      'id', fixture || '-empty', 'create', true, 'classId', 'b4', 'ops', '[]'::jsonb)));
    IF answer #>> '{results,0,data,name}' IS DISTINCT FROM 'Learner ' || fixture || '-empty' THEN
      RAISE EXCEPTION 'Empty first sync must return a guarded name';
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'ZT001', MESSAGE = 'All name guard tests passed; discard fixtures';
  EXCEPTION WHEN SQLSTATE 'ZT001' THEN
    NULL;
  END;
  PERFORM set_config('request.jwt.claims', coalesce(previous_claims, ''), true);
  IF EXISTS (SELECT 1 FROM public.school_students WHERE id IN (fixture, fixture || '-empty')) THEN
    RAISE EXCEPTION 'Regression fixtures must not persist';
  END IF;
END $test$;
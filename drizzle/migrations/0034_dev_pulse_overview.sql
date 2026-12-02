CREATE OR REPLACE FUNCTION public.dev_pulse_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_teachers integer;
  v_new_teachers_7d integer;
  v_connected_teachers integer;
  v_active_schools integer;
  v_total_learners integer;
  v_push_users integer;
  v_push_devices integer;
BEGIN
  IF NOT public.is_developer() THEN
    RAISE EXCEPTION 'Only the developer can view platform pulse.';
  END IF;

  SELECT count(*)::int INTO v_total_teachers FROM public.profiles;
  SELECT count(*)::int INTO v_new_teachers_7d FROM public.profiles WHERE created_at >= now() - interval '7 days';
  SELECT count(DISTINCT user_id)::int INTO v_connected_teachers FROM public.school_members;
  SELECT count(DISTINCT school_id)::int INTO v_active_schools FROM public.school_members;
  SELECT count(*)::int INTO v_total_learners FROM public.school_students;
  SELECT count(DISTINCT user_id)::int, count(*)::int
    INTO v_push_users, v_push_devices
    FROM public.push_subscriptions;

  RETURN jsonb_build_object(
    'total_teachers', v_total_teachers,
    'new_teachers_7d', v_new_teachers_7d,
    'connected_teachers', v_connected_teachers,
    'unconnected_teachers', GREATEST(0, v_total_teachers - v_connected_teachers),
    'active_schools', v_active_schools,
    'total_learners', v_total_learners,
    'push_users', v_push_users,
    'push_devices', v_push_devices
  );
END;
$$;

REVOKE ALL ON FUNCTION public.dev_pulse_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_pulse_overview() TO authenticated, service_role;
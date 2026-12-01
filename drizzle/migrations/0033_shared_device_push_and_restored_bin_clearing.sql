CREATE OR REPLACE FUNCTION public.register_device_push(_endpoint text, _p256dh text, _auth text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE uid uuid := auth.uid(); sid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF _endpoint IS NULL OR _endpoint !~ '^https://' OR length(_endpoint) > 4096
     OR _p256dh IS NULL OR length(_p256dh) NOT BETWEEN 16 AND 256
     OR _auth IS NULL OR length(_auth) NOT BETWEEN 16 AND 256 THEN
    RAISE EXCEPTION 'Invalid phone alert registration';
  END IF;
  SELECT school_id INTO sid FROM public.school_members WHERE user_id = uid;
  INSERT INTO public.push_subscriptions(user_id, school_id, endpoint, p256dh, auth, updated_at)
    VALUES(uid, sid, _endpoint, _p256dh, _auth, now())
  ON CONFLICT(endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, school_id = EXCLUDED.school_id,
    p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, updated_at = now()
  WHERE public.push_subscriptions.user_id = uid
     OR (public.push_subscriptions.p256dh = EXCLUDED.p256dh AND public.push_subscriptions.auth = EXCLUDED.auth);
  IF NOT FOUND THEN RAISE EXCEPTION 'Device keys do not match' USING ERRCODE = '42501'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.register_device_push(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_device_push(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.empty_student_bin(_school uuid DEFAULT NULL::uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE affected integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF _school IS NULL THEN
    IF NOT public.is_developer() THEN RAISE EXCEPTION 'Developer only' USING ERRCODE = '42501'; END IF;
    DELETE FROM public.student_deletions WHERE id IS NOT NULL;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.school_members WHERE school_id = _school AND user_id = auth.uid() AND role = 'headteacher') THEN
      RAISE EXCEPTION 'Headteacher only' USING ERRCODE = '42501';
    END IF;
    UPDATE public.student_deletions SET head_hidden_at = now() WHERE school_id = _school AND head_hidden_at IS NULL;
  END IF;
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;
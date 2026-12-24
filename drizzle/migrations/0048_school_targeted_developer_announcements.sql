ALTER TABLE public.developer_announcements ADD COLUMN school_id uuid REFERENCES public.schools(id);
CREATE INDEX developer_announcements_school_id_idx ON public.developer_announcements(school_id);
CREATE OR REPLACE FUNCTION public.announcement_matches_user(_audience text, _school uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT _user IS NOT NULL
 AND (_school IS NULL OR EXISTS (SELECT 1 FROM public.school_members m WHERE m.user_id=_user AND m.school_id=_school))
 AND (_audience='all'
 OR (_audience='heads' AND EXISTS (SELECT 1 FROM public.school_members m WHERE m.user_id=_user AND m.role='headteacher' AND (_school IS NULL OR m.school_id=_school)))
 OR (_audience='unverified' AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=_user AND u.email_confirmed_at IS NULL)));
$$;
REVOKE ALL ON FUNCTION public.announcement_matches_user(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.list_my_announcements()
RETURNS SETOF public.developer_announcements LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT a.* FROM public.developer_announcements a
 WHERE a.active AND public.announcement_matches_user(a.audience,a.school_id,(SELECT auth.uid()))
 AND NOT EXISTS (SELECT 1 FROM public.announcement_dismissals d WHERE d.user_id=(SELECT auth.uid()) AND d.announcement_id=a.id AND d.revision=a.revision)
 ORDER BY a.created_at DESC;
$$;
CREATE OR REPLACE FUNCTION public.ring_announcement_topics()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE changed jsonb; recipient uuid;
BEGIN
 IF TG_OP='INSERT' THEN
 SELECT coalesce(jsonb_agg(to_jsonb(n)),'[]'::jsonb) INTO changed FROM new_rows n;
 ELSIF TG_OP='DELETE' THEN
 SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) INTO changed FROM old_rows o;
 ELSE
 SELECT coalesce((SELECT jsonb_agg(to_jsonb(o)) FROM old_rows o),'[]'::jsonb) || coalesce((SELECT jsonb_agg(to_jsonb(n)) FROM new_rows n),'[]'::jsonb) INTO changed;
 END IF;
 FOR recipient IN
 SELECT DISTINCT u.id FROM auth.users u CROSS JOIN LATERAL jsonb_array_elements(changed) c(value)
 WHERE coalesce((c.value->>'active')::boolean,false)
 AND public.announcement_matches_user(c.value->>'audience',(c.value->>'school_id')::uuid,u.id)
 LOOP
 PERFORM realtime.send('{}'::jsonb,'announcement_changed','announcements:' || recipient::text,true);
 END LOOP;
 RETURN NULL;
END;
$$;
CREATE FUNCTION public.dev_announcement_push_targets(_announcement uuid, _after uuid DEFAULT NULL)
RETURNS SETOF public.push_subscriptions LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NOT public.is_developer() THEN RAISE EXCEPTION 'Developer only' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT s.* FROM public.push_subscriptions s
 JOIN public.developer_announcements a ON a.id=_announcement
 WHERE a.active AND public.announcement_matches_user(a.audience,a.school_id,s.user_id)
 AND (_after IS NULL OR s.id>_after)
 ORDER BY s.id LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.dev_announcement_push_targets(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.dev_announcement_push_targets(uuid,uuid) TO authenticated;
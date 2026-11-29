CREATE OR REPLACE FUNCTION public.dev_registration_list(_search text DEFAULT ''::text, _offset integer DEFAULT 0, _filter text DEFAULT 'all'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_developer() THEN RAISE EXCEPTION 'Developer access required' USING ERRCODE='42501'; END IF;
 WITH accounts AS (
 SELECT u.id, coalesce(p.display_name,'') AS display_name, coalesce(u.email,'') AS email,
 u.created_at, u.email_confirmed_at IS NOT NULL AS verified,
 coalesce(m.role,'individual') AS role, coalesce(s.name,'') AS school_name,
 m.school_id IS NOT NULL AS has_school,
 coalesce((SELECT count(*) FROM public.push_subscriptions ps WHERE ps.user_id=u.id),0)::integer AS notification_count
 FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id
 LEFT JOIN LATERAL (SELECT sm.school_id, sm.role FROM public.school_members sm WHERE sm.user_id=u.id ORDER BY sm.created_at, sm.id LIMIT 1) m ON true
 LEFT JOIN public.schools s ON s.id=m.school_id
 ), filtered AS (
 SELECT * FROM accounts WHERE (length(trim(coalesce(_search,'')))=0 OR
 strpos(lower(display_name || ' ' || email || ' ' || school_name),lower(left(trim(_search),100)))>0)
 AND (coalesce(_filter,'all') <> 'no-school' OR NOT has_school)
 ), page AS (SELECT * FROM filtered ORDER BY created_at DESC,id LIMIT 8 OFFSET greatest(0,least(coalesce(_offset,0),1000000)))
 SELECT jsonb_build_object(
 'total',(SELECT count(*) FROM accounts),
 'this_week',(SELECT count(*) FROM accounts WHERE created_at >= date_trunc('week',now())),
 'no_school',(SELECT count(*) FROM accounts WHERE NOT has_school),
 'push_users',(SELECT count(*) FROM accounts WHERE notification_count > 0),
 'push_devices',(SELECT coalesce(sum(notification_count),0) FROM accounts),
 'matched',(SELECT count(*) FROM filtered),
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY created_at DESC,id) FROM page),'[]'::jsonb)) INTO result;
 RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public.ring_announcement_topics()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE changed jsonb; recipient uuid;
BEGIN
 IF TG_OP = 'INSERT' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(n)),'[]'::jsonb) INTO changed FROM new_rows n;
 ELSIF TG_OP = 'DELETE' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) INTO changed FROM old_rows o;
 ELSE
   SELECT coalesce((SELECT jsonb_agg(to_jsonb(o)) FROM old_rows o),'[]'::jsonb) ||
          coalesce((SELECT jsonb_agg(to_jsonb(n)) FROM new_rows n),'[]'::jsonb) INTO changed;
 END IF;
 FOR recipient IN
   SELECT DISTINCT u.id FROM auth.users u
   CROSS JOIN LATERAL jsonb_array_elements(changed) AS c(value)
   WHERE coalesce((c.value->>'active')::boolean,false)
     AND (c.value->>'audience' = 'all'
       OR (c.value->>'audience' = 'heads' AND EXISTS (SELECT 1 FROM public.school_members m WHERE m.user_id=u.id AND m.role='headteacher'))
       OR (c.value->>'audience' = 'unverified' AND u.email_confirmed_at IS NULL))
 LOOP
   PERFORM realtime.send('{}'::jsonb, 'announcement_changed', 'announcements:' || recipient::text, true);
 END LOOP;
 RETURN NULL;
END $function$;

REVOKE EXECUTE ON FUNCTION public.ring_announcement_topics() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ring_announcement_topics() TO authenticated, service_role;

CREATE TRIGGER announcement_ring_insert
AFTER INSERT ON public.developer_announcements
REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.ring_announcement_topics();

CREATE TRIGGER announcement_ring_update
AFTER UPDATE ON public.developer_announcements
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.ring_announcement_topics();

CREATE TRIGGER announcement_ring_delete
AFTER DELETE ON public.developer_announcements
REFERENCING OLD TABLE AS old_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.ring_announcement_topics();

CREATE POLICY "Teachers receive their own announcement doorbells"
ON realtime.messages FOR SELECT TO authenticated
USING (realtime.topic() = 'announcements:' || (select auth.uid())::text);

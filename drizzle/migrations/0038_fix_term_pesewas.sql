CREATE OR REPLACE FUNCTION public.term_pesewas(_v text)
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN m IS NULL OR m = '' THEN 0
    ELSE left(split_part(m, '.', 1), 12)::bigint * 100 + rpad(left(split_part(m, '.', 2), 2), 2, '0')::bigint END
  FROM (SELECT substring(replace(coalesce(_v, ''), ',', '') from '[0-9]+(?:\.[0-9]+)?') AS m) x
$$;
-- Runs with the caller's rights on purpose: inside the developer tools, gift codes and print
-- recording (SECURITY DEFINER) and for confirmed payments (service role), current_user is not
-- an app sign-in role, so only direct edits from the app are held back.
CREATE OR REPLACE FUNCTION public.guard_school_license()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.license_expires_at := OLD.license_expires_at;
    NEW.license_permanent := OLD.license_permanent;
    NEW.license_terms := OLD.license_terms;
    NEW.print_term_key := OLD.print_term_key;
    NEW.first_printed_at := OLD.first_printed_at;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_school_license BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.guard_school_license();
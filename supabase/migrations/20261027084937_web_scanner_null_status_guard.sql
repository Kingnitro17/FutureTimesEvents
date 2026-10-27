DO $$ DECLARE definition text; hardened text;
BEGIN
 SELECT pg_get_functiondef('public.scan_web_ticket(text,uuid,text)'::regprocedure) INTO definition;
 hardened:=replace(definition,'v_ticket.status<>''issued''','v_ticket.status IS DISTINCT FROM ''issued''');
 IF hardened=definition THEN RAISE EXCEPTION 'Expected scanner status check was not found'; END IF;
 EXECUTE hardened;
END $$;

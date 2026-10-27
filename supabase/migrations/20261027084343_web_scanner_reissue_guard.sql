-- A reissued token supersedes the previously stored app credential.
DO $$ DECLARE definition text; hardened text;
BEGIN
 SELECT pg_get_functiondef('public.scan_web_ticket(text,uuid,text)'::regprocedure) INTO definition;
 hardened:=replace(definition,'qr_code=v_clean AND v_clean<>ticket_number','qr_code=v_clean AND qr_token_hash IS NULL AND v_clean<>ticket_number');
 IF hardened=definition THEN RAISE EXCEPTION 'Expected scanner implementation was not found'; END IF;
 EXECUTE hardened;
END $$;

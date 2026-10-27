-- Independent web entry point: supports app QR payloads and web credential hashes.
CREATE OR REPLACE FUNCTION public.scan_web_ticket(p_qr_payload text,p_event_id uuid,p_gate text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_user uuid:=auth.uid();v_role text;v_event public.events%rowtype;v_ticket public.tickets%rowtype;v_clean text:=trim(p_qr_payload);v_hash text;v_result text;v_scan uuid;v_time timestamptz:=now();
BEGIN
 SELECT role INTO v_role FROM public.profiles WHERE id=v_user AND account_status='active';
 IF v_user IS NULL OR v_role IS NULL OR NOT FOUND THEN RETURN jsonb_build_object('result','unauthorized');END IF;
 SELECT * INTO v_event FROM public.events WHERE id=p_event_id FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('result','event_not_open');END IF;
 IF v_role NOT IN ('admin','super_admin') AND NOT coalesce((v_role='event_manager' AND v_event.organizer_id=v_user),false) AND NOT EXISTS(SELECT 1 FROM public.event_staff WHERE event_id=p_event_id AND user_id=v_user AND is_active=true AND role IN ('host','event_manager')) THEN RETURN jsonb_build_object('result','unauthorized');END IF;
 IF v_clean IS NULL OR length(v_clean) NOT BETWEEN 8 AND 4096 OR v_clean ~* '^FTE:[^:]+:[^:]+$' OR v_clean ~* '^FTE-[0-9]+$' OR v_clean ~* '^[0-9a-f]{8}-[0-9a-f-]{27}$' THEN RETURN jsonb_build_object('result','invalid_token');END IF;
 v_hash:=encode(extensions.digest(v_clean,'sha256'),'hex');
 SELECT * INTO v_ticket FROM public.tickets WHERE qr_token_hash=v_hash OR (qr_code=v_clean AND v_clean<>ticket_number AND v_clean<>id::text) ORDER BY (qr_token_hash=v_hash) DESC NULLS LAST LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN v_result:='not_found';
 ELSIF v_ticket.event_id<>p_event_id THEN v_result:='wrong_event';
 ELSIF v_event.status NOT IN ('published','sold_out') THEN v_result:='event_not_open';
 ELSIF v_ticket.status='checked_in' THEN v_result:='already_checked_in';
 ELSIF v_ticket.status='cancelled' THEN v_result:='cancelled';
 ELSIF v_ticket.status='revoked' THEN v_result:='revoked';
 ELSIF v_ticket.status<>'issued' THEN v_result:='invalid_status';
 ELSE
   v_result:='valid_checked_in';
   UPDATE public.tickets SET status='checked_in',checked_in_at=v_time,checked_in_by=v_user,gate=p_gate,updated_at=v_time WHERE id=v_ticket.id;
 END IF;
 INSERT INTO public.ticket_scans(ticket_id,event_id,scanner_id,gate,scan_result) VALUES(v_ticket.id,p_event_id,v_user,p_gate,v_result) RETURNING id INTO v_scan;
 IF v_result='valid_checked_in' THEN
   INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,after_state) VALUES(v_user,'ticket.checkin','ticket',v_ticket.id,jsonb_build_object('scan_id',v_scan,'gate',p_gate,'checked_in_at',v_time));
 END IF;
 IF v_result IN('valid_checked_in','already_checked_in') THEN RETURN jsonb_build_object('result',v_result,'ticket_number',v_ticket.ticket_number,'attendee_name',v_ticket.attendee_name,'checked_in_at',CASE WHEN v_result='valid_checked_in' THEN v_time ELSE v_ticket.checked_in_at END,'gate',CASE WHEN v_result='valid_checked_in' THEN p_gate ELSE v_ticket.gate END,'scan_id',v_scan);END IF;
 RETURN jsonb_build_object('result',v_result);
END;
$$;
REVOKE ALL ON FUNCTION public.scan_web_ticket(text,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.scan_web_ticket(text,uuid,text) TO authenticated;

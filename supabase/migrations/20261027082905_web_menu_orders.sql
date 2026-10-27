-- A web-only order entry point. Existing mobile RPCs and data contracts are unchanged.
CREATE OR REPLACE FUNCTION public.place_web_venue_order(p_event_id uuid,p_items jsonb,p_request_id uuid,p_note text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_user uuid:=auth.uid(); v_venue uuid; v_existing public.venue_orders%rowtype; v_item record; v_menu public.menu_items%rowtype; v_total numeric:=0; v_currency text; v_count int:=0;
BEGIN
 IF v_user IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_user AND account_status='active') THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF p_request_id IS NULL OR p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 OR length(coalesce(p_note,''))>1000 THEN RAISE EXCEPTION 'Invalid order'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO v_existing FROM public.venue_orders WHERE id=p_request_id;
 IF FOUND THEN
   IF v_existing.user_id<>v_user OR v_existing.event_id<>p_event_id THEN RAISE EXCEPTION 'Invalid request identifier'; END IF;
   RETURN v_existing.id;
 END IF;
 SELECT organizer_id INTO v_venue FROM public.events WHERE id=p_event_id AND status IN ('published','sold_out') FOR SHARE;
 IF NOT FOUND OR v_venue IS NULL THEN RAISE EXCEPTION 'Ordering is unavailable for this event'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) x WHERE jsonb_typeof(x->'quantity')<>'number' OR (x->>'quantity')!~'^[0-9]+$' OR (x->>'menu_item_id') IS NULL) THEN RAISE EXCEPTION 'Invalid order quantities'; END IF;
 -- Every transaction locks stock in the same order before checking it.
 PERFORM 1 FROM public.menu_items WHERE event_id=p_event_id AND id IN(SELECT (x->>'menu_item_id')::uuid FROM jsonb_array_elements(p_items)x) ORDER BY id FOR UPDATE;
 FOR v_item IN SELECT (x->>'menu_item_id')::uuid id,sum((x->>'quantity')::integer)::integer quantity FROM jsonb_array_elements(p_items)x GROUP BY 1 LOOP
   IF v_item.quantity NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'Choose between 1 and 20 of each item'; END IF;
   SELECT * INTO v_menu FROM public.menu_items WHERE id=v_item.id AND event_id=p_event_id AND is_available=true;
   IF NOT FOUND OR v_menu.price<0 OR (v_menu.stock IS NOT NULL AND v_menu.stock<v_item.quantity) THEN RAISE EXCEPTION 'An item is unavailable or has insufficient stock'; END IF;
   IF v_currency IS NOT NULL AND v_currency<>v_menu.currency THEN RAISE EXCEPTION 'Order items must use the same currency'; END IF;
   v_currency:=v_menu.currency;v_total:=v_total+v_menu.price*v_item.quantity;v_count:=v_count+1;
 END LOOP;
 IF v_count=0 THEN RAISE EXCEPTION 'Choose at least one menu item'; END IF;
 INSERT INTO public.venue_orders(id,user_id,venue_id,event_id,status,total,currency,note) VALUES(p_request_id,v_user,v_venue,p_event_id,'pending',v_total,v_currency,p_note);
 FOR v_item IN SELECT (x->>'menu_item_id')::uuid id,sum((x->>'quantity')::integer)::integer quantity FROM jsonb_array_elements(p_items)x GROUP BY 1 LOOP
   SELECT * INTO v_menu FROM public.menu_items WHERE id=v_item.id;
   INSERT INTO public.venue_order_items(order_id,menu_item_id,item_name,quantity,unit_price) VALUES(p_request_id,v_menu.id,v_menu.name,v_item.quantity,v_menu.price);
   UPDATE public.menu_items SET stock=stock-v_item.quantity WHERE id=v_item.id AND stock IS NOT NULL;
 END LOOP;
 RETURN p_request_id;
END;
$$;
REVOKE ALL ON FUNCTION public.place_web_venue_order(uuid,jsonb,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_web_venue_order(uuid,jsonb,uuid,text) TO authenticated;

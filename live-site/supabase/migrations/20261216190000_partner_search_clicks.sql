-- Accommodation & More searches through Travelpayouts (partner-search Edge Function).
-- A signed-in member's search click is logged in My bookings like any partner link, under the kind
-- of search: hotels, flights, car_rental or activities. The partner the visitor lands on depends on
-- which Travelpayouts brands TravelogueX has joined, so the click is logged by kind, not brand.
-- The only change to log_partner_click is the list of partner names it accepts.

CREATE OR REPLACE FUNCTION public.log_partner_click(_partner text, _page text DEFAULT ''::text, _ai_trip uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_partner text := lower(btrim(COALESCE(_partner, '')));
  v_trip uuid := NULL;
  v_sub text;
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  IF v_partner NOT IN ('kiwi', 'gettransfer', 'klook', 'tiqets', 'airalo', 'yesim', 'gigsky', 'booking',
                       'hotels', 'flights', 'car_rental', 'activities') THEN
    RETURN NULL;
  END IF;
  IF _ai_trip IS NOT NULL AND EXISTS (SELECT 1 FROM public.ai_trips WHERE id = _ai_trip AND user_id = v_uid) THEN
    v_trip := _ai_trip;
  END IF;

  SELECT sub_id INTO v_sub FROM public.partner_clicks
    WHERE user_id = v_uid AND partner = v_partner AND ai_trip_id IS NOT DISTINCT FROM v_trip
      AND created_at >= now() - interval '10 seconds'
    ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN v_sub; END IF;

  IF (SELECT count(*) FROM public.partner_clicks
      WHERE user_id = v_uid AND created_at >= now() - interval '1 hour') >= 60 THEN
    RETURN NULL;
  END IF;

  IF v_partner <> 'booking' THEN
    v_sub := 'tx' || left(replace(gen_random_uuid()::text, '-', ''), 16);
  END IF;

  INSERT INTO public.partner_clicks (user_id, partner, sub_id, ai_trip_id, page_path)
  VALUES (v_uid, v_partner, v_sub, v_trip, left(COALESCE(_page, ''), 300));
  RETURN v_sub;
END $function$;

REVOKE ALL ON FUNCTION public.log_partner_click(text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_partner_click(text, text, uuid) TO authenticated;

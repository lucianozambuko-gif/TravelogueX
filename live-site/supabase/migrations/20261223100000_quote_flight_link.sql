-- A flight booking link on each quote (23 Dec 2026).
--
-- The agent pastes the page where this flight is booked; the traveller gets a
-- "Book the flight" button on the quote. It opens through /out/flight/<quote id>,
-- so the site's own partner script can't rewrite it. The flight is booked and
-- paid for on that site, never on TravelogueX.
--
-- Run BEFORE the matching site update goes live. Only adds things; safe to run twice.

ALTER TABLE public.agent_quotes ADD COLUMN IF NOT EXISTS flight_url text
  CONSTRAINT agent_quotes_flight_url_chk CHECK (
    flight_url IS NULL OR (
      char_length(flight_url) <= 2000
      AND flight_url ~ '^https://[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:[0-9]{2,5})?([/?#][^[:space:]]*)?$'
    )
  );

-- Only the agent sets the link. The other quote rules (closed quotes can't
-- change, and so on) stay in tg_agent_quotes_guard.
CREATE OR REPLACE FUNCTION public.tg_agent_quotes_flight_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.current_member_id() IS DISTINCT FROM OLD.agent_member_id THEN
    RAISE EXCEPTION 'Only the agent can change the quote itself.';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER agent_quotes_flight_guard
  BEFORE UPDATE ON public.agent_quotes
  FOR EACH ROW WHEN (NEW.flight_url IS DISTINCT FROM OLD.flight_url)
  EXECUTE FUNCTION public.tg_agent_quotes_flight_guard();

-- Notifications: as before, and a changed flight link counts as an edit.
CREATE OR REPLACE FUNCTION public.tg_agent_quotes_after()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_total text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_total := 'R' || to_char(NEW.total_price, 'FM999G999G990D00');
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' sent you a quote',
      NEW.title || ' · ' || v_total,
      '/dashboard?section=quotes');
    RETURN NEW;
  END IF;

  IF NEW.status = OLD.status THEN
    -- The agent changed an open quote: tell the traveller once per edit.
    IF NEW.status = 'sent' AND (NEW.title <> OLD.title OR NEW.details <> OLD.details
       OR NEW.total_price <> OLD.total_price OR NEW.valid_until <> OLD.valid_until
       OR NEW.travel_start IS DISTINCT FROM OLD.travel_start OR NEW.travel_end IS DISTINCT FROM OLD.travel_end
       OR NEW.travellers IS DISTINCT FROM OLD.travellers OR NEW.link_ids IS DISTINCT FROM OLD.link_ids
       OR NEW.flight_url IS DISTINCT FROM OLD.flight_url) THEN
      v_total := 'R' || to_char(NEW.total_price, 'FM999G999G990D00');
      PERFORM public.notify_member(
        NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
        public.member_display_name(NEW.agent_member_id) || ' updated a quote',
        NEW.title || ' · ' || v_total,
        '/dashboard?section=quotes');
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status = 'accepted' THEN
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'agent_quote',
      public.member_display_name(NEW.traveler_member_id) || ' accepted your quote',
      NEW.title || '. Message them to arrange the booking and payment.',
      '/dashboard?section=quotes');
  ELSIF NEW.status = 'declined' THEN
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'agent_quote',
      public.member_display_name(NEW.traveler_member_id) || ' declined your quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'withdrawn' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' withdrew a quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'cancelled' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NULL, 'agent_quote', 'A quote was cancelled',
      NEW.title, '/dashboard?section=quotes');
    PERFORM public.notify_member(
      NEW.agent_member_id, NULL, 'agent_quote', 'A quote was cancelled',
      NEW.title, '/dashboard?section=quotes');
  END IF;
  RETURN NEW;
END $$;

-- My bookings and partner booking tracking (2026-12-11).
--
-- 1. traveler_bookings: bookings a member saves themselves (flight, stay, tour, ...), optionally
--    linked to one of their trips, with the ticket or confirmation file kept in the private
--    booking-files bucket under <auth uid>/...  Only the owner can read or change them.
-- 2. partner_clicks: every time a signed-in member opens a partner booking link, log_partner_click
--    records it and hands back an anonymous code (sub_id, e.g. tx3f9a0c1b2d4e5f60). The code is sent
--    to Travelpayouts on the link and holds no name, email or member id. The
--    partner-bookings-sync function later matches Travelpayouts' booking report to these codes
--    and fills in the booking state (processing / paid / canceled).
--    Booking.com stays are logged without a code: they are plain links, not Travelpayouts ones.
-- 3. partner_sync_state: one row the sync function uses so Travelpayouts is asked at most every 15 minutes.
--
-- Additive only: nothing existing is changed.

-- ---------------------------------------------------------------- 1. partner clicks

CREATE TABLE IF NOT EXISTS public.partner_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner text NOT NULL CHECK (partner ~ '^[a-z0-9_]{2,30}$'),
  -- Anonymous code sent to Travelpayouts; NULL for partners that can't report bookings back.
  sub_id text UNIQUE CHECK (sub_id IS NULL OR sub_id ~ '^tx[a-f0-9]{16}$'),
  ai_trip_id uuid REFERENCES public.ai_trips(id) ON DELETE SET NULL,
  page_path text NOT NULL DEFAULT '',
  hidden boolean NOT NULL DEFAULT false,
  -- Filled by partner-bookings-sync from Travelpayouts' statistics API.
  tp_action_id text,
  tp_state text CHECK (tp_state IS NULL OR tp_state IN ('processing', 'paid', 'canceled')),
  tp_price_eur numeric(12, 2),
  tp_booked_on date,
  tp_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_clicks_user_idx ON public.partner_clicks(user_id, created_at DESC);

ALTER TABLE public.partner_clicks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read their partner clicks" ON public.partner_clicks;
CREATE POLICY "Members read their partner clicks" ON public.partner_clicks
  FOR SELECT TO authenticated USING (user_id = auth.uid());
-- Members may only hide or unhide a click; everything else is written by the functions below.
DROP POLICY IF EXISTS "Members hide their partner clicks" ON public.partner_clicks;
CREATE POLICY "Members hide their partner clicks" ON public.partner_clicks
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
-- Supabase grants new tables to anon and authenticated by default; narrow that to reading and
-- the hidden flag, so a member can't write a booking state onto their own click.
REVOKE ALL ON public.partner_clicks FROM anon, authenticated;
GRANT SELECT ON public.partner_clicks TO authenticated;
GRANT UPDATE (hidden) ON public.partner_clicks TO authenticated;
GRANT ALL ON public.partner_clicks TO service_role;

-- Logs a partner click for the signed-in member and returns the anonymous code to add to the
-- Travelpayouts link as ?sub_id=, or NULL (signed out, unknown partner, Booking.com, or over the
-- hourly limit). A double click within 10 seconds reuses the first code.
CREATE OR REPLACE FUNCTION public.log_partner_click(_partner text, _page text DEFAULT '', _ai_trip uuid DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_partner text := lower(btrim(COALESCE(_partner, '')));
  v_trip uuid := NULL;
  v_sub text;
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  IF v_partner NOT IN ('kiwi', 'gettransfer', 'klook', 'tiqets', 'airalo', 'yesim', 'gigsky', 'booking') THEN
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
END $$;
REVOKE ALL ON FUNCTION public.log_partner_click(text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_partner_click(text, text, uuid) TO authenticated;

-- ---------------------------------------------------------------- 2. saved bookings

CREATE TABLE IF NOT EXISTS public.traveler_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('flight', 'stay', 'tour', 'transfer', 'esim', 'ticket', 'other')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 150),
  partner text NOT NULL DEFAULT '' CHECK (char_length(partner) <= 80),
  start_date date,
  end_date date,
  reference text NOT NULL DEFAULT '' CHECK (char_length(reference) <= 80),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  ai_trip_id uuid REFERENCES public.ai_trips(id) ON DELETE SET NULL,
  show_on_trip boolean NOT NULL DEFAULT true,
  click_id uuid UNIQUE REFERENCES public.partner_clicks(id) ON DELETE SET NULL,
  file_path text CHECK (file_path IS NULL OR char_length(file_path) <= 300),
  file_name text CHECK (file_name IS NULL OR char_length(file_name) <= 150),
  file_type text CHECK (file_type IS NULL OR file_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  file_size integer CHECK (file_size IS NULL OR file_size BETWEEN 1 AND 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CHECK (trip_id IS NULL OR ai_trip_id IS NULL)
);
CREATE INDEX IF NOT EXISTS traveler_bookings_user_idx ON public.traveler_bookings(user_id, start_date);
CREATE INDEX IF NOT EXISTS traveler_bookings_trip_idx ON public.traveler_bookings(trip_id) WHERE trip_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS traveler_bookings_ai_trip_idx ON public.traveler_bookings(ai_trip_id) WHERE ai_trip_id IS NOT NULL;

-- A booking can only point at the owner's own trip, click and file folder, and can't change hands.
CREATE OR REPLACE FUNCTION public.tg_traveler_booking_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'A booking cannot be moved to another member';
  END IF;
  IF TG_OP = 'INSERT' AND (SELECT count(*) FROM public.traveler_bookings WHERE user_id = NEW.user_id) >= 500 THEN
    RAISE EXCEPTION 'You can keep up to 500 bookings';
  END IF;
  IF NEW.trip_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.trips WHERE id = NEW.trip_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That trip is not yours';
  END IF;
  IF NEW.ai_trip_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.ai_trips WHERE id = NEW.ai_trip_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That trip is not yours';
  END IF;
  IF NEW.click_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.partner_clicks WHERE id = NEW.click_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That booking link is not yours';
  END IF;
  IF NEW.file_path IS NOT NULL AND split_part(NEW.file_path, '/', 1) <> NEW.user_id::text THEN
    RAISE EXCEPTION 'Files must be in your own folder';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER trg_traveler_booking_guard
  BEFORE INSERT OR UPDATE ON public.traveler_bookings
  FOR EACH ROW EXECUTE FUNCTION public.tg_traveler_booking_guard();

ALTER TABLE public.traveler_bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read their bookings" ON public.traveler_bookings;
CREATE POLICY "Members read their bookings" ON public.traveler_bookings
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Members add their bookings" ON public.traveler_bookings;
CREATE POLICY "Members add their bookings" ON public.traveler_bookings
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Members change their bookings" ON public.traveler_bookings;
CREATE POLICY "Members change their bookings" ON public.traveler_bookings
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Members delete their bookings" ON public.traveler_bookings;
CREATE POLICY "Members delete their bookings" ON public.traveler_bookings
  FOR DELETE TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON public.traveler_bookings FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.traveler_bookings TO authenticated;
GRANT ALL ON public.traveler_bookings TO service_role;

-- ---------------------------------------------------------------- 3. private ticket files

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('booking-files', 'booking-files', false, 10485760,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Members read their booking files" ON storage.objects;
CREATE POLICY "Members read their booking files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'booking-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Members upload their booking files" ON storage.objects;
CREATE POLICY "Members upload their booking files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'booking-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Members replace their booking files" ON storage.objects;
CREATE POLICY "Members replace their booking files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'booking-files' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'booking-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Members delete their booking files" ON storage.objects;
CREATE POLICY "Members delete their booking files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'booking-files' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- 4. sync bookkeeping

CREATE TABLE IF NOT EXISTS public.partner_sync_state (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_run_at timestamptz NOT NULL DEFAULT 'epoch',
  last_ok_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  last_matched integer NOT NULL DEFAULT 0
);
INSERT INTO public.partner_sync_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.partner_sync_state ENABLE ROW LEVEL SECURITY;
-- No policies: only the sync function (service role) reads and writes it.
REVOKE ALL ON public.partner_sync_state FROM anon, authenticated;
GRANT ALL ON public.partner_sync_state TO service_role;

-- Claims a sync run if the last one started more than 15 minutes ago (true = go ahead).
CREATE OR REPLACE FUNCTION public.claim_partner_sync()
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  WITH claimed AS (
    UPDATE public.partner_sync_state SET last_run_at = now()
    WHERE id = 1 AND last_run_at < now() - interval '15 minutes'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$;
REVOKE ALL ON FUNCTION public.claim_partner_sync() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_partner_sync() TO service_role;

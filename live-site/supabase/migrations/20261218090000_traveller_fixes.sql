-- Traveller portal fixes (18 Dec 2026)
--
-- 1. Trip costs keep the currency their author typed them in, so a card and the
--    trip page show the same amount. Older trips were entered as US dollars.
-- 2. (Demo accounts stay listed: owner's choice, 18 Dec 2026.)

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS cost_currency text NOT NULL DEFAULT 'USD';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'trips_cost_currency_check'
  ) THEN
    ALTER TABLE public.trips
      ADD CONSTRAINT trips_cost_currency_check CHECK (cost_currency ~ '^[A-Z]{3}$');
  END IF;
END $$;

-- Trips are read through a column GRANT list (20261210091000_plan_lockdown.sql),
-- so the new column has to be granted too.
GRANT SELECT (cost_currency) ON public.trips TO anon, authenticated;

COMMENT ON COLUMN public.trips.cost_currency IS
  'ISO 4217 code of total_cost, as the author entered it. USD for trips saved before 18 Dec 2026.';


-- 3. No payments between members on TravelogueX. Paid advice (consultancy)
--    works like an agent's quote: the traveller sends a request, it lands in
--    the consultant's Messages, and the two agree the session and payment
--    between themselves. TravelogueX takes no booking, payment or fee.
--    Sessions already paid on the site stay as they are.

CREATE TABLE IF NOT EXISTS public.consultancy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultant_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  client_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.private_messages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS consultancy_requests_client_idx ON public.consultancy_requests (client_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS consultancy_requests_consultant_idx ON public.consultancy_requests (consultant_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS consultancy_requests_message_idx ON public.consultancy_requests (message_id);
ALTER TABLE public.consultancy_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Both sides can see their consultancy requests" ON public.consultancy_requests;
CREATE POLICY "Both sides can see their consultancy requests" ON public.consultancy_requests
  FOR SELECT TO authenticated
  USING (public.current_member_id() IN (consultant_member_id, client_member_id));
-- Rows are only written by send_consultancy_request().
REVOKE ALL ON public.consultancy_requests FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.consultancy_requests FROM authenticated;
GRANT SELECT ON public.consultancy_requests TO authenticated;

-- A session request from the signed-in member to a member who offers advice.
CREATE OR REPLACE FUNCTION public.send_consultancy_request(_consultant uuid, _message text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_msg text := btrim(coalesce(_message, ''));
  v_id uuid;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Please sign in to ask for advice.'; END IF;
  IF v_me = _consultant THEN RAISE EXCEPTION 'You can''t ask yourself for advice.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.members m
    WHERE m.id = _consultant AND m.consultancy_available
      AND public.user_plan_rank(m.user_id) >= 1
  ) THEN
    RAISE EXCEPTION 'This member isn''t offering advice right now.';
  END IF;
  IF char_length(v_msg) < 10 THEN RAISE EXCEPTION 'Tell them a little about what you need (at least 10 characters).'; END IF;
  IF char_length(v_msg) > 2000 THEN RAISE EXCEPTION 'Keep your request under 2,000 characters.'; END IF;
  IF (SELECT count(*) FROM public.consultancy_requests
      WHERE client_member_id = v_me AND created_at > now() - interval '24 hours') >= 5 THEN
    RAISE EXCEPTION 'You can send 5 advice requests a day. Please try again tomorrow.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.consultancy_requests
             WHERE client_member_id = v_me AND consultant_member_id = _consultant
               AND created_at > now() - interval '24 hours') THEN
    RAISE EXCEPTION 'You already asked this member today. Carry on the conversation in Messages.';
  END IF;

  INSERT INTO public.private_messages (sender_id, receiver_id, content)
  VALUES (v_me, _consultant, 'Advice request: ' || v_msg)
  RETURNING id INTO v_id;
  INSERT INTO public.consultancy_requests (consultant_member_id, client_member_id, message_id)
  VALUES (_consultant, v_me, v_id);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.send_consultancy_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_consultancy_request(uuid, text) TO authenticated;

-- Chat stays a paid perk: like a quote request, an advice request only opens
-- the reply path for a member on a paid plan. (Consultants need a plan to offer
-- advice, so they can always answer.) Otherwise as in 20261217090000.
CREATE OR REPLACE FUNCTION public.member_has_written_to(_from uuid, _to uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.current_member_id() IN (_from, _to) AND EXISTS (
    SELECT 1 FROM public.private_messages pm
    WHERE pm.sender_id = _from AND pm.receiver_id = _to
      AND pm.created_at > now() - interval '365 days'
      AND (
        (NOT EXISTS (SELECT 1 FROM public.agent_quote_requests r WHERE r.message_id = pm.id)
         AND NOT EXISTS (SELECT 1 FROM public.consultancy_requests c WHERE c.message_id = pm.id))
        OR public.is_premium_user()
      )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) TO authenticated;

-- No new on-site consultancy bookings or payments.
CREATE OR REPLACE FUNCTION public.tg_consultancy_sessions_closed()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Advice sessions are arranged directly with the member. Send them a request from their profile; TravelogueX takes no payments between members.';
END $$;
DROP TRIGGER IF EXISTS consultancy_sessions_closed ON public.consultancy_sessions;
CREATE TRIGGER consultancy_sessions_closed BEFORE INSERT ON public.consultancy_sessions
  FOR EACH ROW EXECUTE FUNCTION public.tg_consultancy_sessions_closed();

-- 4. members.trip_count was never kept up to date (every member showed 0 trips,
--    which also held down Shield Scores). It now counts the member's public,
--    published trips and follows every change to trips.
CREATE OR REPLACE FUNCTION public.refresh_member_trip_count(_member uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.members m
  SET trip_count = (
    SELECT count(*) FROM public.trips t
    WHERE t.member_id = m.id AND t.is_public AND t.status = 'published'
  )
  WHERE m.id = _member
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_member_trip_count(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.tg_trips_member_trip_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.member_id IS NOT NULL THEN
    PERFORM public.refresh_member_trip_count(OLD.member_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.member_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.member_id IS DISTINCT FROM OLD.member_id) THEN
    PERFORM public.refresh_member_trip_count(NEW.member_id);
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS trips_member_trip_count ON public.trips;
CREATE TRIGGER trips_member_trip_count
  AFTER INSERT OR DELETE OR UPDATE OF member_id, is_public, status ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.tg_trips_member_trip_count();

UPDATE public.members m
SET trip_count = (
  SELECT count(*) FROM public.trips t
  WHERE t.member_id = m.id AND t.is_public AND t.status = 'published'
)
WHERE m.trip_count IS DISTINCT FROM (
  SELECT count(*) FROM public.trips t
  WHERE t.member_id = m.id AND t.is_public AND t.status = 'published'
);


-- 5. Partner earnings say "TravelogueX plan" instead of the old "Premium membership"
--    (same payments as before: any plan bought by a member a blogger referred).
CREATE OR REPLACE FUNCTION public.tg_referral_payment_commission() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_creator uuid; v_source text; v_label text;
BEGIN
  IF COALESCE(NEW.amount_paid, 0) <= 0 OR NEW.payment_id IS NULL OR NEW.payment_id = 'owner-complimentary'
     OR COALESCE(NEW.currency, 'ZAR') <> 'ZAR' THEN
    RETURN NEW;
  END IF;
  SELECT r.creator_id INTO v_creator FROM public.creator_referrals r
    JOIN public.creator_profiles c ON c.member_id = r.creator_id AND c.status = 'active'
    WHERE r.referred_member_id = NEW.member_id AND r.created_at >= now() - interval '365 days';
  IF v_creator IS NULL THEN RETURN NEW; END IF;

  IF TG_TABLE_NAME = 'member_subscriptions' THEN
    v_source := 'subscription'; v_label := 'TravelogueX plan bought by a member you referred';
  ELSE
    v_source := 'priority_listing'; v_label := 'Priority listing bought by a member you referred';
  END IF;

  INSERT INTO public.affiliate_commissions (creator_id, source, description, gross_amount, reference, referred_member_id)
  VALUES (v_creator, v_source, v_label, NEW.amount_paid, NEW.id::text, NEW.member_id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
UPDATE public.affiliate_commissions
SET description = 'TravelogueX plan bought by a member you referred'
WHERE source = 'subscription' AND description = 'Premium membership bought by a member you referred';

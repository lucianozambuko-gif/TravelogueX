-- Creator commission payouts (2026-12-11).
--
-- How a creator's money moves, all in ZAR:
--   1. Tracked: a visitor arrives through a creator's code and opens a partner booking link.
--      log_creator_partner_click gives the link an anonymous sub_id tied to the creator, and
--      partner-bookings-sync copies Travelpayouts' report for that booking into partner_actions.
--      Nothing is owed yet: the booking may still be cancelled and Travelpayouts hasn't paid.
--   2. Received: Travelpayouts pays TravelogueX. An admin confirms how many rand arrived
--      (admin_confirm_partner_payout / admin_record_partner_payout). Only then does each paid
--      booking in that payout become an affiliate_commissions row with a real rand amount, using
--      the creator's share from the day of the booking.
--   3. Holding: the commission stays pending until one month (creator_holding_months) after the trip
--      date (or the booking date when the trip date isn't known), to cover refunds and cancellations.
--   4. Available: release_creator_earnings (daily) approves it, which credits the creator's wallet
--      through the existing trg_commission_credit_wallet trigger.
--   5. Paid: once a month an admin prepares a payout run (creators at or above the minimum, default
--      R200, with checked bank details), reviews it and approves it by typing the run total. Approval
--      holds each amount through withdrawal_requests. The admin then pays by bank bulk EFT (CSV export)
--      or, if switched on, through the payout provider adapter, and each item is settled as paid or
--      failed (failed money goes back to the creator's available balance).
--
-- A cancelled booking reverses its commission; if the money already reached the wallet it is taken
-- back from the available balance (which can go below zero and is recovered from later earnings).
-- No function here sends money. The provider adapter only works on a run an admin approved.

-- ---------------------------------------------------------------- 0. settings

INSERT INTO public.withdrawal_settings (setting_key, setting_value) VALUES
  ('creator_payout_min_zar', '200'::jsonb),
  ('creator_holding_months', '1'::jsonb),
  ('creator_payout_provider', '"manual"'::jsonb),
  ('creator_eur_zar_estimate', '20'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.payout_setting_num(_key text, _default numeric)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT CASE jsonb_typeof(setting_value)
              WHEN 'number' THEN (setting_value #>> '{}')::numeric
              WHEN 'string' THEN NULLIF(regexp_replace(setting_value #>> '{}', '[^0-9.]', '', 'g'), '')::numeric
            END
       FROM public.withdrawal_settings WHERE setting_key = _key),
    _default)
$$;
REVOKE ALL ON FUNCTION public.payout_setting_num(text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.payout_setting_num(text, numeric) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.creator_holding_months() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT GREATEST(0, LEAST(12, round(public.payout_setting_num('creator_holding_months', 1))))::int $$;

-- The day a commission held from _from may be released (one month later by default).
CREATE OR REPLACE FUNCTION public.creator_hold_end(_from date) RETURNS date
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT (_from + make_interval(months => public.creator_holding_months()))::date $$;

CREATE OR REPLACE FUNCTION public.creator_payout_minimum() RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT GREATEST(1, public.payout_setting_num('creator_payout_min_zar', 200)) $$;

-- Audit trail for everything that touches bank details or payout runs (admins read it).
CREATE TABLE IF NOT EXISTS public.creator_payout_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor uuid,
  action text NOT NULL,
  member_id uuid,
  run_id uuid,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS creator_payout_audit_created_idx ON public.creator_payout_audit(created_at DESC);
ALTER TABLE public.creator_payout_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read payout audit" ON public.creator_payout_audit;
CREATE POLICY "Admins read payout audit" ON public.creator_payout_audit
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.creator_payout_audit FROM anon, authenticated;
GRANT SELECT ON public.creator_payout_audit TO authenticated;
GRANT ALL ON public.creator_payout_audit TO service_role;

CREATE OR REPLACE FUNCTION public.payout_audit(_action text, _member uuid, _run uuid, _detail jsonb DEFAULT '{}'::jsonb)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  INSERT INTO public.creator_payout_audit (actor, action, member_id, run_id, detail)
  VALUES (auth.uid(), _action, _member, _run, COALESCE(_detail, '{}'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.payout_audit(text, uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- 1. creator-attributed partner clicks

-- A visitor who isn't signed in can now have a click too, when a creator's code brought them.
ALTER TABLE public.partner_clicks ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.partner_clicks
  ADD COLUMN IF NOT EXISTS creator_id uuid REFERENCES public.creator_profiles(member_id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS partner_clicks_creator_idx ON public.partner_clicks(creator_id, created_at DESC)
  WHERE creator_id IS NOT NULL;

-- Logs a partner click that came through a creator's code. Returns {url} when the creator has their own
-- Travelpayouts link (its sub_id is their code), otherwise {sub_id} for TravelogueX's link. Works signed
-- out. Falls back to the member's own tracking when the code isn't an active creator's.
CREATE OR REPLACE FUNCTION public.log_creator_partner_click(_code text, _partner text, _page text DEFAULT '', _ai_trip uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_me uuid := public.current_member_id();
  v_partner text := lower(btrim(COALESCE(_partner, '')));
  v_creator uuid;
  v_url text;
  v_trip uuid := NULL;
  v_sub text;
BEGIN
  IF v_partner NOT IN ('kiwi', 'gettransfer', 'klook', 'tiqets', 'airalo', 'yesim', 'gigsky', 'booking') THEN
    RETURN '{}'::jsonb;
  END IF;
  SELECT member_id INTO v_creator FROM public.creator_profiles
    WHERE referral_code = lower(btrim(COALESCE(_code, ''))) AND status = 'active';

  IF v_creator IS NULL OR v_creator = v_me THEN
    IF v_uid IS NULL THEN RETURN '{}'::jsonb; END IF;
    RETURN jsonb_strip_nulls(jsonb_build_object('sub_id', public.log_partner_click(v_partner, _page, _ai_trip)));
  END IF;

  -- The creator's click count, as before; returns their own link when an admin added one.
  v_url := public.log_affiliate_click(_code, v_partner, COALESCE(_page, ''));
  IF v_url IS NOT NULL THEN RETURN jsonb_build_object('url', v_url); END IF;
  IF v_partner = 'booking' THEN RETURN '{}'::jsonb; END IF;

  IF v_uid IS NOT NULL THEN
    IF _ai_trip IS NOT NULL AND EXISTS (SELECT 1 FROM public.ai_trips WHERE id = _ai_trip AND user_id = v_uid) THEN
      v_trip := _ai_trip;
    END IF;
    SELECT sub_id INTO v_sub FROM public.partner_clicks
      WHERE user_id = v_uid AND partner = v_partner AND creator_id = v_creator
        AND created_at >= now() - interval '10 seconds'
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN jsonb_build_object('sub_id', v_sub); END IF;
    IF (SELECT count(*) FROM public.partner_clicks WHERE user_id = v_uid AND created_at >= now() - interval '1 hour') >= 60 THEN
      RETURN '{}'::jsonb;
    END IF;
  ELSIF (SELECT count(*) FROM public.partner_clicks
         WHERE creator_id = v_creator AND user_id IS NULL AND created_at >= now() - interval '1 hour') >= 300 THEN
    -- Blunts a flood of signed-out clicks; the visitor still gets the plain partner link.
    RETURN '{}'::jsonb;
  END IF;

  v_sub := 'tx' || left(replace(gen_random_uuid()::text, '-', ''), 16);
  INSERT INTO public.partner_clicks (user_id, partner, sub_id, ai_trip_id, page_path, creator_id)
  VALUES (v_uid, v_partner, v_sub, v_trip, left(COALESCE(_page, ''), 300), v_creator);
  RETURN jsonb_build_object('sub_id', v_sub);
END $$;
REVOKE ALL ON FUNCTION public.log_creator_partner_click(text, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_creator_partner_click(text, text, text, uuid) TO anon, authenticated;

-- ---------------------------------------------------------------- 2. bookings reported by Travelpayouts

CREATE TABLE IF NOT EXISTS public.partner_actions (
  action_id text PRIMARY KEY CHECK (char_length(action_id) BETWEEN 1 AND 100),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(member_id) ON DELETE CASCADE,
  click_id uuid REFERENCES public.partner_clicks(id) ON DELETE SET NULL,
  sub_id text NOT NULL DEFAULT '',
  partner text NOT NULL DEFAULT '',
  state text CHECK (state IS NULL OR state IN ('processing', 'paid', 'canceled')),
  price_eur numeric(12, 2),
  profit_eur numeric(12, 2),
  booked_on date,
  -- When the trip happens: from the member's saved booking, or set by an admin. NULL = unknown.
  travel_date date,
  -- The creator's share on the day the booking was first seen.
  share_pct numeric(5, 2) NOT NULL CHECK (share_pct BETWEEN 0 AND 100),
  tp_updated_at timestamptz,
  -- Filled when Travelpayouts pays this booking out to TravelogueX.
  tp_payment_uuid text,
  payout_amount numeric(12, 2),
  payout_currency text,
  commission_id uuid,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_actions_creator_idx ON public.partner_actions(creator_id, booked_on DESC);
CREATE INDEX IF NOT EXISTS partner_actions_payment_idx ON public.partner_actions(tp_payment_uuid) WHERE tp_payment_uuid IS NOT NULL;

ALTER TABLE public.partner_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Creators read their partner bookings" ON public.partner_actions;
CREATE POLICY "Creators read their partner bookings" ON public.partner_actions
  FOR SELECT TO authenticated
  USING (creator_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.partner_actions FROM anon, authenticated;
GRANT SELECT (action_id, creator_id, partner, state, price_eur, profit_eur, booked_on, travel_date, share_pct,
              tp_updated_at, tp_payment_uuid, commission_id, first_seen_at, updated_at)
  ON public.partner_actions TO authenticated;
GRANT ALL ON public.partner_actions TO service_role;

-- Money TravelogueX received from Travelpayouts. Synced payouts arrive unconfirmed; an admin confirms
-- the rand amount that reached the bank, which is when the bookings in it turn into commissions.
CREATE TABLE IF NOT EXISTS public.partner_payouts_received (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tp_payment_uuid text UNIQUE,
  paid_at date NOT NULL,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'eur' CHECK (currency ~ '^[a-z]{3}$'),
  -- Rand per unit of `currency`, worked out from what reached the bank.
  zar_rate numeric(12, 6) CHECK (zar_rate IS NULL OR zar_rate > 0),
  zar_received numeric(12, 2) CHECK (zar_received IS NULL OR zar_received >= 0),
  -- Manual records: bookings confirmed (paid) on or before this date are covered.
  covers_until date,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  confirmed_at timestamptz,
  confirmed_by uuid,
  commissions_created integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.partner_payouts_received ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read partner payouts" ON public.partner_payouts_received;
CREATE POLICY "Admins read partner payouts" ON public.partner_payouts_received
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.partner_payouts_received FROM anon, authenticated;
GRANT SELECT ON public.partner_payouts_received TO authenticated;
GRANT ALL ON public.partner_payouts_received TO service_role;

-- ---------------------------------------------------------------- 3. commission lifecycle

ALTER TABLE public.affiliate_commissions
  ADD COLUMN IF NOT EXISTS action_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS received_at timestamptz,
  ADD COLUMN IF NOT EXISTS hold_from date,
  ADD COLUMN IF NOT EXISTS held_until date,
  ADD COLUMN IF NOT EXISTS released_at timestamptz,
  ADD COLUMN IF NOT EXISTS reversed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reversal_reason text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_payout_id uuid REFERENCES public.partner_payouts_received(id) ON DELETE SET NULL;

ALTER TABLE public.affiliate_commissions DROP CONSTRAINT IF EXISTS affiliate_commissions_status_check;
ALTER TABLE public.affiliate_commissions
  ADD CONSTRAINT affiliate_commissions_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'reversed'));

-- Existing rows (none on the live site when this was written) count as received today, no hold.
UPDATE public.affiliate_commissions
  SET received_at = COALESCE(received_at, created_at), hold_from = COALESCE(hold_from, created_at::date),
      held_until = COALESCE(held_until, created_at::date)
  WHERE received_at IS NULL;

-- Share, amounts and hold dates are filled in here. Rules:
--   * received_at must be set before a commission can be approved (paid to the wallet),
--   * a commission can't be approved before held_until,
--   * pending -> approved / rejected / reversed; approved -> reversed (clawback); nothing else.
CREATE OR REPLACE FUNCTION public.tg_commission_before() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_trusted boolean := current_setting('traveloguex.commission_from_booking', true) = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.source = 'adjustment' THEN
      NEW.share_pct := 100;
    ELSIF NOT (v_trusted AND NEW.action_id IS NOT NULL AND NEW.share_pct IS NOT NULL) THEN
      NEW.share_pct := (public.creator_tier_info(NEW.creator_id) ->> 'share_pct')::numeric;
    END IF;
    IF NOT v_trusted THEN
      NEW.action_id := NULL;
      NEW.partner_payout_id := NULL;
    END IF;
    NEW.creator_amount := round(NEW.gross_amount * NEW.share_pct / 100, 2);
    NEW.created_by := auth.uid();
    NEW.status := 'pending';
    NEW.released_at := NULL; NEW.reversed_at := NULL;
    IF NEW.source IN ('subscription', 'priority_listing') THEN
      -- Paid through PayFast, so received; held like bookings to cover refunds.
      NEW.received_at := now();
      NEW.hold_from := current_date;
      NEW.held_until := public.creator_hold_end(current_date);
    ELSIF NOT v_trusted THEN
      -- Entered by an admin from a report: the admin vouches it was received; they approve it themselves.
      NEW.received_at := now();
      NEW.hold_from := current_date;
      NEW.held_until := current_date;
    END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT ((OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected', 'reversed'))
              OR (OLD.status = 'approved' AND NEW.status = 'reversed')) THEN
        RAISE EXCEPTION 'This commission was already %', OLD.status;
      END IF;
      IF NEW.status = 'approved' THEN
        IF OLD.received_at IS NULL THEN
          RAISE EXCEPTION 'TravelogueX has not received this commission yet';
        END IF;
        IF OLD.held_until IS NOT NULL AND OLD.held_until > current_date THEN
          RAISE EXCEPTION 'This commission is held until %', to_char(OLD.held_until, 'DD Mon YYYY');
        END IF;
        NEW.released_at := now();
      END IF;
      IF NEW.status = 'reversed' THEN NEW.reversed_at := now(); END IF;
      NEW.decided_at := now();
    END IF;
    -- Amounts and links are locked once created.
    NEW.gross_amount := OLD.gross_amount; NEW.share_pct := OLD.share_pct;
    NEW.creator_amount := OLD.creator_amount; NEW.creator_id := OLD.creator_id;
    NEW.action_id := OLD.action_id; NEW.received_at := OLD.received_at;
    NEW.partner_payout_id := OLD.partner_payout_id; NEW.created_at := OLD.created_at;
    IF NOT v_trusted THEN NEW.hold_from := OLD.hold_from; NEW.held_until := OLD.held_until; END IF;
  END IF;
  RETURN NEW;
END $$;

-- A reversed commission that was already in the wallet is taken back from the available balance.
CREATE OR REPLACE FUNCTION public.tg_commission_reverse_wallet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_wallet uuid; v_balance numeric(12,2);
BEGIN
  IF NOT (OLD.status = 'approved' AND NEW.status = 'reversed') THEN RETURN NEW; END IF;
  UPDATE public.consultant_wallets
    SET available_balance = available_balance - OLD.creator_amount,
        lifetime_earnings = lifetime_earnings - OLD.creator_amount,
        updated_at = now()
    WHERE member_id = NEW.creator_id
    RETURNING id, available_balance INTO v_wallet, v_balance;
  IF v_wallet IS NOT NULL THEN
    INSERT INTO public.wallet_transactions (wallet_id, member_id, type, amount, currency, balance_after, notes)
    VALUES (v_wallet, NEW.creator_id, 'reversal', OLD.creator_amount, OLD.currency, v_balance,
            'Partner commission reversed' || CASE WHEN NEW.reversal_reason <> '' THEN ': ' || NEW.reversal_reason ELSE '' END);
  END IF;
  PERFORM public.notify_member(NEW.creator_id, NULL, 'creator_commission',
    'A commission of ' || OLD.creator_amount || ' ' || OLD.currency || ' was reversed',
    COALESCE(NULLIF(NEW.reversal_reason, ''), 'The booking was cancelled or refunded.'), '/dashboard?section=payouts');
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_commission_reverse_wallet ON public.affiliate_commissions;
CREATE TRIGGER trg_commission_reverse_wallet AFTER UPDATE OF status ON public.affiliate_commissions
  FOR EACH ROW EXECUTE FUNCTION public.tg_commission_reverse_wallet();

-- Reversed commissions no longer count toward a creator's tier.
CREATE OR REPLACE FUNCTION public.creator_tier_info(_creator uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_verified bigint; v_unverified bigint; v_community bigint; v_reach bigint;
  v_revenue numeric; v_reach_tier int; v_rev_tier int; v_tier int; v_cobrand boolean; v_pct numeric;
  reach_min bigint[] := ARRAY[0, 5000, 50000, 250000];
  rev_min numeric[] := ARRAY[0, 1000, 5000, 20000];
  base_pct numeric[] := ARRAY[30, 40, 50, 60];
  names text[] := ARRAY['Starter', 'Rising', 'Pro', 'Elite'];
BEGIN
  SELECT COALESCE(sum(followers) FILTER (WHERE verified), 0), COALESCE(sum(followers) FILTER (WHERE NOT verified), 0)
    INTO v_verified, v_unverified FROM public.creator_social_accounts WHERE member_id = _creator;
  SELECT count(*) INTO v_community FROM public.creator_referrals WHERE creator_id = _creator;
  SELECT COALESCE(sum(gross_amount), 0) INTO v_revenue FROM public.affiliate_commissions
    WHERE creator_id = _creator AND status NOT IN ('rejected', 'reversed') AND created_at >= now() - interval '90 days';
  SELECT cobranding INTO v_cobrand FROM public.creator_profiles WHERE member_id = _creator;

  v_reach := v_verified + 10 * v_community;
  v_reach_tier := CASE WHEN v_reach >= reach_min[4] THEN 4 WHEN v_reach >= reach_min[3] THEN 3
                       WHEN v_reach >= reach_min[2] THEN 2 ELSE 1 END;
  v_rev_tier := CASE WHEN v_revenue >= rev_min[4] THEN 4 WHEN v_revenue >= rev_min[3] THEN 3
                     WHEN v_revenue >= rev_min[2] THEN 2 ELSE 1 END;
  v_tier := LEAST(v_reach_tier, v_rev_tier);
  v_pct := base_pct[v_tier] + CASE WHEN COALESCE(v_cobrand, false) THEN 5 ELSE 0 END;

  RETURN jsonb_build_object(
    'verified_followers', v_verified,
    'unverified_followers', v_unverified,
    'community_members', v_community,
    'reach', v_reach,
    'revenue_90d', v_revenue,
    'reach_tier', v_reach_tier,
    'revenue_tier', v_rev_tier,
    'tier', v_tier,
    'tier_name', names[v_tier],
    'base_pct', base_pct[v_tier],
    'cobranding', COALESCE(v_cobrand, false),
    'share_pct', v_pct,
    'next_tier_name', CASE WHEN v_tier < 4 THEN names[v_tier + 1] END,
    'next_reach_needed', CASE WHEN v_tier < 4 THEN GREATEST(reach_min[v_tier + 1] - v_reach, 0) END,
    'next_revenue_needed', CASE WHEN v_tier < 4 THEN GREATEST(rev_min[v_tier + 1] - v_revenue, 0) END
  );
END $$;

-- Daily: approves commissions that were received and whose holding period has ended, which credits
-- the wallet. Admin-entered report rows are left for the admin to approve, as before.
CREATE OR REPLACE FUNCTION public.release_creator_earnings()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_n integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.affiliate_commissions SET status = 'approved'
  WHERE status = 'pending' AND received_at IS NOT NULL AND held_until IS NOT NULL AND held_until <= current_date
    AND (action_id IS NOT NULL OR source IN ('subscription', 'priority_listing'));
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.release_creator_earnings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_creator_earnings() TO authenticated, service_role;

-- ---------------------------------------------------------------- 4. syncing bookings and Travelpayouts payouts

-- Called by partner-bookings-sync with rows from Travelpayouts' booking report:
-- [{action_id, sub_id, state, price_eur, profit_eur, booked_on, updated_at}, ...]
-- Rows whose sub_id belongs to a creator (a creator-attributed click, or the creator's own code) are kept.
CREATE OR REPLACE FUNCTION public.sync_creator_partner_actions(_rows jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r jsonb; v_action text; v_sub text; v_state text; v_creator uuid; v_click uuid; v_partner text;
  v_old public.partner_actions%ROWTYPE; v_travel date; v_n integer := 0; v_comm public.affiliate_commissions%ROWTYPE;
BEGIN
  FOR r IN SELECT * FROM jsonb_array_elements(COALESCE(_rows, '[]'::jsonb)) LOOP
    v_action := left(NULLIF(btrim(r ->> 'action_id'), ''), 100);
    v_sub := lower(btrim(COALESCE(r ->> 'sub_id', '')));
    v_state := CASE lower(COALESCE(r ->> 'state', '')) WHEN 'paid' THEN 'paid' WHEN 'processing' THEN 'processing'
                 WHEN 'canceled' THEN 'canceled' WHEN 'cancelled' THEN 'canceled' END;
    CONTINUE WHEN v_action IS NULL OR v_sub = '';

    v_creator := NULL; v_click := NULL; v_partner := ''; v_travel := NULL;
    SELECT * INTO v_old FROM public.partner_actions WHERE action_id = v_action FOR UPDATE;
    IF FOUND THEN
      -- Already attributed: the booking keeps its creator whatever the report row says now.
      v_click := v_old.click_id;
    ELSE
      SELECT id, creator_id, partner INTO v_click, v_creator, v_partner FROM public.partner_clicks
        WHERE sub_id = v_sub AND creator_id IS NOT NULL;
      IF v_creator IS NULL THEN
        v_click := NULL;
        SELECT member_id INTO v_creator FROM public.creator_profiles WHERE referral_code = v_sub;
      END IF;
      CONTINUE WHEN v_creator IS NULL;
    END IF;

    IF v_click IS NOT NULL THEN
      SELECT start_date INTO v_travel FROM public.traveler_bookings WHERE click_id = v_click;
    END IF;

    IF v_old.action_id IS NULL THEN
      INSERT INTO public.partner_actions (action_id, creator_id, click_id, sub_id, partner, state, price_eur, profit_eur,
                                         booked_on, travel_date, share_pct, tp_updated_at)
      VALUES (v_action, v_creator, v_click, v_sub, COALESCE(v_partner, ''), v_state,
              NULLIF(r ->> 'price_eur', '')::numeric, NULLIF(r ->> 'profit_eur', '')::numeric,
              NULLIF(left(r ->> 'booked_on', 10), '')::date, v_travel,
              (public.creator_tier_info(v_creator) ->> 'share_pct')::numeric,
              NULLIF(r ->> 'updated_at', '')::timestamptz);
    ELSE
      UPDATE public.partner_actions SET
        state = COALESCE(v_state, state),
        price_eur = COALESCE(NULLIF(r ->> 'price_eur', '')::numeric, price_eur),
        profit_eur = COALESCE(NULLIF(r ->> 'profit_eur', '')::numeric, profit_eur),
        booked_on = COALESCE(NULLIF(left(r ->> 'booked_on', 10), '')::date, booked_on),
        travel_date = COALESCE(travel_date, v_travel),
        tp_updated_at = COALESCE(NULLIF(r ->> 'updated_at', '')::timestamptz, tp_updated_at),
        updated_at = now()
      WHERE action_id = v_action;

      -- A cancelled booking reverses its commission (and takes it back from the wallet if released).
      IF v_state = 'canceled' AND v_old.commission_id IS NOT NULL THEN
        SELECT * INTO v_comm FROM public.affiliate_commissions WHERE id = v_old.commission_id;
        IF v_comm.status IN ('pending', 'approved') THEN
          UPDATE public.affiliate_commissions SET status = 'reversed', reversal_reason = 'The booking was cancelled'
            WHERE id = v_comm.id;
        END IF;
      END IF;
    END IF;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.sync_creator_partner_actions(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_creator_partner_actions(jsonb) TO service_role;

-- Payout UUIDs the sync already stored (so it only asks Travelpayouts about new ones).
CREATE OR REPLACE FUNCTION public.known_partner_payment_uuids()
RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT COALESCE(array_agg(tp_payment_uuid), '{}') FROM public.partner_payouts_received WHERE tp_payment_uuid IS NOT NULL $$;
REVOKE ALL ON FUNCTION public.known_partner_payment_uuids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.known_partner_payment_uuids() TO service_role;

-- Stores one Travelpayouts payout and links the creator bookings in it.
-- _payment: {payment_uuid, paid_at, amount, currency}; _actions: [{action_id, amount}] in the payout's currency.
-- Travelpayouts may prefix action ids with the programme ("100:123"); both forms are matched.
CREATE OR REPLACE FUNCTION public.sync_partner_payment(_payment jsonb, _actions jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uuid text := left(btrim(COALESCE(_payment ->> 'payment_uuid', '')), 64); v_cur text; a jsonb; v_id text; v_n integer := 0;
BEGIN
  IF v_uuid = '' THEN RETURN 0; END IF;
  v_cur := lower(left(COALESCE(NULLIF(btrim(_payment ->> 'currency'), ''), 'eur'), 3));
  INSERT INTO public.partner_payouts_received (tp_payment_uuid, paid_at, amount, currency)
  VALUES (v_uuid, COALESCE(NULLIF(left(_payment ->> 'paid_at', 10), '')::date, current_date),
          COALESCE(NULLIF(_payment ->> 'amount', '')::numeric, 0), v_cur)
  ON CONFLICT (tp_payment_uuid) DO NOTHING;

  FOR a IN SELECT * FROM jsonb_array_elements(COALESCE(_actions, '[]'::jsonb)) LOOP
    v_id := btrim(COALESCE(a ->> 'action_id', ''));
    CONTINUE WHEN v_id = '';
    UPDATE public.partner_actions SET tp_payment_uuid = v_uuid,
           payout_amount = NULLIF(a ->> 'amount', '')::numeric, payout_currency = v_cur, updated_at = now()
      WHERE (action_id = v_id OR action_id = split_part(v_id, ':', 2) OR split_part(action_id, ':', 2) = v_id)
        AND tp_payment_uuid IS NULL;
    v_n := v_n + (CASE WHEN FOUND THEN 1 ELSE 0 END);
  END LOOP;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.sync_partner_payment(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_partner_payment(jsonb, jsonb) TO service_role;

-- Turns the paid creator bookings covered by a received payout into commissions (internal).
CREATE OR REPLACE FUNCTION public.receive_partner_payout(_payout uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE p public.partner_payouts_received%ROWTYPE; a public.partner_actions%ROWTYPE; v_gross numeric; v_id uuid; v_n integer := 0;
BEGIN
  SELECT * INTO p FROM public.partner_payouts_received WHERE id = _payout FOR UPDATE;
  IF p.zar_rate IS NULL THEN RAISE EXCEPTION 'Confirm the rand amount first'; END IF;
  PERFORM set_config('traveloguex.commission_from_booking', 'on', true);

  FOR a IN
    SELECT * FROM public.partner_actions pa
    WHERE pa.commission_id IS NULL AND pa.state = 'paid'
      AND ((p.tp_payment_uuid IS NOT NULL AND pa.tp_payment_uuid = p.tp_payment_uuid)
        OR (p.tp_payment_uuid IS NULL AND pa.tp_payment_uuid IS NULL
            AND COALESCE(pa.tp_updated_at::date, pa.booked_on) <= p.covers_until))
    FOR UPDATE
  LOOP
    -- Rand amount: the booking's share of the synced payout, or its euro profit at the confirmed rate.
    v_gross := round(CASE
      WHEN p.tp_payment_uuid IS NOT NULL AND a.payout_amount IS NOT NULL THEN a.payout_amount * p.zar_rate
      WHEN p.currency = 'eur' AND a.profit_eur IS NOT NULL THEN a.profit_eur * p.zar_rate
      ELSE NULL END, 2);
    CONTINUE WHEN v_gross IS NULL OR v_gross <= 0;

    INSERT INTO public.affiliate_commissions (creator_id, source, partner, description, gross_amount, currency, share_pct,
                                              creator_amount, reference, action_id, received_at, hold_from, held_until,
                                              partner_payout_id)
    VALUES (a.creator_id, 'travelpayouts', a.partner,
            'Partner booking' || CASE WHEN a.booked_on IS NOT NULL THEN ' of ' || to_char(a.booked_on, 'DD Mon YYYY') ELSE '' END,
            v_gross, 'ZAR', a.share_pct, 0, a.action_id, a.action_id, p.paid_at::timestamptz,
            COALESCE(a.travel_date, a.booked_on, p.paid_at),
            public.creator_hold_end(GREATEST(COALESCE(a.travel_date, a.booked_on, p.paid_at), p.paid_at)),
            p.id)
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_id;
    IF v_id IS NOT NULL THEN
      UPDATE public.partner_actions SET commission_id = v_id, updated_at = now() WHERE action_id = a.action_id;
      v_n := v_n + 1;
    END IF;
  END LOOP;

  PERFORM set_config('traveloguex.commission_from_booking', 'off', true);
  UPDATE public.partner_payouts_received SET commissions_created = commissions_created + v_n WHERE id = p.id;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.receive_partner_payout(uuid) FROM PUBLIC, anon, authenticated;

-- Admin confirms a synced Travelpayouts payout reached the bank, with the rand amount received.
CREATE OR REPLACE FUNCTION public.admin_confirm_partner_payout(_payout uuid, _zar_received numeric)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE p public.partner_payouts_received%ROWTYPE; v_n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO p FROM public.partner_payouts_received WHERE id = _payout FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payout not found'; END IF;
  IF p.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'This payout was already confirmed'; END IF;
  IF _zar_received IS NULL OR _zar_received <= 0 OR p.amount <= 0 THEN RAISE EXCEPTION 'Enter the rand amount that reached the bank'; END IF;
  UPDATE public.partner_payouts_received
    SET zar_received = round(_zar_received, 2), zar_rate = round(_zar_received / amount, 6),
        confirmed_at = now(), confirmed_by = auth.uid()
    WHERE id = _payout;
  v_n := public.receive_partner_payout(_payout);
  PERFORM public.payout_audit('partner_payout_confirmed', NULL, NULL,
    jsonb_build_object('payout', _payout, 'zar_received', _zar_received, 'commissions', v_n));
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.admin_confirm_partner_payout(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_partner_payout(uuid, numeric) TO authenticated;

-- Admin records a Travelpayouts payout by hand (when the API token isn't set up): the euro amount,
-- the rand that arrived, and the last booking-confirmation date it covers.
CREATE OR REPLACE FUNCTION public.admin_record_partner_payout(_paid_at date, _amount_eur numeric, _zar_received numeric,
                                                              _covers_until date, _note text DEFAULT '')
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid; v_n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _paid_at IS NULL OR _covers_until IS NULL OR _covers_until > _paid_at THEN
    RAISE EXCEPTION 'Give the payout date and a cover date on or before it';
  END IF;
  IF COALESCE(_amount_eur, 0) <= 0 OR COALESCE(_zar_received, 0) <= 0 THEN
    RAISE EXCEPTION 'Enter the euro amount and the rand that reached the bank';
  END IF;
  INSERT INTO public.partner_payouts_received (paid_at, amount, currency, zar_received, zar_rate, covers_until, note,
                                               confirmed_at, confirmed_by)
  VALUES (_paid_at, round(_amount_eur, 2), 'eur', round(_zar_received, 2), round(_zar_received / _amount_eur, 6),
          _covers_until, left(COALESCE(_note, ''), 300), now(), auth.uid())
  RETURNING id INTO v_id;
  v_n := public.receive_partner_payout(v_id);
  PERFORM public.payout_audit('partner_payout_recorded', NULL, NULL,
    jsonb_build_object('payout', v_id, 'amount_eur', _amount_eur, 'zar_received', _zar_received, 'commissions', v_n));
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION public.admin_record_partner_payout(date, numeric, numeric, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_partner_payout(date, numeric, numeric, date, text) TO authenticated;

-- Admin sets a booking's trip date (the holding period counts from it).
CREATE OR REPLACE FUNCTION public.admin_set_partner_travel_date(_action text, _travel date)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_comm uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.partner_actions SET travel_date = _travel, updated_at = now() WHERE action_id = _action
    RETURNING commission_id INTO v_comm;
  IF v_comm IS NOT NULL AND _travel IS NOT NULL THEN
    PERFORM set_config('traveloguex.commission_from_booking', 'on', true);
    UPDATE public.affiliate_commissions
      SET hold_from = _travel, held_until = public.creator_hold_end(GREATEST(_travel, received_at::date))
      WHERE id = v_comm AND status = 'pending';
    PERFORM set_config('traveloguex.commission_from_booking', 'off', true);
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_partner_travel_date(text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_partner_travel_date(text, date) TO authenticated;

-- ---------------------------------------------------------------- 5. bank details (owner and admins only)

CREATE OR REPLACE FUNCTION public.is_valid_sa_id(_id text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = public
AS $$
DECLARE s int := 0; d int; i int;
BEGIN
  IF _id !~ '^[0-9]{13}$' THEN RETURN false; END IF;
  -- Luhn check over all 13 digits.
  FOR i IN 1..13 LOOP
    d := substr(_id, 14 - i, 1)::int;
    IF i % 2 = 0 THEN d := d * 2; IF d > 9 THEN d := d - 9; END IF; END IF;
    s := s + d;
  END LOOP;
  RETURN s % 10 = 0;
END $$;

CREATE TABLE IF NOT EXISTS public.creator_payout_details (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  account_holder text NOT NULL CHECK (char_length(btrim(account_holder)) BETWEEN 2 AND 100),
  bank_name text NOT NULL CHECK (char_length(btrim(bank_name)) BETWEEN 2 AND 80),
  branch_code text NOT NULL CHECK (branch_code ~ '^[0-9]{6}$'),
  account_number text NOT NULL CHECK (account_number ~ '^[0-9]{6,16}$'),
  account_type text NOT NULL CHECK (account_type IN ('cheque', 'savings', 'transmission')),
  id_type text NOT NULL CHECK (id_type IN ('sa_id', 'passport')),
  id_number text NOT NULL CHECK (char_length(id_number) BETWEEN 6 AND 20),
  tax_number text CHECK (tax_number IS NULL OR tax_number ~ '^[01239][0-9]{9}$'),
  verified_at timestamptz,
  verified_by uuid,
  verification_method text NOT NULL DEFAULT '' CHECK (verification_method IN ('', 'manual', 'paystack')),
  provider_recipient_code text,
  changed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.creator_payout_details ENABLE ROW LEVEL SECURITY;
-- No policies and no grants: nobody reads this table directly from the browser, not even the owner.
-- The functions below return masked values to the owner and full values to admins only (logged).
REVOKE ALL ON public.creator_payout_details FROM anon, authenticated;
GRANT ALL ON public.creator_payout_details TO service_role;

CREATE OR REPLACE FUNCTION public.mask_tail(_v text, _keep int) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _v IS NULL THEN NULL WHEN char_length(_v) <= _keep THEN repeat('•', char_length(_v))
              ELSE repeat('•', LEAST(char_length(_v) - _keep, 8)) || right(_v, _keep) END
$$;

CREATE OR REPLACE FUNCTION public.masked_payout_details(d public.creator_payout_details)
RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'account_holder', d.account_holder,
    'bank_name', d.bank_name,
    'branch_code', d.branch_code,
    'account_number', public.mask_tail(d.account_number, 4),
    'account_type', d.account_type,
    'id_type', d.id_type,
    'id_number', public.mask_tail(d.id_number, 3),
    'tax_number', public.mask_tail(d.tax_number, 3),
    'has_tax_number', d.tax_number IS NOT NULL,
    'verified', d.verified_at IS NOT NULL,
    'verified_at', d.verified_at,
    'verification_method', d.verification_method,
    'changed_at', d.changed_at)
$$;
REVOKE ALL ON FUNCTION public.masked_payout_details(public.creator_payout_details) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.my_payout_details()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE d public.creator_payout_details%ROWTYPE;
BEGIN
  SELECT * INTO d FROM public.creator_payout_details WHERE member_id = public.current_member_id();
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN public.masked_payout_details(d);
END $$;
REVOKE ALL ON FUNCTION public.my_payout_details() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_payout_details() TO authenticated;

-- Saves the signed-in creator's bank details. A change clears the "checked" mark, so the next payout
-- waits until an admin checks the new account, and the member gets a notice in case it wasn't them.
CREATE OR REPLACE FUNCTION public.save_my_payout_details(
  _account_holder text, _bank_name text, _branch_code text, _account_number text, _account_type text,
  _id_type text, _id_number text, _tax_number text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_acc text := regexp_replace(COALESCE(_account_number, ''), '\s', '', 'g');
  v_branch text := regexp_replace(COALESCE(_branch_code, ''), '\s', '', 'g');
  v_id text := upper(regexp_replace(COALESCE(_id_number, ''), '\s', '', 'g'));
  v_tax text := NULLIF(regexp_replace(COALESCE(_tax_number, ''), '\s', '', 'g'), '');
  d public.creator_payout_details%ROWTYPE;
  v_existed boolean;
BEGIN
  IF v_me IS NULL OR NOT EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = v_me) THEN
    RAISE EXCEPTION 'Payout details are for partner programme members';
  END IF;
  IF char_length(btrim(COALESCE(_account_holder, ''))) < 2 THEN RAISE EXCEPTION 'Enter the account holder''s name'; END IF;
  IF v_branch !~ '^[0-9]{6}$' THEN RAISE EXCEPTION 'The branch code has 6 digits'; END IF;
  IF v_acc !~ '^[0-9]{6,16}$' THEN RAISE EXCEPTION 'The account number should be 6 to 16 digits'; END IF;
  IF _id_type = 'sa_id' AND NOT public.is_valid_sa_id(v_id) THEN RAISE EXCEPTION 'That South African ID number isn''t valid'; END IF;
  IF _id_type = 'passport' AND v_id !~ '^[A-Z0-9]{6,20}$' THEN RAISE EXCEPTION 'Enter the passport number as printed'; END IF;
  IF _id_type NOT IN ('sa_id', 'passport') THEN RAISE EXCEPTION 'Choose ID or passport'; END IF;
  IF v_tax IS NOT NULL AND v_tax !~ '^[01239][0-9]{9}$' THEN RAISE EXCEPTION 'A SARS tax reference has 10 digits'; END IF;

  v_existed := EXISTS (SELECT 1 FROM public.creator_payout_details WHERE member_id = v_me);
  INSERT INTO public.creator_payout_details AS p (member_id, account_holder, bank_name, branch_code, account_number,
                                                  account_type, id_type, id_number, tax_number)
  VALUES (v_me, btrim(_account_holder), btrim(_bank_name), v_branch, v_acc, _account_type, _id_type, v_id, v_tax)
  ON CONFLICT (member_id) DO UPDATE SET
    account_holder = EXCLUDED.account_holder, bank_name = EXCLUDED.bank_name, branch_code = EXCLUDED.branch_code,
    account_number = EXCLUDED.account_number, account_type = EXCLUDED.account_type, id_type = EXCLUDED.id_type,
    id_number = EXCLUDED.id_number, tax_number = EXCLUDED.tax_number,
    -- Only bank or identity changes need a new check; adding a tax number doesn't.
    verified_at = CASE WHEN (p.account_holder, p.branch_code, p.account_number, p.account_type, p.id_type, p.id_number)
                            IS NOT DISTINCT FROM (EXCLUDED.account_holder, EXCLUDED.branch_code, EXCLUDED.account_number,
                                                  EXCLUDED.account_type, EXCLUDED.id_type, EXCLUDED.id_number)
                       THEN p.verified_at END,
    verified_by = CASE WHEN p.account_number = EXCLUDED.account_number AND p.branch_code = EXCLUDED.branch_code
                            AND p.account_holder = EXCLUDED.account_holder AND p.id_number = EXCLUDED.id_number
                            AND p.account_type = EXCLUDED.account_type AND p.id_type = EXCLUDED.id_type
                       THEN p.verified_by END,
    verification_method = CASE WHEN p.account_number = EXCLUDED.account_number AND p.branch_code = EXCLUDED.branch_code
                                    AND p.account_holder = EXCLUDED.account_holder AND p.id_number = EXCLUDED.id_number
                                    AND p.account_type = EXCLUDED.account_type AND p.id_type = EXCLUDED.id_type
                               THEN p.verification_method ELSE '' END,
    provider_recipient_code = CASE WHEN p.account_number = EXCLUDED.account_number AND p.branch_code = EXCLUDED.branch_code
                                        AND p.account_holder = EXCLUDED.account_holder
                                   THEN p.provider_recipient_code END,
    changed_at = now()
  RETURNING * INTO d;

  PERFORM public.payout_audit(CASE WHEN v_existed THEN 'details_changed' ELSE 'details_added' END, v_me, NULL,
    jsonb_build_object('bank', d.bank_name, 'account_last4', right(d.account_number, 4)));
  IF v_existed THEN
    PERFORM public.notify_member(v_me, NULL, 'creator_commission', 'Your payout bank details were changed',
      'If you didn''t make this change, contact TravelogueX support straight away.', '/dashboard?section=payouts');
  END IF;
  RETURN public.masked_payout_details(d);
END $$;
REVOKE ALL ON FUNCTION public.save_my_payout_details(text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_payout_details(text, text, text, text, text, text, text, text) TO authenticated;

-- Admin list (masked) of creators' payout details.
CREATE OR REPLACE FUNCTION public.admin_list_payout_details()
RETURNS TABLE (member_id uuid, full_name text, details jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT d.member_id, m.full_name, public.masked_payout_details(d)
    FROM public.creator_payout_details d JOIN public.members m ON m.id = d.member_id
    ORDER BY d.changed_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_payout_details() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_payout_details() TO authenticated;

-- Full details for one creator, to check them against a bank letter or the bank's own check. Logged.
CREATE OR REPLACE FUNCTION public.admin_reveal_payout_details(_member uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE d public.creator_payout_details%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO d FROM public.creator_payout_details WHERE member_id = _member;
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM public.payout_audit('details_revealed', _member, NULL, '{}'::jsonb);
  RETURN jsonb_build_object('account_holder', d.account_holder, 'bank_name', d.bank_name, 'branch_code', d.branch_code,
    'account_number', d.account_number, 'account_type', d.account_type, 'id_type', d.id_type, 'id_number', d.id_number,
    'tax_number', d.tax_number, 'verified_at', d.verified_at, 'changed_at', d.changed_at);
END $$;
REVOKE ALL ON FUNCTION public.admin_reveal_payout_details(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reveal_payout_details(uuid) TO authenticated;

-- Admin marks the account as checked (name and ID match the bank's records). _changed_at must match
-- the details the admin looked at, so a change made in between isn't marked checked by mistake.
CREATE OR REPLACE FUNCTION public.admin_mark_payout_details_checked(_member uuid, _changed_at timestamptz, _checked boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.creator_payout_details
    SET verified_at = CASE WHEN _checked THEN now() END, verified_by = CASE WHEN _checked THEN auth.uid() END,
        verification_method = CASE WHEN _checked THEN 'manual' ELSE '' END
    WHERE member_id = _member AND date_trunc('milliseconds', changed_at) = date_trunc('milliseconds', _changed_at);
  IF NOT FOUND THEN RAISE EXCEPTION 'These details changed since you opened them. Reload and check again.'; END IF;
  PERFORM public.payout_audit(CASE WHEN _checked THEN 'details_checked' ELSE 'details_unchecked' END, _member, NULL, '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_mark_payout_details_checked(uuid, timestamptz, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_payout_details_checked(uuid, timestamptz, boolean) TO authenticated;

-- ---------------------------------------------------------------- 6. monthly payout runs

CREATE TABLE IF NOT EXISTS public.creator_payout_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period date NOT NULL CHECK (period = date_trunc('month', period)::date),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'completed', 'cancelled')),
  min_amount numeric(12, 2) NOT NULL,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  item_count integer NOT NULL DEFAULT 0,
  skipped jsonb NOT NULL DEFAULT '[]'::jsonb,
  provider text NOT NULL DEFAULT 'manual',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid,
  approved_at timestamptz,
  export_count integer NOT NULL DEFAULT 0,
  last_exported_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS creator_payout_runs_period_uq ON public.creator_payout_runs(period) WHERE status <> 'cancelled';

CREATE TABLE IF NOT EXISTS public.creator_payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.creator_payout_runs(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  status text NOT NULL DEFAULT 'included' CHECK (status IN ('included', 'approved', 'sending', 'paid', 'failed', 'removed')),
  withdrawal_id uuid REFERENCES public.withdrawal_requests(id) ON DELETE SET NULL,
  bank_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_reference text,
  provider_status text NOT NULL DEFAULT '',
  failure_reason text NOT NULL DEFAULT '',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, member_id)
);
CREATE INDEX IF NOT EXISTS creator_payout_items_member_idx ON public.creator_payout_items(member_id, created_at DESC);

ALTER TABLE public.creator_payout_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_payout_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read payout runs" ON public.creator_payout_runs;
CREATE POLICY "Admins read payout runs" ON public.creator_payout_runs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Creators and admins read payout items" ON public.creator_payout_items;
CREATE POLICY "Creators and admins read payout items" ON public.creator_payout_items
  FOR SELECT TO authenticated USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
-- All writes go through the functions below.
REVOKE ALL ON public.creator_payout_runs, public.creator_payout_items FROM anon, authenticated;
GRANT SELECT ON public.creator_payout_runs, public.creator_payout_items TO authenticated;
GRANT ALL ON public.creator_payout_runs, public.creator_payout_items TO service_role;

CREATE OR REPLACE FUNCTION public.refresh_payout_run_totals(_run uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.creator_payout_runs r SET
    total = COALESCE((SELECT sum(amount) FROM public.creator_payout_items WHERE run_id = r.id AND status <> 'removed'), 0),
    item_count = (SELECT count(*) FROM public.creator_payout_items WHERE run_id = r.id AND status <> 'removed')
  WHERE r.id = _run
$$;
REVOKE ALL ON FUNCTION public.refresh_payout_run_totals(uuid) FROM PUBLIC, anon, authenticated;

-- Builds (or rebuilds) the draft run for a month: every creator whose available rand balance is at or
-- above the minimum and whose bank details were checked. Moves no money.
CREATE OR REPLACE FUNCTION public.admin_prepare_payout_run(_period date DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_period date := date_trunc('month', COALESCE(_period, current_date))::date;
  v_min numeric := public.creator_payout_minimum();
  v_run uuid; v_status text; v_skipped jsonb := '[]'::jsonb; c record;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT id, status INTO v_run, v_status FROM public.creator_payout_runs WHERE period = v_period AND status <> 'cancelled';
  IF v_run IS NOT NULL AND v_status <> 'draft' THEN
    RAISE EXCEPTION 'The % run was already approved', to_char(v_period, 'FMMonth YYYY');
  END IF;
  IF v_run IS NULL THEN
    INSERT INTO public.creator_payout_runs (period, min_amount, created_by, provider)
    VALUES (v_period, v_min, auth.uid(),
            COALESCE((SELECT setting_value #>> '{}' FROM public.withdrawal_settings WHERE setting_key = 'creator_payout_provider'), 'manual'))
    RETURNING id INTO v_run;
  ELSE
    DELETE FROM public.creator_payout_items WHERE run_id = v_run;
    UPDATE public.creator_payout_runs SET min_amount = v_min, created_by = auth.uid(), created_at = now() WHERE id = v_run;
  END IF;

  FOR c IN
    SELECT cp.member_id, m.full_name, cp.status AS creator_status, w.available_balance, w.currency, d.*
      FROM public.creator_profiles cp
      JOIN public.members m ON m.id = cp.member_id
      JOIN public.consultant_wallets w ON w.member_id = cp.member_id
      LEFT JOIN public.creator_payout_details d ON d.member_id = cp.member_id
     WHERE w.available_balance > 0
  LOOP
    IF c.currency <> 'ZAR' THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'Wallet is not in rand');
    ELSIF c.available_balance < v_min THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'Below the minimum');
    ELSIF c.creator_status = 'suspended' THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'Creator is suspended');
    ELSIF c.account_number IS NULL THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'No bank details yet');
    ELSIF c.verified_at IS NULL THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'Bank details not checked yet');
    ELSIF EXISTS (SELECT 1 FROM public.creator_payout_items i JOIN public.creator_payout_runs r ON r.id = i.run_id
                  WHERE i.member_id = c.member_id AND i.status IN ('approved', 'sending') AND r.id <> v_run) THEN
      v_skipped := v_skipped || jsonb_build_object('member_id', c.member_id, 'name', c.full_name, 'amount', c.available_balance, 'reason', 'An earlier payout is still being paid');
    ELSE
      INSERT INTO public.creator_payout_items (run_id, member_id, amount, bank_snapshot)
      VALUES (v_run, c.member_id, floor(c.available_balance * 100) / 100,
              jsonb_build_object('account_holder', c.account_holder, 'bank_name', c.bank_name,
                                 'account_last4', right(c.account_number, 4), 'details_changed_at', c.changed_at));
    END IF;
  END LOOP;

  UPDATE public.creator_payout_runs SET skipped = v_skipped WHERE id = v_run;
  PERFORM public.refresh_payout_run_totals(v_run);
  PERFORM public.payout_audit('run_prepared', NULL, v_run, jsonb_build_object('period', v_period));
  RETURN v_run;
END $$;
REVOKE ALL ON FUNCTION public.admin_prepare_payout_run(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_prepare_payout_run(date) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_payout_item_included(_item uuid, _included boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_run uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.creator_payout_items i SET status = CASE WHEN _included THEN 'included' ELSE 'removed' END, updated_at = now()
    FROM public.creator_payout_runs r
    WHERE i.id = _item AND r.id = i.run_id AND r.status = 'draft' AND i.status IN ('included', 'removed')
    RETURNING i.run_id INTO v_run;
  IF v_run IS NULL THEN RAISE EXCEPTION 'Only items in a draft run can be changed'; END IF;
  PERFORM public.refresh_payout_run_totals(v_run);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_payout_item_included(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_payout_item_included(uuid, boolean) TO authenticated;

-- The approval step. The admin types the run total they reviewed; if anything changed since (a balance,
-- bank details, an item), nothing is approved. Each amount is then held out of the creator's available
-- balance through withdrawal_requests, so it can't be paid twice. Still no money is sent here.
CREATE OR REPLACE FUNCTION public.admin_approve_payout_run(_run uuid, _confirm_total numeric)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE r public.creator_payout_runs%ROWTYPE; i record; v_wid uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO r FROM public.creator_payout_runs WHERE id = _run FOR UPDATE;
  IF NOT FOUND OR r.status <> 'draft' THEN RAISE EXCEPTION 'Only a draft run can be approved'; END IF;
  PERFORM public.refresh_payout_run_totals(_run);
  SELECT * INTO r FROM public.creator_payout_runs WHERE id = _run;
  IF r.item_count = 0 THEN RAISE EXCEPTION 'There is nobody to pay in this run'; END IF;
  IF _confirm_total IS NULL OR round(_confirm_total, 2) <> r.total THEN
    RAISE EXCEPTION 'The total you typed (%) doesn''t match the run total (%)', _confirm_total, r.total;
  END IF;

  FOR i IN
    SELECT it.*, w.id AS wallet_id, w.available_balance, d.verified_at, d.changed_at
      FROM public.creator_payout_items it
      JOIN public.consultant_wallets w ON w.member_id = it.member_id
      LEFT JOIN public.creator_payout_details d ON d.member_id = it.member_id
     WHERE it.run_id = _run AND it.status = 'included'
     FOR UPDATE OF it, w
  LOOP
    IF i.verified_at IS NULL OR i.changed_at IS DISTINCT FROM (i.bank_snapshot ->> 'details_changed_at')::timestamptz THEN
      RAISE EXCEPTION 'Bank details changed for a creator in this run. Prepare the run again.';
    END IF;
    IF i.available_balance < i.amount THEN
      RAISE EXCEPTION 'A creator''s available balance dropped since the run was prepared. Prepare the run again.';
    END IF;
    INSERT INTO public.withdrawal_requests (member_id, wallet_id, amount, currency, method, payout_details, status, admin_notes)
    VALUES (i.member_id, i.wallet_id, i.amount, 'ZAR', 'eft', i.bank_snapshot || jsonb_build_object('payout_run', _run),
            'pending', 'Creator payout run ' || to_char(r.period, 'Mon YYYY'))
    RETURNING id INTO v_wid;
    UPDATE public.withdrawal_requests SET status = 'approved', processed_by = auth.uid() WHERE id = v_wid;
    UPDATE public.creator_payout_items SET status = 'approved', withdrawal_id = v_wid, updated_at = now() WHERE id = i.id;
  END LOOP;

  UPDATE public.creator_payout_runs SET status = 'approved', approved_by = auth.uid(), approved_at = now() WHERE id = _run;
  PERFORM public.payout_audit('run_approved', NULL, _run, jsonb_build_object('total', r.total, 'items', r.item_count));
END $$;
REVOKE ALL ON FUNCTION public.admin_approve_payout_run(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_payout_run(uuid, numeric) TO authenticated;

-- Rows for the bank's bulk EFT file: full account numbers, so admins only, and every export is logged.
CREATE OR REPLACE FUNCTION public.admin_payout_run_export(_run uuid)
RETURNS TABLE (item_id uuid, member_id uuid, beneficiary text, bank_name text, branch_code text, account_number text,
               account_type text, amount numeric, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE r public.creator_payout_runs%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO r FROM public.creator_payout_runs WHERE id = _run;
  IF NOT FOUND OR r.status NOT IN ('approved', 'completed') THEN RAISE EXCEPTION 'Approve the run before exporting it'; END IF;
  UPDATE public.creator_payout_runs SET export_count = export_count + 1, last_exported_at = now() WHERE id = _run;
  PERFORM public.payout_audit('run_exported', NULL, _run, '{}'::jsonb);
  RETURN QUERY
    SELECT i.id, i.member_id, d.account_holder, d.bank_name, d.branch_code, d.account_number, d.account_type, i.amount,
           left('TravelogueX ' || to_char(r.period, 'Mon YY'), 20)
      FROM public.creator_payout_items i JOIN public.creator_payout_details d ON d.member_id = i.member_id
     WHERE i.run_id = _run AND i.status IN ('approved', 'sending')
       -- Bank details changed after approval are left out: settle that item as failed and pay it next month.
       AND d.changed_at = (i.bank_snapshot ->> 'details_changed_at')::timestamptz
     ORDER BY d.account_holder;
END $$;
REVOKE ALL ON FUNCTION public.admin_payout_run_export(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_payout_run_export(uuid) TO authenticated;

-- Settles one item after the money was (or wasn't) paid. Paid: the held amount leaves the wallet.
-- Failed: it goes back to the creator's available balance for the next run.
CREATE OR REPLACE FUNCTION public.settle_payout_item(_item uuid, _paid boolean, _reference text, _reason text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE i public.creator_payout_items%ROWTYPE;
BEGIN
  SELECT * INTO i FROM public.creator_payout_items WHERE id = _item FOR UPDATE;
  IF NOT FOUND OR i.status NOT IN ('approved', 'sending') THEN RETURN; END IF;
  IF _paid THEN
    UPDATE public.withdrawal_requests SET status = 'paid', payment_reference = left(COALESCE(_reference, ''), 100)
      WHERE id = i.withdrawal_id;
    UPDATE public.creator_payout_items SET status = 'paid', paid_at = now(),
           provider_reference = COALESCE(NULLIF(left(_reference, 100), ''), provider_reference), updated_at = now()
      WHERE id = _item;
    PERFORM public.notify_member(i.member_id, NULL, 'creator_commission', 'Your payout of ' || i.amount || ' ZAR was sent',
      'It usually shows in your bank account within 1 to 2 working days.', '/dashboard?section=payouts');
  ELSE
    UPDATE public.withdrawal_requests SET status = 'rejected', rejection_reason = left(COALESCE(NULLIF(_reason, ''), 'Payment failed'), 200)
      WHERE id = i.withdrawal_id;
    UPDATE public.creator_payout_items SET status = 'failed', failure_reason = left(COALESCE(_reason, ''), 200), updated_at = now()
      WHERE id = _item;
    PERFORM public.notify_member(i.member_id, NULL, 'creator_commission', 'Your payout couldn''t be paid',
      'Please check your bank details. The money is back in your available balance for the next payout.', '/dashboard?section=payouts');
  END IF;
  UPDATE public.creator_payout_runs r SET status = 'completed', completed_at = now()
    WHERE r.id = i.run_id AND r.status = 'approved'
      AND NOT EXISTS (SELECT 1 FROM public.creator_payout_items x WHERE x.run_id = r.id AND x.status IN ('approved', 'sending'));
END $$;
REVOKE ALL ON FUNCTION public.settle_payout_item(uuid, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_payout_item(uuid, boolean, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_settle_payout_item(_item uuid, _paid boolean, _reference text DEFAULT '', _reason text DEFAULT '')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_run uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT run_id INTO v_run FROM public.creator_payout_items WHERE id = _item AND status IN ('approved', 'sending');
  IF v_run IS NULL THEN RAISE EXCEPTION 'This item is not waiting to be paid'; END IF;
  PERFORM public.settle_payout_item(_item, _paid, _reference, _reason);
  PERFORM public.payout_audit(CASE WHEN _paid THEN 'item_paid' ELSE 'item_failed' END,
    (SELECT member_id FROM public.creator_payout_items WHERE id = _item), v_run,
    jsonb_build_object('item', _item, 'reference', _reference, 'reason', _reason));
END $$;
REVOKE ALL ON FUNCTION public.admin_settle_payout_item(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_settle_payout_item(uuid, boolean, text, text) TO authenticated;

-- Cancels a draft, or an approved run where nothing was paid or sent yet (held money goes back).
CREATE OR REPLACE FUNCTION public.admin_cancel_payout_run(_run uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE r public.creator_payout_runs%ROWTYPE; i record;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO r FROM public.creator_payout_runs WHERE id = _run FOR UPDATE;
  IF NOT FOUND OR r.status NOT IN ('draft', 'approved') THEN RAISE EXCEPTION 'This run can''t be cancelled'; END IF;
  IF EXISTS (SELECT 1 FROM public.creator_payout_items WHERE run_id = _run AND status IN ('sending', 'paid')) THEN
    RAISE EXCEPTION 'Some payments in this run were already sent. Settle them one by one instead.';
  END IF;
  FOR i IN SELECT * FROM public.creator_payout_items WHERE run_id = _run AND status = 'approved' LOOP
    UPDATE public.withdrawal_requests SET status = 'rejected', rejection_reason = 'Payout run cancelled' WHERE id = i.withdrawal_id;
  END LOOP;
  UPDATE public.creator_payout_items SET status = 'removed', updated_at = now() WHERE run_id = _run AND status IN ('included', 'approved');
  UPDATE public.creator_payout_runs SET status = 'cancelled', cancelled_at = now() WHERE id = _run;
  PERFORM public.payout_audit('run_cancelled', NULL, _run, '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_cancel_payout_run(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_cancel_payout_run(uuid) TO authenticated;

-- ---------------------------------------------------------------- 7. provider adapter support (service role only)

-- Items of an approved run with full bank details, for the provider adapter. The adapter checks the
-- caller is an admin and the provider setting is on before calling this.
CREATE OR REPLACE FUNCTION public.provider_payout_items(_run uuid)
RETURNS TABLE (item_id uuid, member_id uuid, amount numeric, account_holder text, bank_name text, branch_code text,
               account_number text, account_type text, id_type text, id_number text, recipient_code text, status text,
               provider_reference text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT i.id, i.member_id, i.amount, d.account_holder, d.bank_name, d.branch_code, d.account_number, d.account_type,
         d.id_type, d.id_number, d.provider_recipient_code, i.status, i.provider_reference
    FROM public.creator_payout_items i
    JOIN public.creator_payout_runs r ON r.id = i.run_id AND r.status = 'approved'
    JOIN public.creator_payout_details d ON d.member_id = i.member_id AND d.verified_at IS NOT NULL
         AND d.changed_at = (i.bank_snapshot ->> 'details_changed_at')::timestamptz
   WHERE i.run_id = _run AND i.status = 'approved'
$$;
REVOKE ALL ON FUNCTION public.provider_payout_items(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_payout_items(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.provider_mark_item_sending(_item uuid, _reference text, _provider_status text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.creator_payout_items SET status = 'sending', provider_reference = left(_reference, 100),
         provider_status = left(COALESCE(_provider_status, ''), 40), updated_at = now()
   WHERE id = _item AND status = 'approved'
$$;
REVOKE ALL ON FUNCTION public.provider_mark_item_sending(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_mark_item_sending(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.provider_note_item(_item uuid, _provider_status text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.creator_payout_items SET provider_status = left(COALESCE(_provider_status, ''), 40), updated_at = now()
   WHERE id = _item
$$;
REVOKE ALL ON FUNCTION public.provider_note_item(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_note_item(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.provider_set_recipient(_member uuid, _code text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ UPDATE public.creator_payout_details SET provider_recipient_code = left(_code, 60) WHERE member_id = _member $$;
REVOKE ALL ON FUNCTION public.provider_set_recipient(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_set_recipient(uuid, text) TO service_role;

-- The provider confirmed the account holder's ID matches the account.
CREATE OR REPLACE FUNCTION public.provider_mark_details_verified(_member uuid, _actor uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.creator_payout_details SET verified_at = now(), verified_by = _actor, verification_method = 'paystack'
   WHERE member_id = _member;
  INSERT INTO public.creator_payout_audit (actor, action, member_id) VALUES (_actor, 'details_checked_by_provider', _member);
END $$;
REVOKE ALL ON FUNCTION public.provider_mark_details_verified(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_mark_details_verified(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.provider_details_for_check(_member uuid)
RETURNS TABLE (account_holder text, branch_code text, bank_name text, account_number text, account_type text,
               id_type text, id_number text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT account_holder, branch_code, bank_name, account_number, account_type, id_type, id_number
        FROM public.creator_payout_details WHERE member_id = _member $$;
REVOKE ALL ON FUNCTION public.provider_details_for_check(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_details_for_check(uuid) TO service_role;

-- ---------------------------------------------------------------- 8. what creators see

-- Balances for the signed-in creator's payouts page.
CREATE OR REPLACE FUNCTION public.my_creator_payout_summary()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); w public.consultant_wallets%ROWTYPE; v_rate numeric;
BEGIN
  IF v_me IS NULL OR NOT EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = v_me) THEN RETURN NULL; END IF;
  SELECT * INTO w FROM public.consultant_wallets WHERE member_id = v_me;
  v_rate := public.payout_setting_num('creator_eur_zar_estimate', 20);
  RETURN jsonb_build_object(
    -- Booked through your links, not yet paid to TravelogueX (estimate where Travelpayouts shows earnings).
    'tracked_count', (SELECT count(*) FROM public.partner_actions
                      WHERE creator_id = v_me AND commission_id IS NULL AND COALESCE(state, '') <> 'canceled'),
    'tracked_estimate', (SELECT COALESCE(round(sum(profit_eur * v_rate * share_pct / 100), 2), 0) FROM public.partner_actions
                      WHERE creator_id = v_me AND commission_id IS NULL AND COALESCE(state, '') <> 'canceled'),
    -- Received by TravelogueX, waiting out the holding period.
    'holding', (SELECT COALESCE(sum(creator_amount), 0) FROM public.affiliate_commissions
                WHERE creator_id = v_me AND status = 'pending'),
    'next_release', (SELECT min(held_until) FROM public.affiliate_commissions
                     WHERE creator_id = v_me AND status = 'pending' AND held_until IS NOT NULL),
    'available', COALESCE(w.available_balance, 0),
    'in_payout', COALESCE(w.pending_balance, 0),
    'paid_total', COALESCE(w.lifetime_withdrawn, 0),
    'currency', COALESCE(w.currency, 'ZAR'),
    'minimum', public.creator_payout_minimum(),
    'holding_months', public.creator_holding_months(),
    'has_details', EXISTS (SELECT 1 FROM public.creator_payout_details WHERE member_id = v_me),
    'details_checked', EXISTS (SELECT 1 FROM public.creator_payout_details WHERE member_id = v_me AND verified_at IS NOT NULL)
  );
END $$;
REVOKE ALL ON FUNCTION public.my_creator_payout_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_creator_payout_summary() TO authenticated;

-- One month's statement: earnings released, reversals and payouts in the month, with the balance
-- at the start and end of the month. Months run in South African time.
CREATE OR REPLACE FUNCTION public.my_creator_statement(_month date)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_from timestamptz := (date_trunc('month', _month)::date)::timestamp AT TIME ZONE 'Africa/Johannesburg';
  v_to timestamptz := ((date_trunc('month', _month) + interval '1 month')::date)::timestamp AT TIME ZONE 'Africa/Johannesburg';
  v_wallet uuid; v_open numeric; v_close numeric;
BEGIN
  IF v_me IS NULL OR NOT EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = v_me) THEN RETURN NULL; END IF;
  SELECT id INTO v_wallet FROM public.consultant_wallets WHERE member_id = v_me;
  SELECT balance_after INTO v_open FROM public.wallet_transactions
    WHERE wallet_id = v_wallet AND created_at < v_from ORDER BY created_at DESC, id DESC LIMIT 1;
  SELECT balance_after INTO v_close FROM public.wallet_transactions
    WHERE wallet_id = v_wallet AND created_at < v_to ORDER BY created_at DESC, id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'month', to_char(_month, 'YYYY-MM'),
    'opening_available', COALESCE(v_open, 0),
    'closing_available', COALESCE(v_close, 0),
    'earned', (SELECT COALESCE(sum(creator_amount), 0) FROM public.affiliate_commissions
               WHERE creator_id = v_me AND released_at >= v_from AND released_at < v_to),
    'reversed', (SELECT COALESCE(sum(creator_amount), 0) FROM public.affiliate_commissions
                 WHERE creator_id = v_me AND status = 'reversed' AND released_at IS NOT NULL
                   AND reversed_at >= v_from AND reversed_at < v_to),
    'paid_out', (SELECT COALESCE(sum(amount), 0) FROM public.creator_payout_items
                 WHERE member_id = v_me AND status = 'paid' AND paid_at >= v_from AND paid_at < v_to),
    'lines', COALESCE((SELECT jsonb_agg(l ORDER BY l.at) FROM (
        SELECT c.released_at AS at, 'earning' AS kind,
               c.description || ' (' || c.share_pct || '% of ' || c.gross_amount || ' ZAR)' AS label, c.creator_amount AS amount
          FROM public.affiliate_commissions c
         WHERE c.creator_id = v_me AND c.released_at >= v_from AND c.released_at < v_to
        UNION ALL
        SELECT c.reversed_at, 'reversal', 'Reversed: ' || c.description, -c.creator_amount
          FROM public.affiliate_commissions c
         WHERE c.creator_id = v_me AND c.status = 'reversed' AND c.released_at IS NOT NULL
           AND c.reversed_at >= v_from AND c.reversed_at < v_to
        UNION ALL
        SELECT i.paid_at, 'payout', 'Paid to ' || COALESCE(i.bank_snapshot ->> 'bank_name', 'your bank') || ' ••••'
               || COALESCE(i.bank_snapshot ->> 'account_last4', ''), -i.amount
          FROM public.creator_payout_items i
         WHERE i.member_id = v_me AND i.status = 'paid' AND i.paid_at >= v_from AND i.paid_at < v_to
      ) l), '[]'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.my_creator_statement(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_creator_statement(date) TO authenticated;

-- ---------------------------------------------------------------- 9. daily release

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'release-creator-earnings';
-- 02:10 SAST every day.
SELECT cron.schedule('release-creator-earnings', '10 0 * * *', 'SELECT public.release_creator_earnings()');

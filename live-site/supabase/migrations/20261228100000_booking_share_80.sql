-- 28 Dec 2026 (Luciano): on partner bookings TravelogueX keeps 20% of the commission and the creator gets 80%,
-- the same for every tier, with or without co-branding.
-- Plan and priority listing payments by members a creator brings in keep the tier share (30% to 60%).
-- The wording members agree to changed, so both terms versions move to 2026-12-28
-- (matches PARTNER_TERMS_VERSION / COBRAND_TERMS_VERSION in src/lib/partnerTerms.ts).
-- Safe to run more than once. Shares already recorded on earnings are not changed.

BEGIN;

-- The one place the booking share is set (mirrored by BOOKING_SHARE_PCT in src/lib/creatorProgram.ts).
CREATE OR REPLACE FUNCTION public.creator_booking_share_pct()
RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$ SELECT 80::numeric $$;
REVOKE ALL ON FUNCTION public.creator_booking_share_pct() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creator_booking_share_pct() TO service_role;

CREATE OR REPLACE FUNCTION public.partner_terms_current(_programme text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT CASE _programme
    WHEN 'partner' THEN '2026-12-28'
    WHEN 'cobrand' THEN '2026-12-28'
  END
$$;

-- share_pct is the tier share (plans and listings); booking_share_pct is the share of booking commission.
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
  v_pct := LEAST(base_pct[v_tier] + CASE WHEN COALESCE(v_cobrand, false) THEN 5 ELSE 0 END, 60);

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
    'booking_share_pct', public.creator_booking_share_pct(),
    'next_tier_name', CASE WHEN v_tier < 4 THEN names[v_tier + 1] END,
    'next_reach_needed', CASE WHEN v_tier < 4 THEN GREATEST(reach_min[v_tier + 1] - v_reach, 0) END,
    'next_revenue_needed', CASE WHEN v_tier < 4 THEN GREATEST(rev_min[v_tier + 1] - v_revenue, 0) END
  );
END $$;

CREATE OR REPLACE FUNCTION public.tg_commission_before() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_trusted boolean := current_setting('traveloguex.commission_from_booking', true) = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.source = 'adjustment' THEN
      NEW.share_pct := 100;
    ELSIF NOT (v_trusted AND NEW.action_id IS NOT NULL AND NEW.share_pct IS NOT NULL) THEN
      NEW.share_pct := CASE WHEN NEW.source = 'travelpayouts' THEN public.creator_booking_share_pct()
                            ELSE (public.creator_tier_info(NEW.creator_id) ->> 'share_pct')::numeric END;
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
              public.creator_booking_share_pct(),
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

COMMIT;

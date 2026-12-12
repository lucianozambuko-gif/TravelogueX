-- Partner booking commissions without typing (2026-12-11).
--
-- 1. An hourly job calls the partner-bookings-sync function, so bookings and Travelpayouts payouts
--    arrive on their own, not only when a member opens My bookings. The job sends a shared secret
--    kept in Supabase Vault (name: partner_sync_secret); the function checks it against the same
--    Vault secret (check_partner_sync_secret). Until the Vault secret exists, the job does nothing.
-- 2. Admin views: every creator booking with where it stands and what the creator gets
--    (admin_partner_ledger), each creator's totals (admin_creator_earnings), and the sync's last result.
--
-- Additive only.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

ALTER TABLE public.partner_sync_state
  ADD COLUMN IF NOT EXISTS last_creator_bookings integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_trigger text NOT NULL DEFAULT '';

-- ---------------------------------------------------------------- 1. hourly sync

-- Asks the sync function to run. Returns what happened, in words. Never sends money.
CREATE OR REPLACE FUNCTION public.run_partner_sync(_force boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
AS $$
DECLARE v_secret text; v_url text := 'https://mnrlxvexxxulbmofehqj.supabase.co/functions/v1/partner-bookings-sync';
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  BEGIN
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'partner_sync_secret' LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_secret := NULL;
  END;
  IF v_secret IS NULL OR v_secret = '' THEN
    UPDATE public.partner_sync_state SET last_error = 'Automatic sync is not set up yet (partner_sync_secret missing)' WHERE id = 1;
    RETURN 'not set up';
  END IF;
  -- An admin's "Sync now" may skip the 15-minute wait.
  IF _force THEN UPDATE public.partner_sync_state SET last_run_at = 'epoch' WHERE id = 1; END IF;
  UPDATE public.partner_sync_state SET last_error = '' WHERE id = 1 AND last_error LIKE 'Automatic sync is not set up%';
  PERFORM net.http_post(
    url := v_url,
    body := jsonb_build_object('trigger', CASE WHEN _force THEN 'admin' ELSE 'schedule' END),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', v_secret),
    timeout_milliseconds := 60000);
  RETURN 'requested';
END $$;
REVOKE ALL ON FUNCTION public.run_partner_sync(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_partner_sync(boolean) TO authenticated, service_role;

-- The sync function asks this (with the service role) whether a scheduled call's secret is right.
CREATE OR REPLACE FUNCTION public.check_partner_sync_secret(_given text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_secret text;
BEGIN
  BEGIN
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'partner_sync_secret' LIMIT 1;
  EXCEPTION WHEN OTHERS THEN RETURN false;
  END;
  RETURN v_secret IS NOT NULL AND char_length(v_secret) >= 32 AND _given IS NOT NULL AND _given = v_secret;
END $$;
REVOKE ALL ON FUNCTION public.check_partner_sync_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_partner_sync_secret(text) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'partner-bookings-sync';
-- Every hour at 25 past.
SELECT cron.schedule('partner-bookings-sync', '25 * * * *', 'SELECT public.run_partner_sync(false)');

-- ---------------------------------------------------------------- 2. admin views

-- Every creator booking, newest first, with where it stands and what the creator gets.
-- Amounts before Travelpayouts pays TravelogueX are estimates in euro; after, the rand amount is exact.
CREATE OR REPLACE FUNCTION public.admin_partner_ledger(_creator uuid DEFAULT NULL, _limit integer DEFAULT 500)
RETURNS TABLE (
  action_id text, creator_id uuid, creator_name text, referral_code text, partner text, booked_on date, travel_date date,
  booking_state text, price_eur numeric, commission_eur numeric, share_pct numeric, creator_eur_estimate numeric,
  commission_zar numeric, creator_zar numeric, stage text, stage_label text, held_until date, released_at timestamptz,
  in_tp_payout boolean, first_seen_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT a.action_id, a.creator_id, m.full_name, cp.referral_code, a.partner, a.booked_on, a.travel_date,
           a.state, a.price_eur, a.profit_eur, a.share_pct,
           round(a.profit_eur * a.share_pct / 100, 2),
           c.gross_amount, c.creator_amount,
           s.stage, s.label, c.held_until, c.released_at, a.tp_payment_uuid IS NOT NULL, a.first_seen_at
      FROM public.partner_actions a
      JOIN public.creator_profiles cp ON cp.member_id = a.creator_id
      JOIN public.members m ON m.id = a.creator_id
      LEFT JOIN public.affiliate_commissions c ON c.id = a.commission_id
      CROSS JOIN LATERAL (SELECT
        CASE
          WHEN c.status = 'reversed' THEN 'reversed'
          WHEN c.status = 'rejected' THEN 'rejected'
          WHEN c.status = 'approved' THEN 'available'
          WHEN c.status = 'pending' THEN 'holding'
          WHEN a.state = 'canceled' THEN 'cancelled'
          WHEN a.state = 'paid' AND a.tp_payment_uuid IS NOT NULL THEN 'confirm_receipt'
          WHEN a.state = 'paid' THEN 'awaiting_tp_payout'
          ELSE 'booked'
        END AS stage,
        CASE
          WHEN c.status = 'reversed' THEN 'Reversed: booking cancelled after it counted'
          WHEN c.status = 'rejected' THEN 'Rejected'
          WHEN c.status = 'approved' THEN 'In the creator''s wallet'
          WHEN c.status = 'pending' THEN 'Pending until ' || to_char(c.held_until, 'DD Mon YYYY')
          WHEN a.state = 'canceled' THEN 'Cancelled, earns nothing'
          WHEN a.state = 'paid' AND a.tp_payment_uuid IS NOT NULL THEN 'Travelpayouts paid it out: confirm the rand amount'
          WHEN a.state = 'paid' THEN 'Confirmed, waiting for Travelpayouts to pay you'
          ELSE 'Booked, waiting for the partner to confirm'
        END AS label) s
     WHERE _creator IS NULL OR a.creator_id = _creator
     ORDER BY COALESCE(a.booked_on, a.first_seen_at::date) DESC, a.first_seen_at DESC
     LIMIT GREATEST(1, LEAST(COALESCE(_limit, 500), 5000));
END $$;
REVOKE ALL ON FUNCTION public.admin_partner_ledger(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_partner_ledger(uuid, integer) TO authenticated;

-- What each creator has earned and been paid, from bookings through to their bank.
CREATE OR REPLACE FUNCTION public.admin_creator_earnings()
RETURNS TABLE (
  creator_id uuid, creator_name text, referral_code text, status text, bookings bigint, cancelled bigint,
  tracked_eur_estimate numeric, holding_zar numeric, available_zar numeric, in_payout_zar numeric, paid_zar numeric,
  earned_zar numeric, last_booking date
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT cp.member_id, m.full_name, cp.referral_code, cp.status,
           (SELECT count(*) FROM public.partner_actions a WHERE a.creator_id = cp.member_id),
           (SELECT count(*) FROM public.partner_actions a WHERE a.creator_id = cp.member_id AND a.state = 'canceled'),
           (SELECT COALESCE(round(sum(a.profit_eur * a.share_pct / 100), 2), 0) FROM public.partner_actions a
             WHERE a.creator_id = cp.member_id AND a.commission_id IS NULL AND COALESCE(a.state, '') <> 'canceled'),
           (SELECT COALESCE(sum(c.creator_amount), 0) FROM public.affiliate_commissions c
             WHERE c.creator_id = cp.member_id AND c.status = 'pending'),
           COALESCE(w.available_balance, 0), COALESCE(w.pending_balance, 0), COALESCE(w.lifetime_withdrawn, 0),
           (SELECT COALESCE(sum(c.creator_amount), 0) FROM public.affiliate_commissions c
             WHERE c.creator_id = cp.member_id AND c.status = 'approved'),
           (SELECT max(a.booked_on) FROM public.partner_actions a WHERE a.creator_id = cp.member_id)
      FROM public.creator_profiles cp
      JOIN public.members m ON m.id = cp.member_id
      LEFT JOIN public.consultant_wallets w ON w.member_id = cp.member_id
     ORDER BY m.full_name;
END $$;
REVOKE ALL ON FUNCTION public.admin_creator_earnings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_creator_earnings() TO authenticated;

-- The sync's last result, for Admin.
CREATE OR REPLACE FUNCTION public.admin_partner_sync_status()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE s public.partner_sync_state%ROWTYPE; v_secret boolean := false;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO s FROM public.partner_sync_state WHERE id = 1;
  BEGIN
    v_secret := EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'partner_sync_secret' AND decrypted_secret <> '');
  EXCEPTION WHEN OTHERS THEN v_secret := false;
  END;
  RETURN jsonb_build_object(
    'scheduled', v_secret,
    'last_run_at', NULLIF(s.last_run_at, 'epoch'),
    'last_ok_at', s.last_ok_at,
    'last_error', s.last_error,
    'last_matched', s.last_matched,
    'last_creator_bookings', s.last_creator_bookings,
    'last_trigger', s.last_trigger,
    'bookings', (SELECT count(*) FROM public.partner_actions),
    'payouts_to_confirm', (SELECT count(*) FROM public.partner_payouts_received WHERE confirmed_at IS NULL));
END $$;
REVOKE ALL ON FUNCTION public.admin_partner_sync_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_partner_sync_status() TO authenticated;

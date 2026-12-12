-- Agent quotes and deposits.
--
-- A travel agent who has received an enquiry from a traveller can send that
-- traveller a written quote (what's included, dates, total price and the
-- deposit due now). The traveller pays the deposit on TravelogueX through
-- PayFast, the same way consultancy sessions are paid, and the deposit less
-- any TravelogueX fee is credited to the agent's wallet. The balance is
-- settled between the agent and the traveller as the quote describes.
--
-- Prices are in ZAR because PayFast charges in ZAR.
--
-- Every rule is enforced in the database: who may quote whom, what each side
-- may change, and the fee, which is read from withdrawal_settings
-- ('agent_deposit_fee_pct', a percentage, set to 5 below). With no such
-- setting the fee is 0.
-- Only the PayFast webhook (service role) can mark a deposit paid.

-- ---------------------------------------------------------------- table

CREATE TABLE IF NOT EXISTS public.agent_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  traveler_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 140),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 4000),
  travel_start date,
  travel_end date,
  travellers int CHECK (travellers IS NULL OR travellers BETWEEN 1 AND 99),
  currency text NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  total_price numeric(12,2) NOT NULL CHECK (total_price > 0 AND total_price <= 5000000),
  deposit_amount numeric(12,2) NOT NULL CHECK (deposit_amount >= 10 AND deposit_amount <= total_price),
  valid_until date NOT NULL,
  status text NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent', 'declined', 'withdrawn', 'deposit_paid', 'cancelled', 'refunded')),
  fee_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (fee_pct >= 0 AND fee_pct <= 50),
  platform_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (platform_fee >= 0),
  payout_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (payout_amount >= 0),
  traveler_note text CHECK (traveler_note IS NULL OR char_length(traveler_note) <= 1000),
  admin_note text,
  payment_id text UNIQUE,
  amount_paid numeric(12,2),
  paid_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agent_quotes_parties_chk CHECK (agent_member_id <> traveler_member_id),
  CONSTRAINT agent_quotes_dates_chk CHECK (travel_end IS NULL OR travel_start IS NULL OR travel_end >= travel_start)
);

CREATE INDEX IF NOT EXISTS agent_quotes_agent_idx ON public.agent_quotes (agent_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_quotes_traveler_idx ON public.agent_quotes (traveler_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_quotes_status_idx ON public.agent_quotes (status);

DROP TRIGGER IF EXISTS set_agent_quotes_updated_at ON public.agent_quotes;
CREATE TRIGGER set_agent_quotes_updated_at
  BEFORE UPDATE ON public.agent_quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Wallet ledger rows can point at the quote whose deposit they came from.
ALTER TABLE public.wallet_transactions ADD COLUMN IF NOT EXISTS agent_quote_id uuid
  REFERENCES public.agent_quotes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_wallet_tx_agent_quote ON public.wallet_transactions (agent_quote_id);

-- New notification kinds.
ALTER TABLE public.member_notifications DROP CONSTRAINT IF EXISTS member_notifications_kind_check;
ALTER TABLE public.member_notifications ADD CONSTRAINT member_notifications_kind_check CHECK (kind IN (
  'message', 'connection_request', 'connection_accepted',
  'group_join_request', 'group_invite', 'group_approved',
  'creator_commission', 'creator_verified', 'trial_ending', 'plan_ended',
  'agent_quote', 'quote_deposit'
));

-- The fee TravelogueX keeps from each deposit: 5%, chosen by the owner on
-- 12 Dec 2026 (PayFast charges 3.2% + R2 per card payment). Admins can
-- change it in Admin > Agent Deposits; each quote keeps the fee it was sent with.
INSERT INTO public.withdrawal_settings (setting_key, setting_value)
VALUES ('agent_deposit_fee_pct', '5'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;

-- ---------------------------------------------------------------- helpers

-- The current fee on deposits, as a percentage (0 when not set).
CREATE OR REPLACE FUNCTION public.agent_deposit_fee_pct()
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT LEAST(50, GREATEST(0, COALESCE(
    (SELECT CASE WHEN jsonb_typeof(setting_value) = 'number' THEN (setting_value #>> '{}')::numeric END
       FROM public.withdrawal_settings WHERE setting_key = 'agent_deposit_fee_pct' LIMIT 1),
    0)))
$$;
GRANT EXECUTE ON FUNCTION public.agent_deposit_fee_pct() TO authenticated;

-- May this member send quotes? Travel Agent portal on Plan 2 or above (or the
-- free week), the same rule that lets agents show organised trips. Admins too.
CREATE OR REPLACE FUNCTION public.member_can_send_quotes(_member uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members m
    WHERE m.id = _member
      AND (
        public.has_role(m.user_id, 'admin')
        OR (m.profile_category = 'travel_agent' AND public.user_plan_rank(m.user_id) >= 2)
      )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_can_send_quotes(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_send_agent_quotes()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.member_can_send_quotes(public.current_member_id())
$$;
GRANT EXECUTE ON FUNCTION public.can_send_agent_quotes() TO authenticated;

-- ---------------------------------------------------------------- guard

CREATE OR REPLACE FUNCTION public.tg_agent_quotes_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_admin boolean := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin');
  v_service boolean := auth.uid() IS NULL;  -- service role (webhook, admin tools)
  v_open int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT v_service AND NOT v_admin AND NEW.agent_member_id IS DISTINCT FROM v_me THEN
      RAISE EXCEPTION 'You can only send quotes as yourself.';
    END IF;
    IF NOT public.member_can_send_quotes(NEW.agent_member_id) THEN
      RAISE EXCEPTION 'Quotes are for Travel Agents on the Creator & Agent plan or above.';
    END IF;
    -- Quotes answer an enquiry: the traveller must have written to the agent first.
    IF NOT v_admin AND NOT EXISTS (
      SELECT 1 FROM public.private_messages
      WHERE sender_id = NEW.traveler_member_id AND receiver_id = NEW.agent_member_id
    ) THEN
      RAISE EXCEPTION 'You can send a quote once this traveller has sent you an enquiry.';
    END IF;
    IF NEW.trip_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.trips WHERE id = NEW.trip_id AND member_id = NEW.agent_member_id
    ) THEN
      RAISE EXCEPTION 'A quote can only be linked to one of your own trips.';
    END IF;
    SELECT count(*) INTO v_open FROM public.agent_quotes
      WHERE agent_member_id = NEW.agent_member_id AND status = 'sent' AND valid_until >= current_date;
    IF v_open >= 100 THEN
      RAISE EXCEPTION 'You have 100 open quotes. Withdraw some before sending more.';
    END IF;
    IF NEW.valid_until < current_date OR NEW.valid_until > current_date + 90 THEN
      RAISE EXCEPTION 'A quote can be valid for up to 90 days from today.';
    END IF;

    NEW.status := 'sent';
    NEW.currency := 'ZAR';
    NEW.payment_id := NULL;
    NEW.amount_paid := NULL;
    NEW.paid_at := NULL;
    NEW.responded_at := NULL;
    NEW.traveler_note := NULL;
    NEW.admin_note := NULL;
    NEW.fee_pct := public.agent_deposit_fee_pct();
    NEW.platform_fee := round(NEW.deposit_amount * NEW.fee_pct / 100, 2);
    NEW.payout_amount := NEW.deposit_amount - NEW.platform_fee;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  -- UPDATE
  IF NEW.id <> OLD.id OR NEW.agent_member_id <> OLD.agent_member_id
     OR NEW.traveler_member_id <> OLD.traveler_member_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'The parties to a quote cannot change.';
  END IF;

  IF v_service THEN
    RETURN NEW;  -- webhook and service tools
  END IF;

  IF v_admin AND v_me IS DISTINCT FROM OLD.agent_member_id AND v_me IS DISTINCT FROM OLD.traveler_member_id THEN
    -- Admins handle cancellations and refunds; they don't mark deposits paid by hand.
    IF NEW.status = 'deposit_paid' AND OLD.status <> 'deposit_paid' THEN
      RAISE EXCEPTION 'Deposits are marked paid by PayFast only.';
    END IF;
    IF NEW.payment_id IS DISTINCT FROM OLD.payment_id OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
       OR NEW.amount_paid IS DISTINCT FROM OLD.amount_paid THEN
      RAISE EXCEPTION 'Payment details come from PayFast only.';
    END IF;
    IF NEW.status IN ('cancelled', 'refunded') AND OLD.status NOT IN ('sent', 'deposit_paid', 'cancelled', 'refunded') THEN
      RAISE EXCEPTION 'Only open or paid quotes can be cancelled or refunded.';
    END IF;
    RETURN NEW;
  END IF;

  -- From here on, only the agent or the traveller.
  IF NEW.payment_id IS DISTINCT FROM OLD.payment_id OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
     OR NEW.amount_paid IS DISTINCT FROM OLD.amount_paid OR NEW.admin_note IS DISTINCT FROM OLD.admin_note
     OR NEW.fee_pct IS DISTINCT FROM OLD.fee_pct OR NEW.currency IS DISTINCT FROM OLD.currency THEN
    RAISE EXCEPTION 'That part of a quote cannot be changed.';
  END IF;
  IF OLD.status <> 'sent' THEN
    RAISE EXCEPTION 'This quote is closed and can no longer be changed.';
  END IF;

  IF v_me = OLD.agent_member_id THEN
    IF NEW.status NOT IN ('sent', 'withdrawn') THEN
      RAISE EXCEPTION 'You can only withdraw your own quote.';
    END IF;
    IF NEW.traveler_note IS DISTINCT FROM OLD.traveler_note OR NEW.responded_at IS DISTINCT FROM OLD.responded_at THEN
      RAISE EXCEPTION 'That part of a quote cannot be changed.';
    END IF;
    IF NEW.status = 'sent' THEN
      -- Editing an open quote: same rules as a new one.
      IF NEW.trip_id IS DISTINCT FROM OLD.trip_id AND NEW.trip_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.trips WHERE id = NEW.trip_id AND member_id = OLD.agent_member_id
      ) THEN
        RAISE EXCEPTION 'A quote can only be linked to one of your own trips.';
      END IF;
      IF NEW.valid_until < current_date OR NEW.valid_until > current_date + 90 THEN
        RAISE EXCEPTION 'A quote can be valid for up to 90 days from today.';
      END IF;
      NEW.platform_fee := round(NEW.deposit_amount * NEW.fee_pct / 100, 2);
      NEW.payout_amount := NEW.deposit_amount - NEW.platform_fee;
    END IF;
    RETURN NEW;
  END IF;

  IF v_me = OLD.traveler_member_id THEN
    IF NEW.status <> 'declined' THEN
      RAISE EXCEPTION 'You can decline this quote, or pay the deposit to accept it.';
    END IF;
    IF NEW.title <> OLD.title OR NEW.details <> OLD.details
       OR NEW.total_price <> OLD.total_price OR NEW.deposit_amount <> OLD.deposit_amount
       OR NEW.valid_until <> OLD.valid_until OR NEW.trip_id IS DISTINCT FROM OLD.trip_id
       OR NEW.travel_start IS DISTINCT FROM OLD.travel_start OR NEW.travel_end IS DISTINCT FROM OLD.travel_end
       OR NEW.travellers IS DISTINCT FROM OLD.travellers
       OR NEW.platform_fee <> OLD.platform_fee OR NEW.payout_amount <> OLD.payout_amount THEN
      RAISE EXCEPTION 'Only the agent can change the quote itself.';
    END IF;
    NEW.responded_at := now();
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'This quote is not yours.';
END $$;

DROP TRIGGER IF EXISTS agent_quotes_guard ON public.agent_quotes;
CREATE TRIGGER agent_quotes_guard BEFORE INSERT OR UPDATE ON public.agent_quotes
  FOR EACH ROW EXECUTE FUNCTION public.tg_agent_quotes_guard();

-- ---------------------------------------------------------------- notifications + wallet

CREATE OR REPLACE FUNCTION public.tg_agent_quotes_after()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_wallet_id uuid;
  v_wallet_currency text;
  v_new_balance numeric(12,2);
  v_amount text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' sent you a quote',
      NEW.title || ' · deposit R' || to_char(NEW.deposit_amount, 'FM999G999G990D00'),
      '/dashboard?section=quotes');
    RETURN NEW;
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'declined' THEN
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'agent_quote',
      public.member_display_name(NEW.traveler_member_id) || ' declined your quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'withdrawn' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' withdrew a quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'deposit_paid' THEN
    v_amount := 'R' || to_char(NEW.deposit_amount, 'FM999G999G990D00');
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'quote_deposit',
      public.member_display_name(NEW.traveler_member_id) || ' paid the deposit',
      v_amount || ' for ' || NEW.title, '/dashboard?section=quotes');
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'quote_deposit',
      'Deposit received',
      v_amount || ' for ' || NEW.title || '. ' || public.member_display_name(NEW.agent_member_id) || ' will be in touch.',
      '/dashboard?section=quotes');

    -- Credit the agent's wallet, as for a paid consultancy session.
    SELECT id, currency INTO v_wallet_id, v_wallet_currency
      FROM public.consultant_wallets WHERE member_id = NEW.agent_member_id FOR UPDATE;
    IF v_wallet_id IS NULL THEN
      INSERT INTO public.consultant_wallets (member_id, currency, available_balance, lifetime_earnings, lifetime_fees)
      VALUES (NEW.agent_member_id, 'ZAR', NEW.payout_amount, NEW.payout_amount, NEW.platform_fee)
      RETURNING id, available_balance INTO v_wallet_id, v_new_balance;
      v_wallet_currency := 'ZAR';
    ELSIF v_wallet_currency = 'ZAR' THEN
      UPDATE public.consultant_wallets
        SET available_balance = available_balance + NEW.payout_amount,
            lifetime_earnings = lifetime_earnings + NEW.payout_amount,
            lifetime_fees = lifetime_fees + NEW.platform_fee,
            updated_at = now()
        WHERE id = v_wallet_id
        RETURNING available_balance INTO v_new_balance;
    END IF;

    IF v_wallet_currency = 'ZAR' THEN
      INSERT INTO public.wallet_transactions
        (wallet_id, member_id, type, amount, currency, balance_after, agent_quote_id, notes)
      VALUES
        (v_wallet_id, NEW.agent_member_id, 'credit', NEW.payout_amount, 'ZAR', v_new_balance, NEW.id,
         'Deposit for quote: ' || left(NEW.title, 100));
      IF NEW.platform_fee > 0 THEN
        INSERT INTO public.wallet_transactions
          (wallet_id, member_id, type, amount, currency, balance_after, agent_quote_id, notes)
        VALUES
          (v_wallet_id, NEW.agent_member_id, 'fee', NEW.platform_fee, 'ZAR', v_new_balance, NEW.id,
           NEW.fee_pct::text || '% TravelogueX fee on the deposit');
      END IF;
    ELSE
      -- The wallet keeps a single currency and this deposit is in ZAR. Leave
      -- the balance alone and record it for an admin to convert by hand.
      SELECT available_balance INTO v_new_balance FROM public.consultant_wallets WHERE id = v_wallet_id;
      INSERT INTO public.wallet_transactions
        (wallet_id, member_id, type, amount, currency, balance_after, status, agent_quote_id, notes)
      VALUES
        (v_wallet_id, NEW.agent_member_id, 'adjustment', NEW.payout_amount, 'ZAR', v_new_balance, 'pending', NEW.id,
         'Deposit in ZAR for quote "' || left(NEW.title, 80) || '" waiting for an admin to add it to this '
           || v_wallet_currency || ' wallet');
    END IF;
  ELSIF NEW.status = 'refunded' AND OLD.status = 'deposit_paid' THEN
    -- The deposit went back to the traveller: take the agent's share back out
    -- of the wallet it was credited to.
    PERFORM public.notify_member(
      NEW.agent_member_id, NULL, 'quote_deposit', 'A deposit was refunded',
      NEW.title, '/dashboard?section=wallet');
    PERFORM public.notify_member(
      NEW.traveler_member_id, NULL, 'quote_deposit', 'Your deposit was refunded',
      NEW.title, '/dashboard?section=quotes');
    IF EXISTS (SELECT 1 FROM public.wallet_transactions
               WHERE agent_quote_id = NEW.id AND type = 'credit' AND currency = 'ZAR') THEN
      UPDATE public.consultant_wallets
        SET available_balance = available_balance - NEW.payout_amount,
            lifetime_earnings = lifetime_earnings - NEW.payout_amount,
            lifetime_fees = lifetime_fees - NEW.platform_fee,
            updated_at = now()
        WHERE member_id = NEW.agent_member_id AND currency = 'ZAR'
        RETURNING id, available_balance INTO v_wallet_id, v_new_balance;
      IF v_wallet_id IS NOT NULL THEN
        INSERT INTO public.wallet_transactions
          (wallet_id, member_id, type, amount, currency, balance_after, agent_quote_id, notes)
        VALUES
          (v_wallet_id, NEW.agent_member_id, 'adjustment', -NEW.payout_amount, 'ZAR', v_new_balance, NEW.id,
           'Deposit refunded to the traveller: ' || left(NEW.title, 100));
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS agent_quotes_after ON public.agent_quotes;
CREATE TRIGGER agent_quotes_after AFTER INSERT OR UPDATE ON public.agent_quotes
  FOR EACH ROW EXECUTE FUNCTION public.tg_agent_quotes_after();

-- ---------------------------------------------------------------- payment

-- Called by payfast-payment before sending the traveller to PayFast.
-- Returns the deposit to charge, or raises when the quote can't be paid.
CREATE OR REPLACE FUNCTION public.agent_quote_for_payment(_quote uuid, _user uuid)
RETURNS TABLE (deposit_amount numeric, title text, agent_member_id uuid, traveler_member_id uuid, agent_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.agent_quotes;
BEGIN
  SELECT * INTO q FROM public.agent_quotes WHERE id = _quote;
  IF q.id IS NULL THEN RAISE EXCEPTION 'Quote not found.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.members WHERE id = q.traveler_member_id AND user_id = _user) THEN
    RAISE EXCEPTION 'This quote was sent to someone else.';
  END IF;
  IF q.status <> 'sent' THEN RAISE EXCEPTION 'This quote is no longer open.'; END IF;
  IF q.valid_until < current_date THEN RAISE EXCEPTION 'This quote has expired. Ask the agent for a new one.'; END IF;
  RETURN QUERY SELECT q.deposit_amount, q.title, q.agent_member_id, q.traveler_member_id,
    public.member_display_name(q.agent_member_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.agent_quote_for_payment(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_quote_for_payment(uuid, uuid) TO service_role;

-- Called by payfast-itn when PayFast confirms a payment.
-- Returns 'paid', 'already_paid', 'not_found', 'not_open' or 'underpaid'.
-- A deposit that arrives after the quote expired is still accepted (the
-- traveller started paying while it was valid); one on a withdrawn or declined
-- quote is not, and is left for an admin to refund.
CREATE OR REPLACE FUNCTION public.mark_agent_quote_paid(_quote uuid, _payment_id text, _amount numeric)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.agent_quotes;
BEGIN
  SELECT * INTO q FROM public.agent_quotes WHERE id = _quote FOR UPDATE;
  IF q.id IS NULL THEN RETURN 'not_found'; END IF;
  IF q.status = 'deposit_paid' OR q.payment_id IS NOT NULL THEN RETURN 'already_paid'; END IF;
  IF q.status <> 'sent' THEN
    UPDATE public.agent_quotes
      SET admin_note = concat_ws(E'\n', admin_note,
        'PayFast payment ' || _payment_id || ' of R' || _amount::text || ' arrived after the quote was ' || q.status || '. Refund it.')
      WHERE id = _quote;
    RETURN 'not_open';
  END IF;
  IF _amount IS NULL OR _amount + 0.01 < q.deposit_amount THEN RETURN 'underpaid'; END IF;
  UPDATE public.agent_quotes
    SET status = 'deposit_paid', payment_id = _payment_id, amount_paid = _amount, paid_at = now()
    WHERE id = _quote;
  RETURN 'paid';
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_agent_quote_paid(uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_agent_quote_paid(uuid, text, numeric) TO service_role;

-- ---------------------------------------------------------------- access

ALTER TABLE public.agent_quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Parties and admins see quotes" ON public.agent_quotes;
CREATE POLICY "Parties and admins see quotes" ON public.agent_quotes
  FOR SELECT TO authenticated
  USING (
    agent_member_id = public.current_member_id()
    OR traveler_member_id = public.current_member_id()
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Agents send quotes" ON public.agent_quotes;
CREATE POLICY "Agents send quotes" ON public.agent_quotes
  FOR INSERT TO authenticated
  WITH CHECK (agent_member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Parties and admins update quotes" ON public.agent_quotes;
CREATE POLICY "Parties and admins update quotes" ON public.agent_quotes
  FOR UPDATE TO authenticated
  USING (
    agent_member_id = public.current_member_id()
    OR traveler_member_id = public.current_member_id()
    OR public.has_role(auth.uid(), 'admin')
  );

REVOKE ALL ON public.agent_quotes FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.agent_quotes TO authenticated;
GRANT ALL ON public.agent_quotes TO service_role;

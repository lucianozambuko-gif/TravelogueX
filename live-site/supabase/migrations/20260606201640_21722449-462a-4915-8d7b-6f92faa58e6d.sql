
-- ── Consultant wallets ────────────────────────────────────────────────
CREATE TABLE public.consultant_wallets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'EUR',
  available_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  pending_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  lifetime_earnings NUMERIC(12,2) NOT NULL DEFAULT 0,
  lifetime_fees NUMERIC(12,2) NOT NULL DEFAULT 0,
  lifetime_withdrawn NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.consultant_wallets TO authenticated;
GRANT ALL ON public.consultant_wallets TO service_role;

ALTER TABLE public.consultant_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Consultants view own wallet"
  ON public.consultant_wallets FOR SELECT TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Admins view all wallets"
  ON public.consultant_wallets FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage wallets"
  ON public.consultant_wallets FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_consultant_wallets_updated_at
  BEFORE UPDATE ON public.consultant_wallets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── Wallet ledger ─────────────────────────────────────────────────────
CREATE TABLE public.wallet_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_id UUID NOT NULL REFERENCES public.consultant_wallets(id) ON DELETE CASCADE,
  member_id UUID NOT NULL,
  -- credit | fee | withdrawal_request | withdrawal_approved | withdrawal_rejected | adjustment
  type TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL,
  balance_after NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  consultancy_session_id UUID,
  withdrawal_id UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_wallet_tx_wallet ON public.wallet_transactions(wallet_id, created_at DESC);
CREATE INDEX idx_wallet_tx_session ON public.wallet_transactions(consultancy_session_id);

GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Consultants view own ledger"
  ON public.wallet_transactions FOR SELECT TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Admins view all ledger"
  ON public.wallet_transactions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage ledger"
  ON public.wallet_transactions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- ── Auto-credit wallet when a consultancy session is paid ─────────────
CREATE OR REPLACE FUNCTION public.credit_wallet_on_session_paid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet_id UUID;
  v_currency TEXT;
  v_fee NUMERIC(12,2);
  v_net NUMERIC(12,2);
  v_new_balance NUMERIC(12,2);
BEGIN
  IF (NEW.status = 'paid' AND (OLD.status IS DISTINCT FROM 'paid')) THEN
    v_currency := COALESCE(NEW.currency, 'EUR');
    v_fee := COALESCE(NEW.platform_fee, 0);
    v_net := COALESCE(NEW.payout_amount, NEW.rate - v_fee);

    -- Upsert wallet
    SELECT id INTO v_wallet_id FROM public.consultant_wallets WHERE member_id = NEW.member_id;
    IF v_wallet_id IS NULL THEN
      INSERT INTO public.consultant_wallets (member_id, currency, available_balance, lifetime_earnings, lifetime_fees)
      VALUES (NEW.member_id, v_currency, v_net, v_net, v_fee)
      RETURNING id, available_balance INTO v_wallet_id, v_new_balance;
    ELSE
      UPDATE public.consultant_wallets
        SET available_balance = available_balance + v_net,
            lifetime_earnings = lifetime_earnings + v_net,
            lifetime_fees     = lifetime_fees + v_fee,
            updated_at = now()
        WHERE id = v_wallet_id
        RETURNING available_balance INTO v_new_balance;
    END IF;

    -- Credit row
    INSERT INTO public.wallet_transactions
      (wallet_id, member_id, type, amount, currency, balance_after, consultancy_session_id, notes)
    VALUES
      (v_wallet_id, NEW.member_id, 'credit', v_net, v_currency, v_new_balance, NEW.id,
       'Commission from consultancy session');

    -- Fee row (informational; balance unchanged by the fee row itself)
    IF v_fee > 0 THEN
      INSERT INTO public.wallet_transactions
        (wallet_id, member_id, type, amount, currency, balance_after, consultancy_session_id, notes)
      VALUES
        (v_wallet_id, NEW.member_id, 'fee', v_fee, v_currency, v_new_balance, NEW.id,
         '2.5% transaction fee withheld by TravelogueX');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_credit_wallet_on_session_paid
  AFTER UPDATE ON public.consultancy_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.credit_wallet_on_session_paid();

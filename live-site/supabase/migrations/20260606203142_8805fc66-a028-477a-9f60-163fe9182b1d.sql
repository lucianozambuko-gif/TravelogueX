
-- Withdrawal requests table
CREATE TABLE public.withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL,
  wallet_id UUID NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  method TEXT NOT NULL DEFAULT 'eft' CHECK (method IN ('eft','paypal','payfast')),
  payout_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid','cancelled')),
  admin_notes TEXT,
  rejection_reason TEXT,
  processed_by UUID,
  processed_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  payment_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.withdrawal_requests TO authenticated;
GRANT ALL ON public.withdrawal_requests TO service_role;

ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Consultants view own withdrawals"
  ON public.withdrawal_requests FOR SELECT TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Consultants create own withdrawals"
  ON public.withdrawal_requests FOR INSERT TO authenticated
  WITH CHECK (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Consultants cancel own pending withdrawals"
  ON public.withdrawal_requests FOR UPDATE TO authenticated
  USING (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
    AND status = 'pending'
  )
  WITH CHECK (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
    AND status IN ('pending','cancelled')
  );

CREATE POLICY "Admins manage withdrawals"
  ON public.withdrawal_requests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_withdrawal_requests_updated_at
  BEFORE UPDATE ON public.withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_withdrawal_requests_member ON public.withdrawal_requests(member_id, created_at DESC);
CREATE INDEX idx_withdrawal_requests_status ON public.withdrawal_requests(status, created_at DESC);

-- Withdrawal settings table
CREATE TABLE public.withdrawal_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT UNIQUE NOT NULL,
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.withdrawal_settings TO authenticated;
GRANT ALL ON public.withdrawal_settings TO service_role;

ALTER TABLE public.withdrawal_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view withdrawal settings"
  ON public.withdrawal_settings FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins manage withdrawal settings"
  ON public.withdrawal_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_withdrawal_settings_updated_at
  BEFORE UPDATE ON public.withdrawal_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default settings
INSERT INTO public.withdrawal_settings (setting_key, setting_value) VALUES
  ('min_withdrawal_eur', '50'::jsonb),
  ('processing_days', '5'::jsonb),
  ('enabled_methods', '["eft","paypal","payfast"]'::jsonb),
  ('default_method', '"eft"'::jsonb);

-- Trigger to manage wallet balances on withdrawal state transitions
CREATE OR REPLACE FUNCTION public.handle_withdrawal_state_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance NUMERIC(12,2);
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Lock available balance into pending
    UPDATE public.consultant_wallets
      SET available_balance = available_balance - NEW.amount,
          pending_balance = pending_balance + NEW.amount,
          updated_at = now()
      WHERE id = NEW.wallet_id
        AND available_balance >= NEW.amount
      RETURNING available_balance INTO v_balance;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient available balance for withdrawal';
    END IF;

    INSERT INTO public.wallet_transactions
      (wallet_id, member_id, type, amount, currency, balance_after, withdrawal_id, status, notes)
    VALUES
      (NEW.wallet_id, NEW.member_id, 'withdrawal_hold', NEW.amount, NEW.currency, v_balance,
       NEW.id, 'pending', 'Withdrawal request submitted');
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    -- Rejection or cancellation: refund pending back to available
    IF NEW.status IN ('rejected','cancelled') AND OLD.status = 'pending' THEN
      UPDATE public.consultant_wallets
        SET pending_balance = pending_balance - OLD.amount,
            available_balance = available_balance + OLD.amount,
            updated_at = now()
        WHERE id = NEW.wallet_id
        RETURNING available_balance INTO v_balance;

      INSERT INTO public.wallet_transactions
        (wallet_id, member_id, type, amount, currency, balance_after, withdrawal_id, status, notes)
      VALUES
        (NEW.wallet_id, NEW.member_id, 'withdrawal_refund', OLD.amount, OLD.currency, v_balance,
         NEW.id, 'completed', COALESCE(NEW.rejection_reason, 'Withdrawal ' || NEW.status));
    END IF;

    -- Marked paid: clear pending, record debit, bump lifetime_withdrawn
    IF NEW.status = 'paid' AND OLD.status IN ('pending','approved') THEN
      UPDATE public.consultant_wallets
        SET pending_balance = pending_balance - OLD.amount,
            lifetime_withdrawn = lifetime_withdrawn + OLD.amount,
            updated_at = now()
        WHERE id = NEW.wallet_id
        RETURNING available_balance INTO v_balance;

      INSERT INTO public.wallet_transactions
        (wallet_id, member_id, type, amount, currency, balance_after, withdrawal_id, status, notes)
      VALUES
        (NEW.wallet_id, NEW.member_id, 'debit', OLD.amount, OLD.currency, v_balance,
         NEW.id, 'completed', 'Withdrawal paid via ' || OLD.method ||
         COALESCE(' (ref: ' || NEW.payment_reference || ')', ''));

      IF NEW.paid_at IS NULL THEN
        NEW.paid_at := now();
      END IF;
    END IF;

    -- Approved (intermediate) - just record event, balance stays pending
    IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
      NEW.processed_at := COALESCE(NEW.processed_at, now());
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_withdrawal_state_change
  BEFORE INSERT OR UPDATE ON public.withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_withdrawal_state_change();

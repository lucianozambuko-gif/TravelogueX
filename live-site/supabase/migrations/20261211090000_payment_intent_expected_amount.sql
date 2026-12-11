-- Server-side price check for membership payments (2026-12-11).
-- payfast-payment now prices plans and priority slots itself and saves the
-- expected ZAR amount here; payfast-itn refuses to activate a payment that
-- PayFast settled for less. Run this BEFORE deploying the two functions.
ALTER TABLE public.payment_intents
  ADD COLUMN IF NOT EXISTS expected_amount numeric(12, 2);
COMMENT ON COLUMN public.payment_intents.expected_amount IS
  'ZAR amount payfast-payment charged for this membership payment; payfast-itn checks amount_gross against it.';

-- 29 Dec 2026: closes gaps found in the audit, and makes EFT payments work.
--
--  1. Members can no longer change their own sign-up date (which decides the free
--     week), status or trip count.
--  2. Withdrawals only work on the member's own wallet; a pending one can only be cancelled.
--  3. The receiver of a message can mark it read, not rewrite it.
--  4. A connection always starts as a request the other person has to accept.
--  5. A trip can only carry its owner's own member profile.
--  6. Photos can only go into the member's own folder, with size and type limits.
--  7. EFT: members can read the bank details, and an admin approves or rejects a
--     payment in one step that either fully works or changes nothing.
--
-- Admins, database functions and the payment functions keep working as before.
-- Run this before the matching site version goes live. Safe to run more than once.

BEGIN;

-- 1. Members ------------------------------------------------------------------
-- Not SECURITY DEFINER on purpose: current_user is then the caller, so changes made
-- by our own database functions (trip counts, housekeeping) pass untouched.
CREATE OR REPLACE FUNCTION public.tg_members_protect_columns()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
    NEW.status := 'active';
    NEW.trip_count := 0;
  ELSE
    NEW.id := OLD.id;
    NEW.user_id := OLD.user_id;
    NEW.created_at := OLD.created_at;
    NEW.status := OLD.status;
    NEW.trip_count := OLD.trip_count;
  END IF;
  RETURN NEW;
END $$;

-- The name starts with "a_" so it runs before members_plan_guard, which reads the sign-up date.
DROP TRIGGER IF EXISTS a_members_protect ON public.members;
CREATE TRIGGER a_members_protect BEFORE INSERT OR UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.tg_members_protect_columns();

-- 2. Withdrawals --------------------------------------------------------------
-- The name starts with "a_" so it runs before trg_withdrawal_state_change, which moves the money.
CREATE OR REPLACE FUNCTION public.tg_withdrawals_protect()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
DECLARE v_status text;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT w.currency INTO NEW.currency FROM public.consultant_wallets w
      WHERE w.id = NEW.wallet_id AND w.member_id = NEW.member_id AND w.member_id = public.current_member_id();
    IF NOT FOUND THEN RAISE EXCEPTION 'You can only withdraw from your own wallet.'; END IF;
    NEW.status := 'pending';
    NEW.admin_notes := NULL;
    NEW.rejection_reason := NULL;
    NEW.payment_reference := NULL;
    NEW.processed_by := NULL;
    NEW.processed_at := NULL;
    NEW.paid_at := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;
  -- A member's only change is cancelling: keep every other column as it was.
  v_status := NEW.status;
  IF v_status <> 'cancelled' OR OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'A pending withdrawal can only be cancelled.';
  END IF;
  NEW := OLD;
  NEW.status := v_status;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS a_withdrawals_protect ON public.withdrawal_requests;
CREATE TRIGGER a_withdrawals_protect BEFORE INSERT OR UPDATE ON public.withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.tg_withdrawals_protect();

-- 3. Messages -----------------------------------------------------------------
REVOKE INSERT, UPDATE ON public.private_messages FROM anon, authenticated;
GRANT INSERT (sender_id, receiver_id, content, trip_id) ON public.private_messages TO authenticated;
GRANT UPDATE (read) ON public.private_messages TO authenticated;

-- 4. Connections --------------------------------------------------------------
REVOKE INSERT, UPDATE ON public.connections FROM anon, authenticated;
GRANT INSERT (requester_id, receiver_id) ON public.connections TO authenticated;
GRANT UPDATE (status) ON public.connections TO authenticated;

-- 5. Trips --------------------------------------------------------------------
ALTER POLICY "Users can insert own trips" ON public.trips
  WITH CHECK (auth.uid() = user_id AND (member_id IS NULL OR member_id = public.current_member_id()));
ALTER POLICY "Users can update own trips" ON public.trips
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (member_id IS NULL OR member_id = public.current_member_id()));

-- 6. Uploads ------------------------------------------------------------------
-- "Allow authenticated uploads to trip-gallery" stays: it checks the folder.
DROP POLICY IF EXISTS "Authenticated users can upload gallery photos" ON storage.objects;

UPDATE storage.buckets SET file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif']
  WHERE id = 'avatars';
UPDATE storage.buckets SET file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif']
  WHERE id = 'trip-gallery';
UPDATE storage.buckets SET file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif']
  WHERE id = 'eft-proofs';

-- 7. EFT ----------------------------------------------------------------------
ALTER POLICY "Users can create own EFT payments" ON public.eft_payments
  WITH CHECK (
    auth.uid() = user_id
    AND member_id = public.current_member_id()
    AND status = 'pending'
    AND admin_notes IS NULL
    AND (consultancy_session_id IS NULL OR EXISTS (
      SELECT 1 FROM public.consultancy_sessions s
      WHERE s.id = consultancy_session_id AND s.client_user_id = auth.uid()))
  );

-- payment_settings also holds the PayFast keys, so members never read the table itself.
CREATE OR REPLACE FUNCTION public.get_eft_details()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.payment_settings WHERE setting_key = 'eft_enabled' AND setting_value = 'true')
    THEN (
      SELECT jsonb_object_agg(setting_key, setting_value) FROM public.payment_settings
      WHERE setting_key IN (
        'eft_enabled', 'eft_bank_name', 'eft_account_number', 'eft_branch_code', 'eft_swift_code', 'eft_iban',
        'eft_account_holder', 'eft_account_type', 'eft_reference_instructions', 'eft_payment_instructions')
    )
    ELSE '{}'::jsonb
  END
$$;
REVOKE ALL ON FUNCTION public.get_eft_details() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_eft_details() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_eft_payment(_payment uuid, _approve boolean, _notes text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  p public.eft_payments%ROWTYPE;
  v_ref text;
  v_slots jsonb;
  v_slot jsonb;
  v_ends timestamptz;
  v_days int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO p FROM public.eft_payments WHERE id = _payment FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF p.status <> 'pending' THEN RAISE EXCEPTION 'This payment was already %.', p.status; END IF;

  IF NOT _approve THEN
    UPDATE public.eft_payments SET status = 'rejected', admin_notes = NULLIF(btrim(_notes), '') WHERE id = p.id;
    IF p.consultancy_session_id IS NOT NULL THEN
      UPDATE public.consultancy_sessions SET status = 'cancelled'
        WHERE id = p.consultancy_session_id AND status = 'pending';
    END IF;
    RETURN 'rejected';
  END IF;

  v_ref := 'eft_' || p.id;
  IF p.package_type NOT IN ('premium', 'bundle', 'business', 'agent', 'priority', 'consultancy_session') THEN
    RAISE EXCEPTION 'Unknown payment type: %', p.package_type;
  END IF;

  IF p.package_type IN ('premium', 'bundle', 'business', 'agent') THEN
    -- The plan-period trigger sets the start and end from the package's length.
    INSERT INTO public.member_subscriptions (user_id, member_id, plan, status, amount_paid, currency, payment_id)
    VALUES (p.user_id, p.member_id, p.package_type, 'active', p.amount, p.currency, v_ref)
    RETURNING expires_at INTO v_ends;
  END IF;

  IF p.package_type IN ('priority', 'bundle', 'business') AND p.slots IS NOT NULL AND jsonb_typeof(p.slots) <> 'null' THEN
    v_slots := CASE WHEN jsonb_typeof(p.slots) = 'array' THEN p.slots ELSE jsonb_build_array(p.slots) END;
    -- Slots bought with a plan end with it; slots on their own last as long as the slot package.
    IF p.package_type = 'priority' THEN
      SELECT duration_days INTO v_days FROM public.subscription_packages
        WHERE package_type = 'priority' ORDER BY is_active DESC LIMIT 1;
      v_ends := now() + make_interval(days => COALESCE(NULLIF(v_days, 0), 30));
    END IF;
    FOR v_slot IN SELECT * FROM jsonb_array_elements(v_slots) LOOP
      INSERT INTO public.priority_subscriptions
        (member_id, countries, classifications, amount_paid, currency, expires_at, payment_id, payment_status)
      VALUES (
        p.member_id,
        ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_slot->'countries', '[]'::jsonb))),
        ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_slot->'classifications', '[]'::jsonb))),
        p.amount / jsonb_array_length(v_slots), p.currency, v_ends, v_ref, 'completed');
    END LOOP;
  ELSIF p.package_type = 'priority' THEN
    RAISE EXCEPTION 'This payment has no priority slots saved with it.';
  END IF;

  IF p.package_type = 'consultancy_session' THEN
    UPDATE public.consultancy_sessions SET status = 'paid', payment_id = v_ref, paid_at = now()
      WHERE id = p.consultancy_session_id AND status = 'pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'The session for this payment is no longer waiting for payment.'; END IF;
  END IF;

  UPDATE public.eft_payments SET status = 'approved', admin_notes = COALESCE(NULLIF(btrim(_notes), ''), admin_notes)
    WHERE id = p.id;
  RETURN 'approved';
END $$;
REVOKE ALL ON FUNCTION public.admin_review_eft_payment(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_eft_payment(uuid, boolean, text) TO authenticated;

COMMIT;

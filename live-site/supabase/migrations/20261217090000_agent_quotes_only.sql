-- Travel agents: quotes only, a monthly plan, and their own booking links (17 Dec 2026).
--
-- 1. Quotes only. TravelogueX displays trips and connects members; bookings and
--    payments are arranged between the agent and the client (Terms of Use, and
--    the site-wide disclaimer). So a quote is now a written offer the traveller
--    accepts or declines. Nothing is paid on TravelogueX: no deposit, no fee.
--    Quotes paid before today keep their history (status 'deposit_paid'), and
--    admins can still cancel or mark those refunded.
-- 2. The Travel Agent plan is monthly (package_type 'agent'). It unlocks the
--    same agent features as before (plan rank 2). Each payment covers one
--    period (duration_days, 30 by default), added after any period already
--    paid. Like every plan, it doesn't renew by itself; the member is reminded
--    3 days before it ends. Price R199 a month, chosen by the owner on 17 Dec 2026.
--    Travel Agents without a paid plan (after the free week) keep a free
--    Starter tier: their profile, enquiries, 3 quotes a calendar month and 3
--    booking links (no click counts, organised trips or Creator Studio).
-- 3. Agents keep their own affiliate booking links (agent_links), shown on
--    their public profile and attachable to quotes. Visitors reach them through
--    /out/<id>, so the site's own Travelpayouts script can't rewrite them.

-- ================================================================ 1. quotes only

ALTER TABLE public.agent_quotes DROP CONSTRAINT IF EXISTS agent_quotes_check;
ALTER TABLE public.agent_quotes ADD CONSTRAINT agent_quotes_check
  CHECK (deposit_amount >= 0 AND deposit_amount <= total_price);
ALTER TABLE public.agent_quotes ALTER COLUMN deposit_amount SET DEFAULT 0;

ALTER TABLE public.agent_quotes DROP CONSTRAINT IF EXISTS agent_quotes_status_check;
ALTER TABLE public.agent_quotes ADD CONSTRAINT agent_quotes_status_check CHECK (status IN (
  'sent', 'accepted', 'declined', 'withdrawn',
  -- kept for quotes paid before 17 Dec 2026
  'deposit_paid', 'cancelled', 'refunded'
));

-- Booking links the agent attached to the quote (their own, see section 3).
ALTER TABLE public.agent_quotes ADD COLUMN IF NOT EXISTS link_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE public.agent_quotes DROP CONSTRAINT IF EXISTS agent_quotes_link_ids_chk;
ALTER TABLE public.agent_quotes ADD CONSTRAINT agent_quotes_link_ids_chk CHECK (cardinality(link_ids) <= 10);

-- Open quotes sent with a deposit become plain quotes.
UPDATE public.agent_quotes
  SET deposit_amount = 0, platform_fee = 0, payout_amount = 0, fee_pct = 0
  WHERE status = 'sent';

-- ================================================================ 2a. Starter tier helpers

-- 'paid'    : Travel Agent plan (or another rank-2+ plan, or the free week), or an admin
-- 'starter' : a Travel Agent account without one (free Starter tier)
-- 'none'    : any other member
CREATE OR REPLACE FUNCTION public.agent_tier(_member uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN public.member_can_send_quotes(_member) THEN 'paid'
    WHEN EXISTS (SELECT 1 FROM public.members m WHERE m.id = _member AND m.profile_category = 'travel_agent') THEN 'starter'
    ELSE 'none'
  END
$$;
REVOKE EXECUTE ON FUNCTION public.agent_tier(uuid) FROM PUBLIC, anon, authenticated;

-- Limits of the free Starter tier.
CREATE OR REPLACE FUNCTION public.agent_starter_quote_limit() RETURNS int LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;
CREATE OR REPLACE FUNCTION public.agent_starter_link_limit() RETURNS int LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;

-- Quotes an agent has sent this calendar month (South African time), whatever happened to them since.
CREATE OR REPLACE FUNCTION public.agent_quotes_this_month(_member uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.agent_quotes
  WHERE agent_member_id = _member
    AND created_at >= (date_trunc('month', now() AT TIME ZONE 'Africa/Johannesburg') AT TIME ZONE 'Africa/Johannesburg')
$$;
REVOKE EXECUTE ON FUNCTION public.agent_quotes_this_month(uuid) FROM PUBLIC, anon, authenticated;

-- What the signed-in member's agent tools allow: tier, quotes used and allowed
-- this month (null = no limit), and how many booking links they can keep.
CREATE OR REPLACE FUNCTION public.my_agent_tier()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'tier', t.tier,
    'quotes_used', public.agent_quotes_this_month(t.me),
    'quote_limit', CASE t.tier WHEN 'starter' THEN public.agent_starter_quote_limit() WHEN 'paid' THEN NULL ELSE 0 END,
    'link_limit', CASE t.tier WHEN 'starter' THEN public.agent_starter_link_limit() WHEN 'paid' THEN 20 ELSE 0 END
  )
  FROM (SELECT public.current_member_id() AS me, public.agent_tier(public.current_member_id()) AS tier) t
$$;
GRANT EXECUTE ON FUNCTION public.my_agent_tier() TO authenticated;

-- Travel Agents can quote on the Starter tier too (within its monthly limit).
CREATE OR REPLACE FUNCTION public.can_send_agent_quotes()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.agent_tier(public.current_member_id()) IN ('paid', 'starter')
$$;
GRANT EXECUTE ON FUNCTION public.can_send_agent_quotes() TO authenticated;

-- ================================================================ 3. agent links (table first: the quote guard checks it)

CREATE TABLE IF NOT EXISTS public.agent_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 60),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 140),
  url text NOT NULL CHECK (
    char_length(url) <= 500
    AND url ~ '^https://[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:[0-9]{2,5})?([/?#][^[:space:]]*)?$'
  ),
  sort_order int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_links_member_idx ON public.agent_links (member_id, sort_order, created_at);

DROP TRIGGER IF EXISTS set_agent_links_updated_at ON public.agent_links;
CREATE TRIGGER set_agent_links_updated_at
  BEFORE UPDATE ON public.agent_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.tg_agent_links_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin boolean := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin');
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;  -- service role
  -- open_agent_link() counting a visit: only clicks change.
  IF TG_OP = 'UPDATE' AND current_setting('app.agent_link_click', true) = 'on' THEN
    NEW := OLD;
    NEW.clicks := OLD.clicks + 1;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.member_id <> OLD.member_id THEN
    RAISE EXCEPTION 'A link stays with the member who added it.';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.clicks <> OLD.clicks AND NOT v_admin THEN
    NEW.clicks := OLD.clicks;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.clicks := 0;
    IF NOT v_admin AND NEW.member_id IS DISTINCT FROM public.current_member_id() THEN
      RAISE EXCEPTION 'You can only add links to your own profile.';
    END IF;
    IF (SELECT count(*) FROM public.agent_links WHERE member_id = NEW.member_id) >= 20 THEN
      RAISE EXCEPTION 'You can keep up to 20 booking links.';
    END IF;
    IF NOT v_admin AND public.agent_tier(NEW.member_id) = 'starter'
       AND (SELECT count(*) FROM public.agent_links WHERE member_id = NEW.member_id) >= public.agent_starter_link_limit() THEN
      RAISE EXCEPTION 'The free Starter plan keeps up to 3 booking links. The Travel Agent plan keeps 20.';
    END IF;
  END IF;
  IF NOT v_admin AND public.agent_tier(NEW.member_id) = 'none' THEN
    RAISE EXCEPTION 'Booking links are for Travel Agent accounts.';
  END IF;
  NEW.label := btrim(NEW.label);
  NEW.description := btrim(NEW.description);
  NEW.url := btrim(NEW.url);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS agent_links_guard ON public.agent_links;
CREATE TRIGGER agent_links_guard BEFORE INSERT OR UPDATE ON public.agent_links
  FOR EACH ROW EXECUTE FUNCTION public.tg_agent_links_guard();

ALTER TABLE public.agent_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners and admins see their links" ON public.agent_links;
CREATE POLICY "Owners and admins see their links" ON public.agent_links
  FOR SELECT TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Owners add links" ON public.agent_links;
CREATE POLICY "Owners add links" ON public.agent_links
  FOR INSERT TO authenticated
  WITH CHECK (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Owners change links" ON public.agent_links;
CREATE POLICY "Owners change links" ON public.agent_links
  FOR UPDATE TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Owners remove links" ON public.agent_links;
CREATE POLICY "Owners remove links" ON public.agent_links
  FOR DELETE TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.agent_links FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_links TO authenticated;
GRANT ALL ON public.agent_links TO service_role;

-- Strip "https://" and the path: what visitors see before they go.
CREATE OR REPLACE FUNCTION public.link_host(_url text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(regexp_replace(substring(_url FROM '^https://([^/?#:]+)'), '^www\.', ''))
$$;

-- Links visitors can open: all of a paid agent's, the first 3 on the Starter
-- tier, none for anyone else.
CREATE OR REPLACE FUNCTION public.agent_visible_links(_member uuid)
RETURNS SETOF public.agent_links
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.member_id, l.label, l.description, l.url, l.sort_order, l.clicks, l.created_at, l.updated_at FROM (
    SELECT al.*, row_number() OVER (ORDER BY al.sort_order, al.created_at, al.id) AS n
    FROM public.agent_links al WHERE al.member_id = _member
  ) l
  WHERE CASE public.agent_tier(_member)
    WHEN 'paid' THEN true
    WHEN 'starter' THEN l.n <= public.agent_starter_link_limit()
    ELSE false END
  ORDER BY l.n
$$;
REVOKE EXECUTE ON FUNCTION public.agent_visible_links(uuid) FROM PUBLIC, anon, authenticated;

-- An agent's links on their public profile.
CREATE OR REPLACE FUNCTION public.agent_public_links(_member uuid)
RETURNS TABLE (id uuid, label text, description text, host text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.label, l.description, public.link_host(l.url)
  FROM public.agent_visible_links(_member) l
$$;
GRANT EXECUTE ON FUNCTION public.agent_public_links(uuid) TO anon, authenticated;

-- The links attached to a quote, for the agent and the traveller on it.
CREATE OR REPLACE FUNCTION public.agent_quote_links(_quote uuid)
RETURNS TABLE (id uuid, label text, description text, host text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.label, l.description, public.link_host(l.url)
  FROM public.agent_quotes q
  JOIN LATERAL public.agent_visible_links(q.agent_member_id) l ON l.id = ANY (q.link_ids)
  WHERE q.id = _quote
    AND (q.agent_member_id = public.current_member_id()
         OR q.traveler_member_id = public.current_member_id()
         OR public.has_role(auth.uid(), 'admin'))
  ORDER BY array_position(q.link_ids, l.id)
$$;
GRANT EXECUTE ON FUNCTION public.agent_quote_links(uuid) TO authenticated;

-- Where /out/<id> sends the visitor, and a click counted. Nothing when the
-- link is gone or the agent's tier no longer shows it.
CREATE OR REPLACE FUNCTION public.open_agent_link(_link uuid)
RETURNS TABLE (url text, label text, host text, agent_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l public.agent_links;
BEGIN
  SELECT * INTO l FROM public.agent_links WHERE agent_links.id = _link;
  IF l.id IS NULL OR NOT EXISTS (SELECT 1 FROM public.agent_visible_links(l.member_id) v WHERE v.id = l.id) THEN
    RETURN;
  END IF;
  PERFORM set_config('app.agent_link_click', 'on', true);
  UPDATE public.agent_links SET clicks = clicks + 1 WHERE agent_links.id = l.id;
  PERFORM set_config('app.agent_link_click', 'off', true);
  RETURN QUERY SELECT l.url, l.label, public.link_host(l.url), public.member_display_name(l.member_id);
END $$;
GRANT EXECUTE ON FUNCTION public.open_agent_link(uuid) TO anon, authenticated;

-- ================================================================ 1b. quote rules

CREATE OR REPLACE FUNCTION public.tg_agent_quotes_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_admin boolean := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin');
  v_service boolean := auth.uid() IS NULL;  -- service role (admin tools, migrations)
  v_open int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT v_service AND NOT v_admin AND NEW.agent_member_id IS DISTINCT FROM v_me THEN
      RAISE EXCEPTION 'You can only send quotes as yourself.';
    END IF;
    IF public.agent_tier(NEW.agent_member_id) = 'none' THEN
      RAISE EXCEPTION 'Quotes are for Travel Agent accounts.';
    END IF;
    IF NOT v_admin AND public.agent_tier(NEW.agent_member_id) = 'starter'
       AND public.agent_quotes_this_month(NEW.agent_member_id) >= public.agent_starter_quote_limit() THEN
      RAISE EXCEPTION 'The free Starter plan includes 3 quotes a month. The Travel Agent plan has no limit.';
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

    NEW.link_ids := COALESCE(NEW.link_ids, '{}');
    IF EXISTS (
      SELECT 1 FROM unnest(NEW.link_ids) AS x(id)
      WHERE NOT EXISTS (SELECT 1 FROM public.agent_links l WHERE l.id = x.id AND l.member_id = NEW.agent_member_id)
    ) THEN
      RAISE EXCEPTION 'A quote can only include your own booking links.';
    END IF;

    NEW.status := 'sent';
    NEW.currency := 'ZAR';
    NEW.deposit_amount := 0;
    NEW.fee_pct := 0;
    NEW.platform_fee := 0;
    NEW.payout_amount := 0;
    NEW.payment_id := NULL;
    NEW.amount_paid := NULL;
    NEW.paid_at := NULL;
    NEW.responded_at := NULL;
    NEW.traveler_note := NULL;
    NEW.admin_note := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  -- UPDATE
  IF NEW.id <> OLD.id OR NEW.agent_member_id <> OLD.agent_member_id
     OR NEW.traveler_member_id <> OLD.traveler_member_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'The parties to a quote cannot change.';
  END IF;

  IF v_service THEN
    RETURN NEW;
  END IF;

  IF NEW.payment_id IS DISTINCT FROM OLD.payment_id OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
     OR NEW.amount_paid IS DISTINCT FROM OLD.amount_paid
     OR NEW.deposit_amount IS DISTINCT FROM OLD.deposit_amount
     OR NEW.fee_pct IS DISTINCT FROM OLD.fee_pct OR NEW.platform_fee IS DISTINCT FROM OLD.platform_fee
     OR NEW.payout_amount IS DISTINCT FROM OLD.payout_amount
     OR NEW.currency IS DISTINCT FROM OLD.currency THEN
    RAISE EXCEPTION 'That part of a quote cannot be changed.';
  END IF;

  IF v_admin AND v_me IS DISTINCT FROM OLD.agent_member_id AND v_me IS DISTINCT FROM OLD.traveler_member_id THEN
    -- Admins can cancel a quote, and mark an old paid deposit refunded.
    IF NEW.status = OLD.status THEN RETURN NEW; END IF;
    IF NEW.status = 'cancelled' AND OLD.status IN ('sent', 'accepted', 'deposit_paid') THEN RETURN NEW; END IF;
    IF NEW.status = 'refunded' AND OLD.status IN ('deposit_paid', 'cancelled') AND OLD.payment_id IS NOT NULL THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Admins can cancel a quote, or mark an old paid deposit refunded.';
  END IF;

  -- From here on, only the agent or the traveller.
  IF NEW.admin_note IS DISTINCT FROM OLD.admin_note THEN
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
      NEW.link_ids := COALESCE(NEW.link_ids, '{}');
      IF EXISTS (
        SELECT 1 FROM unnest(NEW.link_ids) AS x(id)
        WHERE NOT EXISTS (SELECT 1 FROM public.agent_links l WHERE l.id = x.id AND l.member_id = OLD.agent_member_id)
      ) THEN
        RAISE EXCEPTION 'A quote can only include your own booking links.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF v_me = OLD.traveler_member_id THEN
    IF NEW.status NOT IN ('accepted', 'declined') THEN
      RAISE EXCEPTION 'You can accept or decline this quote.';
    END IF;
    IF NEW.status = 'accepted' AND OLD.valid_until < current_date THEN
      RAISE EXCEPTION 'This quote has expired. Ask the agent for a new one.';
    END IF;
    IF NEW.title <> OLD.title OR NEW.details <> OLD.details
       OR NEW.total_price <> OLD.total_price
       OR NEW.valid_until <> OLD.valid_until OR NEW.trip_id IS DISTINCT FROM OLD.trip_id
       OR NEW.travel_start IS DISTINCT FROM OLD.travel_start OR NEW.travel_end IS DISTINCT FROM OLD.travel_end
       OR NEW.travellers IS DISTINCT FROM OLD.travellers
       OR NEW.link_ids IS DISTINCT FROM OLD.link_ids THEN
      RAISE EXCEPTION 'Only the agent can change the quote itself.';
    END IF;
    NEW.responded_at := now();
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'This quote is not yours.';
END $$;

-- Notifications. The wallet steps for old paid deposits (refunds) stay.
CREATE OR REPLACE FUNCTION public.tg_agent_quotes_after()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_wallet_id uuid;
  v_new_balance numeric(12,2);
  v_total text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_total := 'R' || to_char(NEW.total_price, 'FM999G999G990D00');
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' sent you a quote',
      NEW.title || ' · ' || v_total,
      '/dashboard?section=quotes');
    RETURN NEW;
  END IF;

  IF NEW.status = OLD.status THEN
    -- The agent changed an open quote: tell the traveller once per edit.
    IF NEW.status = 'sent' AND (NEW.title <> OLD.title OR NEW.details <> OLD.details
       OR NEW.total_price <> OLD.total_price OR NEW.valid_until <> OLD.valid_until
       OR NEW.travel_start IS DISTINCT FROM OLD.travel_start OR NEW.travel_end IS DISTINCT FROM OLD.travel_end
       OR NEW.travellers IS DISTINCT FROM OLD.travellers OR NEW.link_ids IS DISTINCT FROM OLD.link_ids) THEN
      v_total := 'R' || to_char(NEW.total_price, 'FM999G999G990D00');
      PERFORM public.notify_member(
        NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
        public.member_display_name(NEW.agent_member_id) || ' updated a quote',
        NEW.title || ' · ' || v_total,
        '/dashboard?section=quotes');
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status = 'accepted' THEN
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'agent_quote',
      public.member_display_name(NEW.traveler_member_id) || ' accepted your quote',
      NEW.title || '. Message them to arrange the booking and payment.',
      '/dashboard?section=quotes');
  ELSIF NEW.status = 'declined' THEN
    PERFORM public.notify_member(
      NEW.agent_member_id, NEW.traveler_member_id, 'agent_quote',
      public.member_display_name(NEW.traveler_member_id) || ' declined your quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'withdrawn' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NEW.agent_member_id, 'agent_quote',
      public.member_display_name(NEW.agent_member_id) || ' withdrew a quote',
      NEW.title, '/dashboard?section=quotes');
  ELSIF NEW.status = 'refunded' AND OLD.status IN ('deposit_paid', 'cancelled') THEN
    -- An old deposit went back to the traveller: take the agent's share back
    -- out of the wallet it was credited to (once).
    PERFORM public.notify_member(
      NEW.agent_member_id, NULL, 'quote_deposit', 'A deposit was refunded',
      NEW.title, '/dashboard?section=wallet');
    PERFORM public.notify_member(
      NEW.traveler_member_id, NULL, 'quote_deposit', 'Your deposit was refunded',
      NEW.title, '/dashboard?section=quotes');
    IF EXISTS (SELECT 1 FROM public.wallet_transactions
               WHERE agent_quote_id = NEW.id AND type = 'credit' AND currency = 'ZAR')
       AND NOT EXISTS (SELECT 1 FROM public.wallet_transactions
               WHERE agent_quote_id = NEW.id AND type = 'adjustment' AND amount < 0) THEN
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
  ELSIF NEW.status = 'cancelled' THEN
    PERFORM public.notify_member(
      NEW.traveler_member_id, NULL, 'agent_quote', 'A quote was cancelled',
      NEW.title, '/dashboard?section=quotes');
    PERFORM public.notify_member(
      NEW.agent_member_id, NULL, 'agent_quote', 'A quote was cancelled',
      NEW.title, '/dashboard?section=quotes');
  END IF;
  RETURN NEW;
END $$;

-- No new deposits: the payment function asks this first, so this stops a
-- deposit even where an older payfast-payment is still deployed.
CREATE OR REPLACE FUNCTION public.agent_quote_for_payment(_quote uuid, _user uuid)
RETURNS TABLE (deposit_amount numeric, title text, agent_member_id uuid, traveler_member_id uuid, agent_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Quotes are not paid on TravelogueX. Arrange payment directly with the agent.';
END $$;
REVOKE EXECUTE ON FUNCTION public.agent_quote_for_payment(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_quote_for_payment(uuid, uuid) TO service_role;

-- ================================================================ 2. monthly Travel Agent plan

ALTER TABLE public.subscription_packages DROP CONSTRAINT IF EXISTS subscription_packages_package_type_check;
ALTER TABLE public.subscription_packages ADD CONSTRAINT subscription_packages_package_type_check
  CHECK (package_type IN ('premium', 'priority', 'bundle', 'business', 'agent'));

-- R199 a month (owner's choice, 17 Dec 2026). Price in ZAR (PayFast charges in rand).
INSERT INTO public.subscription_packages (name, description, price, currency, duration_days, package_type, is_active, features)
SELECT 'Plan 4: Travel Agent (monthly)',
       'For travel agents: unlimited quotes, organised trips, 20 booking links with click counts and Creator Studio. Paid monthly, no auto-renewal.',
       199, 'ZAR', 30, 'agent', true, '[]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM public.subscription_packages WHERE package_type = 'agent');

-- The Creator plan is now for travel bloggers; agents have their own plan.
UPDATE public.subscription_packages SET name = 'Plan 2: Creator' WHERE package_type = 'bundle' AND name = 'Plan 2: Creator & Agent';

CREATE OR REPLACE FUNCTION public.plan_rank(_plan text)
RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _plan WHEN 'business' THEN 3 WHEN 'bundle' THEN 2 WHEN 'agent' THEN 2 WHEN 'premium' THEN 1 ELSE 0 END
$$;

-- A monthly payment covers one period, added after any agent period already
-- paid. Used for card (PayFast) and EFT payments alike.
CREATE OR REPLACE FUNCTION public.tg_member_subscriptions_agent_period()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_days int;
  v_from timestamptz;
BEGIN
  IF NEW.plan IS DISTINCT FROM 'agent' THEN RETURN NEW; END IF;
  SELECT duration_days INTO v_days FROM public.subscription_packages WHERE package_type = 'agent' LIMIT 1;
  v_days := COALESCE(NULLIF(v_days, 0), 30);
  SELECT max(expires_at) INTO v_from FROM public.member_subscriptions
    WHERE user_id = NEW.user_id AND plan = 'agent' AND status = 'active' AND expires_at > now();
  NEW.starts_at := GREATEST(now(), COALESCE(v_from, now()));
  NEW.expires_at := NEW.starts_at + make_interval(days => v_days);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS member_subscriptions_agent_period ON public.member_subscriptions;
CREATE TRIGGER member_subscriptions_agent_period BEFORE INSERT ON public.member_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.tg_member_subscriptions_agent_period();

-- Travel Agents get the Travel Agent plan in their free week.
CREATE OR REPLACE FUNCTION public.my_trial_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'trial_ends_at', public.trial_ends_at(auth.uid()),
    'in_trial', COALESCE(public.trial_ends_at(auth.uid()) > now(), false) AND public.user_paid_rank(auth.uid()) = 0,
    'paid', public.user_paid_rank(auth.uid()) > 0,
    'trial_plan', CASE
      WHEN EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = auth.uid() AND m.profile_category = 'travel_agent') THEN 'agent'
      ELSE CASE public.portal_plan_rank(auth.uid()) WHEN 3 THEN 'business' WHEN 2 THEN 'bundle' ELSE 'premium' END
    END
  )
$$;
GRANT EXECUTE ON FUNCTION public.my_trial_status() TO authenticated;

-- Reminder 3 days before a monthly plan ends, unless another month is already paid.
ALTER TABLE public.member_notifications DROP CONSTRAINT IF EXISTS member_notifications_kind_check;
ALTER TABLE public.member_notifications ADD CONSTRAINT member_notifications_kind_check CHECK (kind IN (
  'message', 'connection_request', 'connection_accepted',
  'group_join_request', 'group_invite', 'group_approved',
  'creator_commission', 'creator_verified', 'trial_ending', 'plan_ended', 'plan_ending',
  'agent_quote', 'quote_deposit'
));

CREATE OR REPLACE FUNCTION public.run_plan_housekeeping()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Day 6: remind members whose trial ends within 48 hours and who haven't paid.
  INSERT INTO public.member_notifications (member_id, kind, title, body, link)
  SELECT m.id, 'trial_ending', 'Your free week ends soon',
         'Choose a plan before ' || to_char(m.created_at + interval '7 days', 'DD Mon') ||
         ' to keep messaging, contact details, full itineraries and your listings.',
         '/subscription'
  FROM public.members m
  WHERE m.created_at + interval '7 days' BETWEEN now() AND now() + interval '48 hours'
    AND public.user_paid_rank(m.user_id) = 0
    AND NOT EXISTS (SELECT 1 FROM public.member_notifications n WHERE n.member_id = m.id AND n.kind = 'trial_ending');

  -- Monthly Travel Agent plan: 3 days before the last paid month ends.
  INSERT INTO public.member_notifications (member_id, kind, title, body, link)
  SELECT s.member_id, 'plan_ending', 'Your Travel Agent month ends soon',
         'Pay for the next month before ' || to_char(s.expires_at, 'DD Mon') ||
         ' to keep your quotes, organised trips and booking links.',
         '/subscription?plan=agent'
  FROM (
    SELECT DISTINCT ON (user_id) user_id, member_id, starts_at, expires_at
    FROM public.member_subscriptions
    WHERE plan = 'agent' AND status = 'active' AND expires_at > now()
    ORDER BY user_id, expires_at DESC
  ) s
  WHERE s.expires_at <= now() + interval '3 days'
    AND s.member_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.member_notifications n
      WHERE n.member_id = s.member_id AND n.kind = 'plan_ending' AND n.created_at >= s.starts_at
    );

  -- Turn off offers the member's plan (or ended trial) no longer covers.
  UPDATE public.members m SET consultancy_available = false
  WHERE m.consultancy_available AND public.user_plan_rank(m.user_id) < 1;

  UPDATE public.trips t SET is_organised = false
  WHERE t.is_organised AND public.user_plan_rank(t.user_id) < 2;
END $$;
REVOKE EXECUTE ON FUNCTION public.run_plan_housekeeping() FROM PUBLIC, anon, authenticated;

-- ================================================================ 4. reaching an agent (17 Dec 2026, second round)
--
-- a) "Request a quote" on an agent's profile: any signed-in member can write
--    to a Travel Agent (Starter or paid) without connecting or a paid plan.
--    The message lands in the agent's Trip inquiries and Messages, and the
--    agent can answer and quote as for any enquiry. Limits: 5 requests a day
--    per member, 1 a day to the same agent.
-- b) WhatsApp enquiries, a paid Travel Agent plan feature: the agent turns it
--    on and keeps a WhatsApp number on their profile; signed-in members then
--    get a "WhatsApp" button that opens a chat with a message ready. The
--    number is only handed out while the agent's paid plan and the switch
--    are on, and each tap is counted for the agent.

CREATE TABLE IF NOT EXISTS public.agent_quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  traveler_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  message_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_quote_requests_agent_idx ON public.agent_quote_requests (agent_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_quote_requests_traveler_idx ON public.agent_quote_requests (traveler_member_id, created_at DESC);
ALTER TABLE public.agent_quote_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_quote_requests FROM anon, authenticated;
GRANT ALL ON public.agent_quote_requests TO service_role;

CREATE TABLE IF NOT EXISTS public.agent_whatsapp_taps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  viewer_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_whatsapp_taps_agent_idx ON public.agent_whatsapp_taps (agent_member_id, created_at DESC);
ALTER TABLE public.agent_whatsapp_taps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_whatsapp_taps FROM anon, authenticated;
GRANT ALL ON public.agent_whatsapp_taps TO service_role;

ALTER TABLE public.members ADD COLUMN IF NOT EXISTS agent_whatsapp_enquiries boolean NOT NULL DEFAULT false;

-- Chat stays a paid perk. A quote request is a message, and the messages rules let
-- anyone answer someone who wrote to them. So a quote request only opens that reply
-- path for a member on a paid plan (a Travel Agent on the R199 plan, for one).
-- A Starter agent answers a request with a quote instead. Everything else is as
-- in 20261216150000_messages_for_every_portal.sql.
CREATE OR REPLACE FUNCTION public.member_has_written_to(_from uuid, _to uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.current_member_id() IN (_from, _to) AND EXISTS (
    SELECT 1 FROM public.private_messages pm
    WHERE pm.sender_id = _from AND pm.receiver_id = _to
      AND pm.created_at > now() - interval '365 days'
      AND (
        NOT EXISTS (SELECT 1 FROM public.agent_quote_requests r WHERE r.message_id = pm.id)
        OR public.is_premium_user()
      )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) TO authenticated;

-- What a visitor can use to reach this agent (no numbers here).
CREATE OR REPLACE FUNCTION public.agent_contact_options(_member uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'quote_requests', public.agent_tier(_member) IN ('paid', 'starter'),
    'whatsapp', public.agent_tier(_member) = 'paid' AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = _member AND m.agent_whatsapp_enquiries AND coalesce(btrim(m.whatsapp_number), '') <> ''
    )
  )
$$;
GRANT EXECUTE ON FUNCTION public.agent_contact_options(uuid) TO anon, authenticated;

-- A quote request from the signed-in member to a Travel Agent.
CREATE OR REPLACE FUNCTION public.send_agent_quote_request(_agent uuid, _message text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_msg text := btrim(coalesce(_message, ''));
  v_id uuid;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Please sign in to request a quote.'; END IF;
  IF v_me = _agent THEN RAISE EXCEPTION 'You can''t request a quote from yourself.'; END IF;
  IF public.agent_tier(_agent) NOT IN ('paid', 'starter') THEN
    RAISE EXCEPTION 'This member doesn''t take quote requests.';
  END IF;
  IF char_length(v_msg) < 10 THEN RAISE EXCEPTION 'Tell the agent a little about your trip (at least 10 characters).'; END IF;
  IF char_length(v_msg) > 2000 THEN RAISE EXCEPTION 'Keep your request under 2,000 characters.'; END IF;
  IF (SELECT count(*) FROM public.agent_quote_requests
      WHERE traveler_member_id = v_me AND created_at > now() - interval '24 hours') >= 5 THEN
    RAISE EXCEPTION 'You can send 5 quote requests a day. Please try again tomorrow.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.agent_quote_requests
             WHERE traveler_member_id = v_me AND agent_member_id = _agent AND created_at > now() - interval '24 hours') THEN
    RAISE EXCEPTION 'You already asked this agent today. Carry on the conversation in Messages.';
  END IF;

  INSERT INTO public.private_messages (sender_id, receiver_id, content)
  VALUES (v_me, _agent, 'Quote request: ' || v_msg)
  RETURNING id INTO v_id;
  INSERT INTO public.agent_quote_requests (agent_member_id, traveler_member_id, message_id)
  VALUES (_agent, v_me, v_id);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.send_agent_quote_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_agent_quote_request(uuid, text) TO authenticated;

-- The agent's WhatsApp number for a signed-in member who taps the button,
-- while the agent's paid plan and the switch are on. Counts the tap.
CREATE OR REPLACE FUNCTION public.agent_whatsapp_contact(_agent uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := public.current_member_id();
  v_number text;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Please sign in to message this agent on WhatsApp.'; END IF;
  IF public.agent_tier(_agent) <> 'paid' THEN RETURN NULL; END IF;
  SELECT nullif(btrim(m.whatsapp_number), '') INTO v_number
    FROM public.members m WHERE m.id = _agent AND m.agent_whatsapp_enquiries;
  IF v_number IS NULL THEN RETURN NULL; END IF;
  IF v_me <> _agent THEN
    INSERT INTO public.agent_whatsapp_taps (agent_member_id, viewer_member_id) VALUES (_agent, v_me);
  END IF;
  RETURN v_number;
END $$;
REVOKE EXECUTE ON FUNCTION public.agent_whatsapp_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_whatsapp_contact(uuid) TO authenticated;

-- The signed-in agent's numbers for the dashboard overview.
CREATE OR REPLACE FUNCTION public.my_agent_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'open_quotes', (SELECT count(*) FROM public.agent_quotes q
                    WHERE q.agent_member_id = t.me AND q.status = 'sent' AND q.valid_until >= current_date),
    'accepted_30d', (SELECT count(*) FROM public.agent_quotes q
                     WHERE q.agent_member_id = t.me AND q.status = 'accepted' AND q.responded_at > now() - interval '30 days'),
    'quotes_this_month', public.agent_quotes_this_month(t.me),
    'unread_enquiries', (SELECT count(*) FROM public.private_messages p WHERE p.receiver_id = t.me AND NOT p.read),
    'quote_requests_30d', (SELECT count(*) FROM public.agent_quote_requests r
                           WHERE r.agent_member_id = t.me AND r.created_at > now() - interval '30 days'),
    'link_clicks', (SELECT coalesce(sum(l.clicks), 0) FROM public.agent_links l WHERE l.member_id = t.me),
    'whatsapp_taps_30d', (SELECT count(*) FROM public.agent_whatsapp_taps w
                          WHERE w.agent_member_id = t.me AND w.created_at > now() - interval '30 days'),
    'whatsapp_on', coalesce((SELECT m.agent_whatsapp_enquiries FROM public.members m WHERE m.id = t.me), false),
    'plan_expires_at', (SELECT max(s.expires_at) FROM public.member_subscriptions s
                        WHERE s.user_id = auth.uid() AND s.plan = 'agent' AND s.status = 'active' AND s.expires_at > now())
  )
  FROM (SELECT public.current_member_id() AS me) t
$$;
GRANT EXECUTE ON FUNCTION public.my_agent_stats() TO authenticated;

-- Turn WhatsApp enquiries on or off (the number itself is saved as before).
CREATE OR REPLACE FUNCTION public.set_agent_whatsapp_enquiries(_on boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me uuid := public.current_member_id();
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Please sign in.'; END IF;
  IF coalesce(_on, false) AND public.agent_tier(v_me) <> 'paid' THEN
    RAISE EXCEPTION 'WhatsApp enquiries come with the Travel Agent plan.';
  END IF;
  UPDATE public.members SET agent_whatsapp_enquiries = coalesce(_on, false) WHERE id = v_me;
  RETURN coalesce(_on, false);
END $$;
REVOKE EXECUTE ON FUNCTION public.set_agent_whatsapp_enquiries(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_agent_whatsapp_enquiries(boolean) TO authenticated;

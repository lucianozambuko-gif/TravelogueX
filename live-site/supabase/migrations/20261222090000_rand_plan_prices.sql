-- Plan prices in rand (owner's choice, 22 Dec 2026: "Use these prices").
--
--   Plan 1: Traveler      R99 a year    (package "premium",  365 days)
--   Plan 2: Creator       R79 a month   (package "bundle",    30 days, travel bloggers)
--   Plan 3: Business      R299 a month  (package "business",  30 days, tourism companies)
--   Plan 4: Travel Agent  R199 a month  (package "agent",     30 days, unchanged)
--   Extra priority slot   R49 a month   (package "priority",  30 days, add-on for any plan)
--
-- Prices were in EUR before (Traveler 5, Creator 38, Business 120, slot 35,
-- all yearly). PayFast settles in rand, so rand prices are charged as they are,
-- with no exchange rate. No plan renews by itself, and nothing is paid between
-- members (owner's rule, 18 Dec 2026): these are TravelogueX's own plans only.
--
-- Also:
--  * every paid plan's period now comes from its package's duration_days,
--    starting after any period of the same plan already paid (this was only
--    done for the Travel Agent plan); card (PayFast) and EFT alike;
--  * paid priority slots last as long as the priority package (30 days), or,
--    when bought with Plan 2 or 3, exactly as long as that plan's period;
--  * the "your month ends soon" reminder covers the Creator and Business
--    plans as well as Travel Agent.
--
-- Run after 20261217090000_agent_quotes_only.sql. Safe to run twice.

-- ================================================================ 1. prices

UPDATE public.subscription_packages SET
  price = 99, currency = 'ZAR', duration_days = 365, is_active = true,
  name = 'Plan 1: Traveler',
  updated_at = now()
WHERE package_type = 'premium';

UPDATE public.subscription_packages SET
  price = 79, currency = 'ZAR', duration_days = 30, is_active = true,
  name = 'Plan 2: Creator (monthly)',
  description = 'For travel bloggers: grow an audience and earn from the bookings you inspire. Paid monthly, no auto-renewal.',
  updated_at = now()
WHERE package_type = 'bundle';

UPDATE public.subscription_packages SET
  price = 299, currency = 'ZAR', duration_days = 30, is_active = true,
  name = 'Plan 3: Business (monthly)',
  description = 'For tourism companies, and agencies who want our marketing help: everything on TravelogueX, plus our team helps market your company. Paid monthly, no auto-renewal.',
  updated_at = now()
WHERE package_type = 'business';

UPDATE public.subscription_packages SET
  price = 199, currency = 'ZAR', duration_days = 30, is_active = true,
  updated_at = now()
WHERE package_type = 'agent';

UPDATE public.subscription_packages SET
  price = 49, currency = 'ZAR', duration_days = 30, is_active = true,
  name = 'Extra priority slot (monthly)',
  description = 'Add-on for any plan: your trips at the top of search for up to 2 countries and 2 trip types, for one month.',
  updated_at = now()
WHERE package_type = 'priority';

COMMENT ON COLUMN public.member_subscriptions.plan IS
  'premium (Plan 1 Traveler, yearly), bundle (Plan 2 Creator, monthly), business (Plan 3 Business, monthly) or agent (Plan 4 Travel Agent, monthly). NULL for older rows.';

-- ================================================================ 2. plan periods

-- A paid plan covers its package's duration_days, added after any period of
-- the same plan already paid. Rows written by hand without a payment (for
-- example 'owner-complimentary') keep the dates they were given, except
-- Travel Agent rows, which this trigger always set.
CREATE OR REPLACE FUNCTION public.tg_member_subscriptions_plan_period()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_days int;
  v_from timestamptz;
BEGIN
  IF NEW.plan IS NULL OR NEW.plan NOT IN ('premium', 'bundle', 'business', 'agent') THEN RETURN NEW; END IF;
  IF NEW.plan <> 'agent' AND (NEW.payment_id IS NULL OR NEW.payment_id = 'owner-complimentary'
                              OR COALESCE(NEW.amount_paid, 0) <= 0) THEN
    RETURN NEW;
  END IF;
  SELECT duration_days INTO v_days FROM public.subscription_packages
    WHERE package_type = NEW.plan ORDER BY is_active DESC LIMIT 1;
  v_days := COALESCE(NULLIF(v_days, 0), CASE WHEN NEW.plan = 'premium' THEN 365 ELSE 30 END);
  SELECT max(expires_at) INTO v_from FROM public.member_subscriptions
    WHERE user_id = NEW.user_id AND plan = NEW.plan AND status = 'active' AND expires_at > now();
  NEW.starts_at := GREATEST(now(), COALESCE(v_from, now()));
  NEW.expires_at := NEW.starts_at + make_interval(days => v_days);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS member_subscriptions_agent_period ON public.member_subscriptions;
DROP TRIGGER IF EXISTS member_subscriptions_plan_period ON public.member_subscriptions;
CREATE TRIGGER member_subscriptions_plan_period BEFORE INSERT ON public.member_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.tg_member_subscriptions_plan_period();

-- Paid priority slots: bought with Plan 2 or 3 (same payment), they run
-- exactly as long as that plan's period; bought alone, for the priority
-- package's duration_days. Slots a plan includes ('included-…') and
-- complimentary ones keep the dates they were given.
CREATE OR REPLACE FUNCTION public.tg_priority_subscriptions_period()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_days int;
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  IF NEW.payment_id IS NULL OR NEW.payment_id LIKE 'included-%' OR NEW.payment_id = 'owner-complimentary' THEN
    RETURN NEW;
  END IF;
  SELECT starts_at, expires_at INTO v_start, v_end FROM public.member_subscriptions
    WHERE payment_id = NEW.payment_id ORDER BY expires_at DESC LIMIT 1;
  IF v_end IS NOT NULL THEN
    NEW.starts_at := v_start;
    NEW.expires_at := v_end;
    RETURN NEW;
  END IF;
  SELECT duration_days INTO v_days FROM public.subscription_packages
    WHERE package_type = 'priority' ORDER BY is_active DESC LIMIT 1;
  v_days := COALESCE(NULLIF(v_days, 0), 30);
  NEW.starts_at := now();
  NEW.expires_at := now() + make_interval(days => v_days);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS priority_subscriptions_period ON public.priority_subscriptions;
CREATE TRIGGER priority_subscriptions_period BEFORE INSERT ON public.priority_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.tg_priority_subscriptions_period();

-- ================================================================ 3. reminders for every monthly plan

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

  -- Monthly plans (Creator, Business, Travel Agent): 3 days before the last
  -- paid month ends, unless another month is already paid.
  INSERT INTO public.member_notifications (member_id, kind, title, body, link)
  SELECT s.member_id, 'plan_ending',
         CASE s.plan WHEN 'agent' THEN 'Your Travel Agent month ends soon'
                     WHEN 'business' THEN 'Your Business month ends soon'
                     ELSE 'Your Creator month ends soon' END,
         'Pay for the next month before ' || to_char(s.expires_at, 'DD Mon') ||
         CASE s.plan WHEN 'agent' THEN ' to keep your quotes, organised trips and booking links.'
                     WHEN 'business' THEN ' to keep your priority slots, verified badge and marketing features.'
                     ELSE ' to keep your priority slot and Creator Studio.' END,
         '/subscription?plan=' || CASE s.plan WHEN 'agent' THEN 'agent' WHEN 'business' THEN 'business' ELSE 'both' END
  FROM (
    SELECT DISTINCT ON (user_id, plan) user_id, member_id, plan, starts_at, expires_at
    FROM public.member_subscriptions
    WHERE plan IN ('agent', 'bundle', 'business') AND status = 'active' AND expires_at > now()
    ORDER BY user_id, plan, expires_at DESC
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

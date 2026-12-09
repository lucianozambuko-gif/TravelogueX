-- Four portals + Travel Blogger (creator) partner programme.
--
-- Portals: traveler, travel_blogger, travel_agent, tourism_company (stored in members.profile_category).
--
-- Creator programme money flow (all amounts in ZAR, the currency PayFast settles in):
--   1. A blogger shares links carrying their code (?ref=CODE or /go/<partner>?ref=CODE).
--   2. Every partner click is logged in affiliate_clicks against the blogger (log_affiliate_click).
--   3. Visitors who sign up after arriving via the code, or who join a group the blogger hosts,
--      become the blogger's referred community (creator_referrals).
--   4. Revenue the blogger brings in becomes an affiliate_commissions row:
--        - travelpayouts: entered by an admin from the Travelpayouts report (grouped by SubID = code)
--        - subscription / priority_listing: created automatically when a referred member pays
--   5. The blogger's share is snapshotted from creator_tier_info() when the row is created.
--      When an admin approves the row, the share is credited to the blogger's wallet
--      (consultant_wallets + wallet_transactions), and the blogger gets a notification.
--
-- Share % = base % of the tier (+5 points when the blogger co-brands with TravelogueX).
-- Tier = the highest tier whose reach AND 90-day income minimums are both met: a large following
-- earns a higher share only while the income it brings in supports it.

-- ---------------------------------------------------------------- 1. fourth portal

ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_profile_category_check;
ALTER TABLE public.members
  ADD CONSTRAINT members_profile_category_check
  CHECK (profile_category IN ('traveler', 'travel_agent', 'travel_blogger', 'tourism_company'));

-- ---------------------------------------------------------------- 2. tables

CREATE TABLE IF NOT EXISTS public.creator_profiles (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  referral_code text NOT NULL UNIQUE CHECK (referral_code ~ '^[a-z0-9_]{3,24}$'),
  brand_name text NOT NULL DEFAULT '' CHECK (char_length(brand_name) <= 80),
  niche text NOT NULL DEFAULT '' CHECK (char_length(niche) <= 120),
  cobranding boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.creator_social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN (
    'instagram', 'tiktok', 'youtube', 'facebook', 'x', 'pinterest', 'threads', 'linkedin', 'snapchat', 'blog'
  )),
  handle text NOT NULL CHECK (char_length(btrim(handle)) BETWEEN 1 AND 80),
  url text NOT NULL DEFAULT '' CHECK (url = '' OR url ~* '^https?://'),
  followers integer NOT NULL DEFAULT 0 CHECK (followers BETWEEN 0 AND 1000000000),
  verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, platform)
);

-- Optional per-blogger partner links created in Travelpayouts with sub_id = referral code.
-- Admin-managed; when present, /go/<partner> sends the blogger's visitors to this link.
CREATE TABLE IF NOT EXISTS public.creator_partner_links (
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(member_id) ON DELETE CASCADE,
  partner text NOT NULL CHECK (partner ~ '^[a-z0-9_]{2,30}$'),
  url text NOT NULL CHECK (url ~* '^https://'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (creator_id, partner)
);

CREATE TABLE IF NOT EXISTS public.affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(member_id) ON DELETE CASCADE,
  partner text NOT NULL,
  page_path text NOT NULL DEFAULT '',
  visitor_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS affiliate_clicks_creator_idx ON public.affiliate_clicks(creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.creator_referrals (
  referred_member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(member_id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('link', 'group')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (referred_member_id <> creator_id)
);
CREATE INDEX IF NOT EXISTS creator_referrals_creator_idx ON public.creator_referrals(creator_id);

CREATE TABLE IF NOT EXISTS public.affiliate_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(member_id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('travelpayouts', 'subscription', 'priority_listing', 'adjustment')),
  partner text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  gross_amount numeric(12,2) NOT NULL CHECK (gross_amount > 0),
  currency text NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  share_pct numeric(5,2) NOT NULL CHECK (share_pct BETWEEN 0 AND 100),
  creator_amount numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reference text NOT NULL DEFAULT '',
  referred_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  wallet_transaction_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX IF NOT EXISTS affiliate_commissions_creator_idx ON public.affiliate_commissions(creator_id, created_at DESC);
-- One automatic commission per payment.
CREATE UNIQUE INDEX IF NOT EXISTS affiliate_commissions_reference_uq
  ON public.affiliate_commissions(source, reference) WHERE reference <> '';

-- ---------------------------------------------------------------- 3. row level security

ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_partner_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_commissions ENABLE ROW LEVEL SECURITY;

-- Creator profiles: public card info is readable by anyone; only the owner edits brand/niche/co-branding.
CREATE POLICY "Anyone reads active creator profiles" ON public.creator_profiles
  FOR SELECT TO anon, authenticated USING (status = 'active' OR member_id = public.current_member_id()
    OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Creators edit their own profile" ON public.creator_profiles
  FOR UPDATE TO authenticated
  USING (member_id = public.current_member_id())
  WITH CHECK (member_id = public.current_member_id());
CREATE POLICY "Admins manage creator profiles" ON public.creator_profiles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
REVOKE INSERT, UPDATE, DELETE ON public.creator_profiles FROM anon, authenticated;
GRANT SELECT ON public.creator_profiles TO anon, authenticated;
GRANT UPDATE (brand_name, niche, cobranding) ON public.creator_profiles TO authenticated;

-- Social accounts: shown on public profiles; owner adds/edits/removes; verification is admin-only.
CREATE POLICY "Anyone reads social accounts" ON public.creator_social_accounts
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owners add social accounts" ON public.creator_social_accounts
  FOR INSERT TO authenticated WITH CHECK (member_id = public.current_member_id());
CREATE POLICY "Owners edit social accounts" ON public.creator_social_accounts
  FOR UPDATE TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners remove social accounts" ON public.creator_social_accounts
  FOR DELETE TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.creator_social_accounts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.creator_social_accounts TO authenticated;

-- A member can never mark their own account verified; a changed follower count or handle needs re-verifying.
CREATE OR REPLACE FUNCTION public.tg_creator_social_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.handle := btrim(NEW.handle);
  IF public.has_role(auth.uid(), 'admin') THEN
    IF NEW.verified AND (TG_OP = 'INSERT' OR NOT OLD.verified) THEN NEW.verified_at := now(); END IF;
    IF NOT NEW.verified THEN NEW.verified_at := NULL; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false; NEW.verified_at := NULL;
  ELSIF NEW.followers IS DISTINCT FROM OLD.followers OR NEW.handle IS DISTINCT FROM OLD.handle
        OR NEW.platform IS DISTINCT FROM OLD.platform OR NEW.url IS DISTINCT FROM OLD.url THEN
    NEW.verified := false; NEW.verified_at := NULL;
  ELSE
    NEW.verified := OLD.verified; NEW.verified_at := OLD.verified_at;
  END IF;
  NEW.member_id := COALESCE(OLD.member_id, NEW.member_id);
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_creator_social_guard BEFORE INSERT OR UPDATE ON public.creator_social_accounts
  FOR EACH ROW EXECUTE FUNCTION public.tg_creator_social_guard();

-- Partner links: creator reads their own; admins manage.
CREATE POLICY "Creators read their partner links" ON public.creator_partner_links
  FOR SELECT TO authenticated USING (creator_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage partner links" ON public.creator_partner_links
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_partner_links TO authenticated;

-- Clicks, referrals and commissions: owner and admins read; writes only through the functions below
-- (admins may insert/update commissions directly; the approval trigger does the wallet credit).
CREATE POLICY "Creators read their clicks" ON public.affiliate_clicks
  FOR SELECT TO authenticated USING (creator_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.affiliate_clicks TO authenticated;

CREATE POLICY "Creators read their referrals" ON public.creator_referrals
  FOR SELECT TO authenticated USING (creator_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.creator_referrals TO authenticated;

CREATE POLICY "Creators read their commissions" ON public.affiliate_commissions
  FOR SELECT TO authenticated USING (creator_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.affiliate_commissions TO authenticated;

GRANT ALL ON public.creator_profiles, public.creator_social_accounts, public.creator_partner_links,
  public.affiliate_clicks, public.creator_referrals, public.affiliate_commissions TO service_role;

-- ---------------------------------------------------------------- 4. tiers

-- Reach = verified social followers + 10 x members brought onto TravelogueX (an on-site member is worth more
-- than a passive follower). Revenue = gross commission brought in over the last 90 days (pending + approved).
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
    WHERE creator_id = _creator AND status <> 'rejected' AND created_at >= now() - interval '90 days';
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

REVOKE ALL ON FUNCTION public.creator_tier_info(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creator_tier_info(uuid) TO service_role;

-- The signed-in creator's own dashboard numbers.
CREATE OR REPLACE FUNCTION public.my_creator_stats()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_info jsonb;
BEGIN
  IF v_me IS NULL OR NOT EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = v_me) THEN
    RETURN NULL;
  END IF;
  v_info := public.creator_tier_info(v_me);
  RETURN v_info || jsonb_build_object(
    'clicks_30d', (SELECT count(*) FROM public.affiliate_clicks WHERE creator_id = v_me AND created_at >= now() - interval '30 days'),
    'clicks_total', (SELECT count(*) FROM public.affiliate_clicks WHERE creator_id = v_me),
    'pending_earnings', (SELECT COALESCE(sum(creator_amount), 0) FROM public.affiliate_commissions WHERE creator_id = v_me AND status = 'pending'),
    'approved_earnings', (SELECT COALESCE(sum(creator_amount), 0) FROM public.affiliate_commissions WHERE creator_id = v_me AND status = 'approved'),
    'clicks_by_partner', COALESCE((SELECT jsonb_object_agg(partner, n) FROM (
        SELECT partner, count(*) n FROM public.affiliate_clicks
        WHERE creator_id = v_me AND created_at >= now() - interval '30 days' GROUP BY partner) t), '{}'::jsonb)
  );
END $$;
GRANT EXECUTE ON FUNCTION public.my_creator_stats() TO authenticated;

-- Admin overview of every creator.
CREATE OR REPLACE FUNCTION public.admin_list_creators()
RETURNS TABLE (member_id uuid, full_name text, referral_code text, status text, created_at timestamptz, info jsonb, clicks_30d bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT c.member_id, m.full_name, c.referral_code, c.status, c.created_at, public.creator_tier_info(c.member_id),
           (SELECT count(*) FROM public.affiliate_clicks a WHERE a.creator_id = c.member_id AND a.created_at >= now() - interval '30 days')
    FROM public.creator_profiles c JOIN public.members m ON m.id = c.member_id
    ORDER BY c.created_at DESC;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_list_creators() TO authenticated;

-- ---------------------------------------------------------------- 5. joining the programme

-- A Travel Blogger joins the partner programme and gets a referral code (derived from their name if none given).
CREATE OR REPLACE FUNCTION public.join_creator_program(_code text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_cat text; v_name text; v_base text; v_code text; i int := 0;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Complete your member profile first'; END IF;
  SELECT referral_code INTO v_code FROM public.creator_profiles WHERE member_id = v_me;
  IF v_code IS NOT NULL THEN RETURN v_code; END IF;
  SELECT profile_category, full_name INTO v_cat, v_name FROM public.members WHERE id = v_me;
  IF v_cat IS DISTINCT FROM 'travel_blogger' THEN
    RAISE EXCEPTION 'The partner programme is for the Travel Blogger portal. Switch your profile category first.';
  END IF;

  v_base := lower(regexp_replace(COALESCE(NULLIF(btrim(_code), ''), v_name, 'creator'), '[^a-zA-Z0-9_]+', '', 'g'));
  IF char_length(v_base) < 3 THEN v_base := v_base || 'trx'; END IF;
  v_base := left(v_base, 20);
  IF _code IS NOT NULL AND btrim(_code) <> '' AND v_base <> lower(btrim(_code)) THEN
    RAISE EXCEPTION 'Codes can only use letters, numbers and _';
  END IF;
  v_code := v_base;
  WHILE EXISTS (SELECT 1 FROM public.creator_profiles WHERE referral_code = v_code) LOOP
    IF _code IS NOT NULL AND btrim(_code) <> '' THEN RAISE EXCEPTION 'That code is taken, try another'; END IF;
    i := i + 1; v_code := v_base || i::text;
  END LOOP;

  INSERT INTO public.creator_profiles (member_id, referral_code, brand_name) VALUES (v_me, v_code, COALESCE(v_name, ''));
  RETURN v_code;
END $$;
GRANT EXECUTE ON FUNCTION public.join_creator_program(text) TO authenticated;

-- ---------------------------------------------------------------- 6. tracking

-- Logs a partner click and returns the URL to send the visitor to (the blogger's own sub_id link when the
-- admin has added one, otherwise NULL so the browser uses TravelogueX's default partner link).
-- Callable by signed-out visitors; one click per visitor/partner/minute is counted to blunt spam.
CREATE OR REPLACE FUNCTION public.log_affiliate_click(_code text, _partner text, _page text DEFAULT '')
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_creator uuid; v_visitor uuid := public.current_member_id(); v_url text;
BEGIN
  IF _partner !~ '^[a-z0-9_]{2,30}$' THEN RETURN NULL; END IF;
  SELECT member_id INTO v_creator FROM public.creator_profiles
    WHERE referral_code = lower(btrim(_code)) AND status = 'active';
  IF v_creator IS NULL OR v_creator = v_visitor THEN RETURN NULL; END IF;

  IF v_visitor IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.affiliate_clicks
    WHERE creator_id = v_creator AND partner = _partner AND visitor_member_id = v_visitor
      AND created_at >= now() - interval '1 minute'
  ) THEN
    INSERT INTO public.affiliate_clicks (creator_id, partner, page_path, visitor_member_id)
    VALUES (v_creator, _partner, left(COALESCE(_page, ''), 300), v_visitor);
  END IF;

  SELECT url INTO v_url FROM public.creator_partner_links WHERE creator_id = v_creator AND partner = _partner;
  RETURN v_url;
END $$;
GRANT EXECUTE ON FUNCTION public.log_affiliate_click(text, text, text) TO anon, authenticated;

-- Links the signed-in member to the blogger whose code brought them (first code wins, only within
-- 30 days of the member joining, never to yourself).
CREATE OR REPLACE FUNCTION public.claim_creator_referral(_code text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_creator uuid; v_joined timestamptz;
BEGIN
  IF v_me IS NULL THEN RETURN false; END IF;
  SELECT member_id INTO v_creator FROM public.creator_profiles WHERE referral_code = lower(btrim(_code)) AND status = 'active';
  SELECT created_at INTO v_joined FROM public.members WHERE id = v_me;
  IF v_creator IS NULL OR v_creator = v_me OR v_joined < now() - interval '30 days' THEN RETURN false; END IF;
  INSERT INTO public.creator_referrals (referred_member_id, creator_id, source)
  VALUES (v_me, v_creator, 'link') ON CONFLICT (referred_member_id) DO NOTHING;
  RETURN FOUND;
END $$;
GRANT EXECUTE ON FUNCTION public.claim_creator_referral(text) TO authenticated;

-- Joining a group a blogger hosts makes the member part of that blogger's community (if no one else referred them).
CREATE OR REPLACE FUNCTION public.tg_group_join_referral() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_creator uuid;
BEGIN
  IF NEW.status <> 'active' OR (TG_OP = 'UPDATE' AND OLD.status = 'active') THEN RETURN NEW; END IF;
  SELECT c.member_id INTO v_creator
    FROM public.travel_groups g JOIN public.creator_profiles c ON c.member_id = g.created_by AND c.status = 'active'
    WHERE g.id = NEW.group_id;
  IF v_creator IS NOT NULL AND v_creator <> NEW.member_id THEN
    INSERT INTO public.creator_referrals (referred_member_id, creator_id, source)
    VALUES (NEW.member_id, v_creator, 'group') ON CONFLICT (referred_member_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_group_join_referral AFTER INSERT OR UPDATE OF status ON public.travel_group_members
  FOR EACH ROW EXECUTE FUNCTION public.tg_group_join_referral();

-- ---------------------------------------------------------------- 7. commissions

-- Fills share_pct / creator_amount from the creator's current tier; only admins (or the payment triggers,
-- which run as the table owner) can create rows, and a decided row cannot change again.
CREATE OR REPLACE FUNCTION public.tg_commission_before() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.source = 'adjustment' THEN
      NEW.share_pct := 100;
    ELSE
      NEW.share_pct := (public.creator_tier_info(NEW.creator_id) ->> 'share_pct')::numeric;
    END IF;
    NEW.creator_amount := round(NEW.gross_amount * NEW.share_pct / 100, 2);
    NEW.created_by := auth.uid();
    IF NEW.status <> 'pending' THEN NEW.status := 'pending'; END IF;
  ELSE
    IF OLD.status <> 'pending' AND NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'This commission was already %', OLD.status;
    END IF;
    -- Amounts are locked once created.
    NEW.gross_amount := OLD.gross_amount; NEW.share_pct := OLD.share_pct;
    NEW.creator_amount := OLD.creator_amount; NEW.creator_id := OLD.creator_id;
    IF NEW.status <> OLD.status THEN NEW.decided_at := now(); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_commission_before BEFORE INSERT OR UPDATE ON public.affiliate_commissions
  FOR EACH ROW EXECUTE FUNCTION public.tg_commission_before();

-- Approving a commission credits the creator's wallet (the same wallet consultancy earnings use).
CREATE OR REPLACE FUNCTION public.tg_commission_credit_wallet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_wallet uuid; v_currency text; v_balance numeric(12,2); v_tx uuid;
BEGIN
  IF NEW.status <> 'approved' OR OLD.status = 'approved' THEN RETURN NEW; END IF;

  SELECT id, currency INTO v_wallet, v_currency FROM public.consultant_wallets WHERE member_id = NEW.creator_id FOR UPDATE;
  IF v_wallet IS NULL THEN
    INSERT INTO public.consultant_wallets (member_id, currency, available_balance, lifetime_earnings)
    VALUES (NEW.creator_id, 'ZAR', NEW.creator_amount, NEW.creator_amount)
    RETURNING id, available_balance INTO v_wallet, v_balance;
  ELSE
    IF v_currency <> NEW.currency THEN
      RAISE EXCEPTION 'Wallet is in %, commission is in %. Record an adjustment in the wallet currency instead.', v_currency, NEW.currency;
    END IF;
    UPDATE public.consultant_wallets
      SET available_balance = available_balance + NEW.creator_amount,
          lifetime_earnings = lifetime_earnings + NEW.creator_amount,
          updated_at = now()
      WHERE id = v_wallet RETURNING available_balance INTO v_balance;
  END IF;

  INSERT INTO public.wallet_transactions (wallet_id, member_id, type, amount, currency, balance_after, notes)
  VALUES (v_wallet, NEW.creator_id, 'credit', NEW.creator_amount, NEW.currency, v_balance,
          'Partner programme: ' || NEW.share_pct || '% of ' || NEW.gross_amount || ' ' || NEW.currency
          || ' (' || replace(NEW.source, '_', ' ') || CASE WHEN NEW.partner <> '' THEN ', ' || NEW.partner ELSE '' END || ')')
  RETURNING id INTO v_tx;

  UPDATE public.affiliate_commissions SET wallet_transaction_id = v_tx WHERE id = NEW.id;

  PERFORM public.notify_member(NEW.creator_id, NULL, 'creator_commission',
    'You earned ' || NEW.creator_amount || ' ' || NEW.currency,
    'Your partner commission was approved and added to your wallet.', '/dashboard?section=creator');
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_commission_credit_wallet AFTER UPDATE OF status ON public.affiliate_commissions
  FOR EACH ROW EXECUTE FUNCTION public.tg_commission_credit_wallet();

CREATE POLICY "Admins record commissions" ON public.affiliate_commissions
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins decide commissions" ON public.affiliate_commissions
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
GRANT INSERT, UPDATE ON public.affiliate_commissions TO authenticated;

-- Payments by referred members create pending commissions automatically (first 12 months after referral).
CREATE OR REPLACE FUNCTION public.tg_referral_payment_commission() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_creator uuid; v_source text; v_label text;
BEGIN
  IF COALESCE(NEW.amount_paid, 0) <= 0 OR NEW.payment_id IS NULL OR NEW.payment_id = 'owner-complimentary'
     OR COALESCE(NEW.currency, 'ZAR') <> 'ZAR' THEN
    RETURN NEW;
  END IF;
  SELECT r.creator_id INTO v_creator FROM public.creator_referrals r
    JOIN public.creator_profiles c ON c.member_id = r.creator_id AND c.status = 'active'
    WHERE r.referred_member_id = NEW.member_id AND r.created_at >= now() - interval '365 days';
  IF v_creator IS NULL THEN RETURN NEW; END IF;

  IF TG_TABLE_NAME = 'member_subscriptions' THEN
    v_source := 'subscription'; v_label := 'Premium membership bought by a member you referred';
  ELSE
    v_source := 'priority_listing'; v_label := 'Priority listing bought by a member you referred';
  END IF;

  INSERT INTO public.affiliate_commissions (creator_id, source, description, gross_amount, reference, referred_member_id)
  VALUES (v_creator, v_source, v_label, NEW.amount_paid, NEW.id::text, NEW.member_id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_subscription_referral_commission AFTER INSERT ON public.member_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.tg_referral_payment_commission();
CREATE OR REPLACE TRIGGER trg_priority_referral_commission AFTER INSERT ON public.priority_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.tg_referral_payment_commission();

-- ---------------------------------------------------------------- 8. notifications for creators

ALTER TABLE public.member_notifications DROP CONSTRAINT IF EXISTS member_notifications_kind_check;
ALTER TABLE public.member_notifications ADD CONSTRAINT member_notifications_kind_check CHECK (kind IN (
  'message', 'connection_request', 'connection_accepted',
  'group_join_request', 'group_invite', 'group_approved',
  'creator_commission', 'creator_verified'
));

CREATE OR REPLACE FUNCTION public.tg_notify_social_verified() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.verified AND NOT OLD.verified THEN
    PERFORM public.notify_member(NEW.member_id, NULL, 'creator_verified',
      'Your ' || NEW.platform || ' following is verified',
      to_char(NEW.followers, 'FM999,999,999') || ' followers now count toward your partner tier.',
      '/dashboard?section=creator');
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trg_notify_social_verified AFTER UPDATE OF verified ON public.creator_social_accounts
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_social_verified();

-- ---------------------------------------------------------------- 9. public counts for the portals page

CREATE OR REPLACE FUNCTION public.portal_member_counts()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_object_agg(profile_category, n), '{}'::jsonb)
  FROM (SELECT profile_category, count(*) n FROM public.members WHERE status <> 'suspended' GROUP BY profile_category) t
$$;
GRANT EXECUTE ON FUNCTION public.portal_member_counts() TO anon, authenticated;

-- Admins pause or suspend a creator (status is not writable from the browser otherwise).
CREATE OR REPLACE FUNCTION public.admin_set_creator_status(_creator uuid, _status text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.creator_profiles SET status = _status, updated_at = now() WHERE member_id = _creator;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_set_creator_status(uuid, text) TO authenticated;

-- ---------------------------------------------------------------- 10. creators host community groups

-- Active partner-programme bloggers can host and post in community groups without Premium: their groups
-- are the funnel that brings members (and their Premium upgrades) to TravelogueX.
CREATE OR REPLACE FUNCTION public.is_active_creator()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = public.current_member_id() AND status = 'active') $$;
GRANT EXECUTE ON FUNCTION public.is_active_creator() TO authenticated;

CREATE OR REPLACE FUNCTION public.create_travel_group(_name text, _description text, _keywords text[], _is_private boolean)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _me uuid := public.current_member_id(); _id uuid;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Please sign in first'; END IF;
  IF NOT (public.is_premium_user() OR public.is_active_creator()) THEN
    RAISE EXCEPTION 'Creating groups is a premium feature';
  END IF;
  INSERT INTO public.travel_groups (name, description, keywords, is_private, created_by)
  VALUES (btrim(_name), coalesce(btrim(_description), ''),
          coalesce((SELECT array_agg(DISTINCT lower(btrim(k))) FROM unnest(_keywords) k WHERE btrim(k) <> ''), '{}'),
          coalesce(_is_private, false), _me)
  RETURNING id INTO _id;
  INSERT INTO public.travel_group_members (group_id, member_id, role, status) VALUES (_id, _me, 'admin', 'active');
  RETURN _id;
END $$;

CREATE POLICY "Creators post in group chat" ON public.travel_group_messages FOR INSERT
  WITH CHECK (
    sender_id = public.current_member_id()
    AND public.is_travel_group_member(group_id)
    AND public.is_active_creator()
  );

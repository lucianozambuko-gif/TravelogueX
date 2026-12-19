-- Ads ("Stamps"), food tourism and the partnerships platform, moved in from the
-- companion app (repo root, drizzle/migrations 0000-0007) so they share the main
-- app's sign-in and database. Built from those files with these changes:
--   * app_role, user_roles and has_role are the main app's own (not recreated, grants untouched);
--   * no "first sign-up becomes admin" trigger;
--   * no sign-up trigger and no backfill that would enrol every member in the
--     partnerships network; members join from /partnerships/join (join_partnerships);
--   * ad checkout stays closed (test payments off, admins only), as in 0007;
--   * the ad-media storage policies that 0004 removed again are left out.
-- No payments between members: ads, listings and memberships are paid to TravelogueX only,
-- and no online payment is switched on here.

-- app_role, user_roles and has_role already exist in the main app; the partnership
-- membership values (individual, cbt, company) are added by the migration before this one.
-- The companion's "first sign-up becomes admin" trigger is left out on purpose.
CREATE TYPE public.campaign_status AS ENUM ('pending_payment','active','paused','suspended','payment_failed','cancelled');
CREATE TYPE public.billing_model AS ENUM ('monthly','annual','campaign','cpc');

-- settings
CREATE TABLE public.ad_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  test_payments_enabled boolean NOT NULL DEFAULT true,
  currency text NOT NULL DEFAULT 'EUR',
  renewal_notice_days int NOT NULL DEFAULT 7
);
INSERT INTO public.ad_settings DEFAULT VALUES;
GRANT SELECT ON public.ad_settings TO anon, authenticated;
GRANT UPDATE ON public.ad_settings TO authenticated;
GRANT ALL ON public.ad_settings TO service_role;
ALTER TABLE public.ad_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings readable" ON public.ad_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin updates settings" ON public.ad_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- placements
CREATE TABLE public.ad_placements (
  key text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  format text NOT NULL,
  sections text[] NOT NULL DEFAULT '{}',
  max_slots int NOT NULL DEFAULT 4,
  active boolean NOT NULL DEFAULT true,
  sort int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.ad_placements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ad_placements TO authenticated;
GRANT ALL ON public.ad_placements TO service_role;
ALTER TABLE public.ad_placements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "placements readable" ON public.ad_placements FOR SELECT TO anon, authenticated
  USING (active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin manages placements" ON public.ad_placements FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- packages
CREATE TABLE public.ad_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  tier text NOT NULL,
  format text NOT NULL,
  description text NOT NULL DEFAULT '',
  features text[] NOT NULL DEFAULT '{}',
  placements text[] NOT NULL DEFAULT '{}',
  monthly_cents int NOT NULL CHECK (monthly_cents >= 0),
  annual_cents int NOT NULL CHECK (annual_cents >= 0),
  weekly_cents int NOT NULL CHECK (weekly_cents >= 0),
  cpc_cents int NOT NULL CHECK (cpc_cents >= 0),
  active boolean NOT NULL DEFAULT true,
  sort int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_packages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ad_packages TO authenticated;
GRANT ALL ON public.ad_packages TO service_role;
ALTER TABLE public.ad_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "packages readable" ON public.ad_packages FOR SELECT TO anon, authenticated
  USING (active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin manages packages" ON public.ad_packages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- advertisers
CREATE TABLE public.advertisers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  company_name text NOT NULL,
  website text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Other',
  country text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  logo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.advertisers TO authenticated;
GRANT ALL ON public.advertisers TO service_role;
ALTER TABLE public.advertisers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own advertiser read" ON public.advertisers FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "own advertiser insert" ON public.advertisers FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "own advertiser update" ON public.advertisers FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- campaigns
CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  advertiser_id uuid NOT NULL REFERENCES public.advertisers(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.ad_packages(id),
  placement_key text NOT NULL REFERENCES public.ad_placements(key),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT 'Discover',
  link_url text NOT NULL,
  image_url text,
  destination text NOT NULL DEFAULT '',
  billing_model public.billing_model NOT NULL DEFAULT 'monthly',
  weeks int NOT NULL DEFAULT 4 CHECK (weeks BETWEEN 1 AND 52),
  click_budget int NOT NULL DEFAULT 0 CHECK (click_budget >= 0),
  clicks_used int NOT NULL DEFAULT 0,
  status public.campaign_status NOT NULL DEFAULT 'pending_payment',
  starts_at timestamptz,
  ends_at timestamptz,
  auto_renew boolean NOT NULL DEFAULT true,
  impressions int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaigns_live_idx ON public.campaigns (placement_key, status, ends_at);
GRANT SELECT, INSERT, UPDATE ON public.campaigns TO authenticated;
GRANT ALL ON public.campaigns TO service_role;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own campaigns read" ON public.campaigns FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "own campaigns insert" ON public.campaigns FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.advertisers a WHERE a.id = advertiser_id AND a.user_id = auth.uid()));
CREATE POLICY "own or admin campaigns update" ON public.campaigns FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- protect billing fields from direct client edits
CREATE OR REPLACE FUNCTION public.guard_campaign()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(current_setting('ads.trusted', true),'') = 'on' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending_payment'; NEW.starts_at := NULL; NEW.ends_at := NULL;
    NEW.impressions := 0; NEW.clicks := 0; NEW.clicks_used := 0; NEW.click_budget := 0; NEW.admin_note := '';
    RETURN NEW;
  END IF;
  NEW.user_id := OLD.user_id; NEW.advertiser_id := OLD.advertiser_id;
  NEW.starts_at := OLD.starts_at; NEW.ends_at := OLD.ends_at;
  NEW.impressions := OLD.impressions; NEW.clicks := OLD.clicks;
  NEW.clicks_used := OLD.clicks_used; NEW.click_budget := OLD.click_budget;
  IF public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  NEW.admin_note := OLD.admin_note;
  IF OLD.status <> 'pending_payment' THEN
    NEW.package_id := OLD.package_id; NEW.placement_key := OLD.placement_key; NEW.billing_model := OLD.billing_model; NEW.weeks := OLD.weeks;
  END IF;
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'active' AND NEW.status IN ('paused','cancelled'))
    OR (OLD.status = 'paused' AND NEW.status IN ('active','cancelled'))
    OR (OLD.status = 'pending_payment' AND NEW.status = 'cancelled')) THEN
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER campaigns_guard BEFORE INSERT OR UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.guard_campaign();

-- payments
CREATE TABLE public.ad_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  invoice_number bigint GENERATED ALWAYS AS IDENTITY,
  amount_cents int NOT NULL,
  currency text NOT NULL DEFAULT 'EUR',
  billing_model public.billing_model NOT NULL,
  kind text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL,
  provider text NOT NULL DEFAULT 'test',
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_payments TO authenticated;
GRANT ALL ON public.ad_payments TO service_role;
ALTER TABLE public.ad_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own payments read" ON public.ad_payments FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- daily stats
CREATE TABLE public.ad_daily_stats (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  day date NOT NULL,
  impressions int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, day)
);
GRANT SELECT ON public.ad_daily_stats TO authenticated;
GRANT ALL ON public.ad_daily_stats TO service_role;
ALTER TABLE public.ad_daily_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own stats read" ON public.ad_daily_stats FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND c.user_id = auth.uid()));

-- pricing
CREATE OR REPLACE FUNCTION public.ad_price_cents(p_package uuid, p_model public.billing_model, p_weeks int, p_clicks int)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE p_model
    WHEN 'monthly' THEN monthly_cents
    WHEN 'annual' THEN annual_cents
    WHEN 'campaign' THEN weekly_cents * greatest(1, least(52, p_weeks))
    WHEN 'cpc' THEN cpc_cents * greatest(0, p_clicks)
  END FROM public.ad_packages WHERE id = p_package
$$;
GRANT EXECUTE ON FUNCTION public.ad_price_cents(uuid, public.billing_model, int, int) TO anon, authenticated;

-- checkout (test mode until a payment provider is connected)
CREATE OR REPLACE FUNCTION public.checkout_campaign(p_campaign uuid, p_kind text DEFAULT 'initial', p_clicks int DEFAULT 0)
RETURNS public.ad_payments LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.campaigns; pl public.ad_placements; s public.ad_settings; amt int; live_count int;
  base timestamptz; new_end timestamptz; pay public.ad_payments;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id = p_campaign FOR UPDATE;
  IF c.id IS NULL OR c.user_id <> auth.uid() THEN RAISE EXCEPTION 'Campaign not found'; END IF;
  IF c.status IN ('suspended','cancelled') THEN RAISE EXCEPTION 'This campaign cannot be paid for'; END IF;
  SELECT * INTO s FROM public.ad_settings WHERE id = 1;
  IF NOT s.test_payments_enabled THEN RAISE EXCEPTION 'Test payments are switched off; connect a payment provider'; END IF;
  IF p_kind NOT IN ('initial','renewal','topup') THEN RAISE EXCEPTION 'Unknown payment type'; END IF;
  IF c.billing_model = 'cpc' AND p_clicks < 100 THEN RAISE EXCEPTION 'Pay-per-click needs at least 100 clicks'; END IF;
  SELECT * INTO pl FROM public.ad_placements WHERE key = c.placement_key;
  IF NOT (c.status = 'active' AND c.ends_at > now()) THEN
    SELECT count(*) INTO live_count FROM public.campaigns
      WHERE placement_key = c.placement_key AND status = 'active' AND ends_at > now() AND id <> c.id;
    IF live_count >= pl.max_slots THEN RAISE EXCEPTION 'This placement is fully booked right now; choose another placement'; END IF;
  END IF;
  amt := public.ad_price_cents(c.package_id, c.billing_model, c.weeks, p_clicks);
  base := CASE WHEN c.ends_at IS NOT NULL AND c.ends_at > now() THEN c.ends_at ELSE now() END;
  new_end := CASE c.billing_model
    WHEN 'monthly' THEN base + interval '1 month'
    WHEN 'annual' THEN base + interval '1 year'
    WHEN 'campaign' THEN base + make_interval(weeks => c.weeks)
    WHEN 'cpc' THEN greatest(base, now() + interval '1 year') END;
  PERFORM set_config('ads.trusted','on', true);
  UPDATE public.campaigns SET status = 'active',
    starts_at = coalesce(CASE WHEN c.ends_at > now() THEN c.starts_at END, now()),
    ends_at = new_end,
    click_budget = CASE WHEN c.billing_model = 'cpc' THEN click_budget + p_clicks ELSE click_budget END
    WHERE id = c.id;
  INSERT INTO public.ad_payments(user_id, campaign_id, amount_cents, currency, billing_model, kind, description, status, provider, period_start, period_end)
    VALUES (c.user_id, c.id, amt, s.currency, c.billing_model, p_kind,
      c.title || ' · ' || c.billing_model || CASE WHEN c.billing_model='cpc' THEN ' · ' || p_clicks || ' clicks' ELSE '' END,
      'succeeded', 'test', base, new_end)
    RETURNING * INTO pay;
  RETURN pay;
END $$;
REVOKE ALL ON FUNCTION public.checkout_campaign(uuid, text, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.checkout_campaign(uuid, text, int) TO authenticated;

-- admin: record failed payment -> suspend per rules
CREATE OR REPLACE FUNCTION public.admin_set_campaign_status(p_campaign uuid, p_status public.campaign_status, p_note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  PERFORM set_config('ads.trusted','on', true);
  UPDATE public.campaigns SET status = p_status, admin_note = coalesce(p_note,'') WHERE id = p_campaign;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_campaign_status(uuid, public.campaign_status, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_campaign_status(uuid, public.campaign_status, text) TO authenticated;

-- live ads for visitors: expiry and click budgets enforced here
CREATE OR REPLACE FUNCTION public.get_live_ads(p_section text, p_limit int DEFAULT 4)
RETURNS TABLE (id uuid, title text, body text, cta_label text, link_url text, image_url text, destination text,
  company_name text, logo_url text, category text, format text, placement_key text, tier text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.title, c.body, c.cta_label, c.link_url, c.image_url, c.destination,
    a.company_name, a.logo_url, a.category, pl.format, c.placement_key, p.tier
  FROM public.campaigns c
  JOIN public.advertisers a ON a.id = c.advertiser_id
  JOIN public.ad_placements pl ON pl.key = c.placement_key AND pl.active
  JOIN public.ad_packages p ON p.id = c.package_id
  WHERE c.status = 'active' AND c.starts_at <= now() AND c.ends_at > now()
    AND (c.billing_model <> 'cpc' OR c.clicks_used < c.click_budget)
    AND p_section = ANY (pl.sections)
  ORDER BY CASE p.tier WHEN 'Exclusive' THEN 0 WHEN 'Premium' THEN 1 WHEN 'Standard' THEN 2 ELSE 3 END, random()
  LIMIT least(greatest(p_limit,1), 12)
$$;
GRANT EXECUTE ON FUNCTION public.get_live_ads(text, int) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_ad_event(p_campaign uuid, p_kind text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_kind NOT IN ('impression','click') THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = p_campaign AND status = 'active' AND ends_at > now()) THEN RETURN; END IF;
  PERFORM set_config('ads.trusted','on', true);
  IF p_kind = 'impression' THEN
    UPDATE public.campaigns SET impressions = impressions + 1 WHERE id = p_campaign;
    INSERT INTO public.ad_daily_stats(campaign_id, day, impressions) VALUES (p_campaign, current_date, 1)
      ON CONFLICT (campaign_id, day) DO UPDATE SET impressions = ad_daily_stats.impressions + 1;
  ELSE
    UPDATE public.campaigns SET clicks = clicks + 1,
      clicks_used = CASE WHEN billing_model = 'cpc' THEN clicks_used + 1 ELSE clicks_used END WHERE id = p_campaign;
    INSERT INTO public.ad_daily_stats(campaign_id, day, clicks) VALUES (p_campaign, current_date, 1)
      ON CONFLICT (campaign_id, day) DO UPDATE SET clicks = ad_daily_stats.clicks + 1;
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.record_ad_event(uuid, text) TO anon, authenticated;

-- storage: advertisers upload into their own folder

-- seed
INSERT INTO public.ad_placements(key, name, description, format, sections, max_slots, sort) VALUES
 ('stamp-rail','Passport Stamp rail','Small gold stamp seals at the page edge; open into a postcard on tap.','stamp', ARRAY['home','food','subscription','advertise'], 6, 1),
 ('postcard-feed','Postcard in content','A sponsored postcard placed between related listings.','postcard', ARRAY['home','food'], 3, 2),
 ('spotlight-journey','Spotlight Journey','An expandable showcase strip matched to a destination or theme.','spotlight', ARRAY['home','food'], 2, 3),
 ('destination-takeover','Destination Takeover','One exclusive branded section per page area for a single partner.','takeover', ARRAY['food'], 1, 4);

INSERT INTO public.ad_packages(slug, name, tier, format, description, features, placements, monthly_cents, annual_cents, weekly_cents, cpc_cents, sort) VALUES
 ('stamp','Passport Stamp','Basic','stamp','Your logo as a collectible gold stamp on the partner rail.', ARRAY['Logo stamp + tap-to-open postcard','Contextual pages only','Impressions & clicks report'], ARRAY['stamp-rail'], 2900, 29000, 900, 35, 1),
 ('postcard','Travel Postcard','Standard','postcard','A photo postcard placed inside matching content.', ARRAY['Photo, headline and link','Shown next to related listings','Includes stamp-rail presence','Daily statistics'], ARRAY['postcard-feed','stamp-rail'], 7900, 79000, 2500, 45, 2),
 ('spotlight','Spotlight Journey','Premium','spotlight','Priority, expandable showcase with destination targeting.', ARRAY['Priority ordering','Expandable showcase','Destination targeting','All Standard placements'], ARRAY['spotlight-journey','postcard-feed','stamp-rail'], 18900, 189000, 5900, 60, 3),
 ('takeover','Destination Takeover','Exclusive','takeover','One partner owns a branded section — capped at one at a time.', ARRAY['Exclusive branded section','Only one partner at a time','All Premium placements','Top priority'], ARRAY['destination-takeover','spotlight-journey','postcard-feed','stamp-rail'], 49000, 490000, 15000, 90, 4);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '', country text NOT NULL DEFAULT '', interests text[] NOT NULL DEFAULT '{}',
  location text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '', languages text[] NOT NULL DEFAULT '{}',
  travel_style text NOT NULL DEFAULT '', website text NOT NULL DEFAULT '', directory_published boolean NOT NULL DEFAULT false,
  privacy_version text NOT NULL DEFAULT '', privacy_accepted_at timestamptz, adult_confirmed boolean NOT NULL DEFAULT false,
  marketing_consent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_own ON public.profiles FOR ALL TO authenticated USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE POLICY profiles_admin_read ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- has_role grants are left as the main app set them.

CREATE TABLE public.newsletter_preferences (user_id uuid PRIMARY KEY, frequency text NOT NULL DEFAULT 'never' CHECK (frequency IN ('never','monthly','weekly')), topics text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.newsletter_preferences TO authenticated; GRANT ALL ON public.newsletter_preferences TO service_role;
ALTER TABLE public.newsletter_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY newsletter_own ON public.newsletter_preferences FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY newsletter_admin ON public.newsletter_preferences FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- No sign-up trigger: members join the partnerships network from /partnerships/join
-- (public.join_partnerships below), so existing TravelogueX members are not enrolled automatically.

CREATE FUNCTION public.choose_membership(member_type text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF; IF member_type NOT IN ('individual','cbt','company') THEN RAISE EXCEPTION 'Invalid membership'; END IF; UPDATE public.user_roles SET role=member_type::public.app_role WHERE user_id=auth.uid() AND role='individual'; END $$;
REVOKE ALL ON FUNCTION public.choose_membership(text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.choose_membership(text) TO authenticated, service_role;

CREATE TABLE public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL, country text NOT NULL, location text NOT NULL DEFAULT '', category text NOT NULL, description text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '', ownership text NOT NULL DEFAULT '', kind text NOT NULL CHECK(kind IN ('cbt','company')),
  published boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
  legal_name text NOT NULL DEFAULT '', registration_number text NOT NULL DEFAULT '', founded_year text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '', contact_email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '',
  services text[] NOT NULL DEFAULT '{}', languages text[] NOT NULL DEFAULT '{}', partnership_goals text NOT NULL DEFAULT '',
  certifications text NOT NULL DEFAULT '', community_name text NOT NULL DEFAULT '', community_benefit text NOT NULL DEFAULT '',
  capacity text NOT NULL DEFAULT '', company_size text NOT NULL DEFAULT '', markets text[] NOT NULL DEFAULT '{}',
  verification_status text NOT NULL DEFAULT 'registered' CHECK (verification_status IN ('registered','pending','verified','rejected')),
  verified_at timestamptz, verification_notes text NOT NULL DEFAULT '',
  ownership_model text NOT NULL DEFAULT '', gcbtas_tier text NOT NULL DEFAULT '' CHECK (gcbtas_tier IN ('','A','B','C','D','E')),
  community_ownership_percent integer CHECK (community_ownership_percent BETWEEN 0 AND 100),
  decision_authority text NOT NULL DEFAULT '', benefit_sharing text NOT NULL DEFAULT '', consent_process text NOT NULL DEFAULT '',
  cultural_safeguards text NOT NULL DEFAULT '', environmental_practices text NOT NULL DEFAULT '', evidence_links text[] NOT NULL DEFAULT '{}',
  partner_commitment text NOT NULL DEFAULT '', local_procurement text NOT NULL DEFAULT '', fair_employment text NOT NULL DEFAULT '',
  premium_until date,
  CONSTRAINT cbt_partnership_majority CHECK (gcbtas_tier <> 'B' OR community_ownership_percent >= 51));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.organisations TO authenticated; GRANT ALL ON public.organisations TO service_role;
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
CREATE POLICY organisations_owner ON public.organisations FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid() AND public.has_role(auth.uid(),kind::public.app_role));
CREATE POLICY organisations_admin ON public.organisations FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.protect_organisation_review_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    IF NEW.kind <> 'company' THEN NEW.premium_until := NULL; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'registered'; NEW.verified_at := NULL; NEW.verification_notes := ''; NEW.premium_until := NULL;
  ELSE
    NEW.verification_status := OLD.verification_status; NEW.verified_at := OLD.verified_at; NEW.verification_notes := OLD.verification_notes; NEW.premium_until := OLD.premium_until;
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.protect_organisation_review_fields() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_organisation_review_fields BEFORE INSERT OR UPDATE ON public.organisations FOR EACH ROW EXECUTE FUNCTION public.protect_organisation_review_fields();

CREATE TABLE public.saved_organisations (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE, PRIMARY KEY(user_id,organisation_id));
GRANT SELECT,INSERT,DELETE ON public.saved_organisations TO authenticated; GRANT ALL ON public.saved_organisations TO service_role;
ALTER TABLE public.saved_organisations ENABLE ROW LEVEL SECURITY;
CREATE POLICY saves_own ON public.saved_organisations FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

CREATE TABLE public.opportunities (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, title text NOT NULL, mechanism text NOT NULL, country text NOT NULL, description text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  location text NOT NULL DEFAULT '', custom_mechanisms jsonb NOT NULL DEFAULT '[]'::jsonb, featured_until date,
  CONSTRAINT opportunities_custom_mechanisms_shape CHECK (jsonb_typeof(custom_mechanisms) = 'array' AND jsonb_array_length(custom_mechanisms) <= 10));
GRANT SELECT ON public.opportunities TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.opportunities TO authenticated; GRANT ALL ON public.opportunities TO service_role;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY opportunities_owner ON public.opportunities FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid() AND (public.has_role(auth.uid(),'cbt') OR public.has_role(auth.uid(),'company')));
CREATE POLICY opportunities_admin ON public.opportunities FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.expressions_of_interest (opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')), responded_at timestamptz, PRIMARY KEY(opportunity_id,user_id));
GRANT SELECT,INSERT ON public.expressions_of_interest TO authenticated; GRANT ALL ON public.expressions_of_interest TO service_role;
ALTER TABLE public.expressions_of_interest ENABLE ROW LEVEL SECURITY;
CREATE POLICY interest_read ON public.expressions_of_interest FOR SELECT TO authenticated USING(user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.opportunities o WHERE o.id=opportunity_id AND o.owner_id=auth.uid()));
CREATE POLICY interest_create ON public.expressions_of_interest FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
CREATE POLICY interests_admin_read ON public.expressions_of_interest FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.get_public_individual_directory()
RETURNS TABLE (id uuid, display_name text, country text, location text, bio text, interests text[], languages text[], travel_style text, website text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.display_name, p.country, p.location, p.bio, p.interests, p.languages, p.travel_style, p.website
  FROM public.profiles p
  WHERE p.directory_published = true AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'individual')
  ORDER BY p.display_name LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.get_public_individual_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_individual_directory() TO anon, authenticated;

CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), author_id uuid NOT NULL, author_name text NOT NULL,
  organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
  kind text NOT NULL CONSTRAINT posts_kind_check CHECK (kind IN ('story','discussion','question','best_practice','lesson_learned','case_study','partnership_update','news','resource','research','policy','opinion')),
  title text NOT NULL, body text NOT NULL, country text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  moderated_by uuid, moderated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated; GRANT SELECT ON public.posts TO anon; GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY posts_public_read ON public.posts FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY posts_author_read ON public.posts FOR SELECT TO authenticated USING (author_id = auth.uid());
CREATE POLICY posts_author_create ON public.posts FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND status = 'pending' AND moderated_by IS NULL AND moderated_at IS NULL);
CREATE POLICY posts_admin ON public.posts FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.post_comments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, author_id uuid NOT NULL, author_name text NOT NULL, body text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_comments TO authenticated; GRANT SELECT ON public.post_comments TO anon; GRANT ALL ON public.post_comments TO service_role;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY comments_public_read ON public.post_comments FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY comments_author_read ON public.post_comments FOR SELECT TO authenticated USING (author_id = auth.uid());
CREATE POLICY comments_author_create ON public.post_comments FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND status = 'pending' AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved'));
CREATE POLICY comments_admin ON public.post_comments FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.post_reactions (post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, user_id uuid NOT NULL, reaction text NOT NULL DEFAULT 'appreciate' CHECK (reaction IN ('appreciate','inspired','useful')), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (post_id, user_id));
GRANT SELECT, INSERT, DELETE ON public.post_reactions TO authenticated; GRANT ALL ON public.post_reactions TO service_role;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY reactions_read ON public.post_reactions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY reactions_create ON public.post_reactions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved'));
CREATE POLICY reactions_delete ON public.post_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY reactions_admin ON public.post_reactions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), creator_id uuid NOT NULL, creator_name text NOT NULL, organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
  title text NOT NULL, description text NOT NULL, event_type text NOT NULL, country text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '', venue text NOT NULL DEFAULT '',
  online boolean NOT NULL DEFAULT false, starts_at timestamptz NOT NULL, ends_at timestamptz, external_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), featured_until date, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated; GRANT SELECT ON public.events TO anon; GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_public_read ON public.events FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY events_creator_read ON public.events FOR SELECT TO authenticated USING (creator_id = auth.uid());
CREATE POLICY events_creator_create ON public.events FOR INSERT TO authenticated WITH CHECK (creator_id = auth.uid() AND status = 'pending');
CREATE POLICY events_admin ON public.events FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.protect_paid_placement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.featured_until := NULL; ELSE NEW.featured_until := OLD.featured_until; END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.protect_paid_placement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_opportunity_placement BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.protect_paid_placement();
CREATE TRIGGER protect_event_placement BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.protect_paid_placement();

CREATE TABLE public.event_interests (event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE, user_id uuid NOT NULL, status text NOT NULL DEFAULT 'interested' CHECK (status IN ('interested','attended')), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (event_id, user_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_interests TO authenticated; GRANT ALL ON public.event_interests TO service_role;
ALTER TABLE public.event_interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_interests_own ON public.event_interests FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.status = 'approved'));
CREATE POLICY event_interests_admin ON public.event_interests FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.organisation_follows (organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE, user_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (organisation_id, user_id));
GRANT SELECT, INSERT, DELETE ON public.organisation_follows TO authenticated; GRANT ALL ON public.organisation_follows TO service_role;
ALTER TABLE public.organisation_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY follows_own ON public.organisation_follows FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.organisations o WHERE o.id = organisation_id AND o.published));
CREATE POLICY follows_admin ON public.organisation_follows FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.learning_completions (user_id uuid NOT NULL, module_slug text NOT NULL, completed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, module_slug));
GRANT SELECT, INSERT, DELETE ON public.learning_completions TO authenticated; GRANT ALL ON public.learning_completions TO service_role;
ALTER TABLE public.learning_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY learning_own ON public.learning_completions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY learning_admin ON public.learning_completions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partnership_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, counterpart_id uuid NOT NULL, title text NOT NULL, responsibilities text NOT NULL DEFAULT '', financial_arrangements text NOT NULL DEFAULT '',
  nonexclusive boolean NOT NULL DEFAULT true, voluntary boolean NOT NULL DEFAULT true, community_autonomy boolean NOT NULL DEFAULT true,
  starts_on date, ends_on date, owner_confirmed boolean NOT NULL DEFAULT false, counterpart_confirmed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','terminated')), activated_at timestamptz, terminated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE (opportunity_id, counterpart_id));
GRANT SELECT ON public.partnership_agreements TO authenticated; GRANT ALL ON public.partnership_agreements TO service_role;
ALTER TABLE public.partnership_agreements ENABLE ROW LEVEL SECURITY;
CREATE POLICY agreements_participant_read ON public.partnership_agreements FOR SELECT TO authenticated USING (auth.uid() IN (owner_id,counterpart_id));
CREATE POLICY agreements_admin ON public.partnership_agreements FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partnership_disputes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), agreement_id uuid NOT NULL REFERENCES public.partnership_agreements(id) ON DELETE CASCADE, reporter_id uuid NOT NULL,
  subject text NOT NULL, description text NOT NULL, status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','closed')), admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partnership_disputes TO authenticated; GRANT ALL ON public.partnership_disputes TO service_role;
ALTER TABLE public.partnership_disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY disputes_participant_read ON public.partnership_disputes FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)));
CREATE POLICY disputes_participant_create ON public.partnership_disputes FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid() AND status = 'open' AND EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)));
CREATE POLICY disputes_admin ON public.partnership_disputes FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.membership_plans (code text PRIMARY KEY, name text NOT NULL, audience text NOT NULL CHECK (audience IN ('individual','cbt','company')), price_cents integer NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'EUR' CHECK (currency = 'EUR'), interval text NOT NULL DEFAULT 'year' CHECK (interval = 'year'), features text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT membership_plans_cbt_always_free CHECK (audience <> 'cbt' OR price_cents = 0));
GRANT SELECT ON public.membership_plans TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.membership_plans TO authenticated; GRANT ALL ON public.membership_plans TO service_role;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_public_read ON public.membership_plans FOR SELECT TO anon,authenticated USING (active = true);
CREATE POLICY plans_admin ON public.membership_plans FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, plan_code text NOT NULL REFERENCES public.membership_plans(code),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','cancelled','expired','complimentary')), provider text NOT NULL DEFAULT '', current_period_end timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated; GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscriptions_own_read ON public.subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY subscriptions_admin ON public.subscriptions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE INDEX posts_public_created ON public.posts(status,created_at DESC);
CREATE INDEX comments_post_created ON public.post_comments(post_id,created_at);
CREATE INDEX events_public_starts ON public.events(status,starts_at);
CREATE INDEX agreements_participants ON public.partnership_agreements(owner_id,counterpart_id);
CREATE INDEX disputes_status ON public.partnership_disputes(status,created_at DESC);

CREATE OR REPLACE FUNCTION public.get_public_post_reaction_counts()
RETURNS TABLE (post_id uuid, reaction_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.post_id, count(*)::bigint FROM public.post_reactions r JOIN public.posts p ON p.id = r.post_id WHERE p.status = 'approved' GROUP BY r.post_id;
$$;
REVOKE ALL ON FUNCTION public.get_public_post_reaction_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_post_reaction_counts() TO anon, authenticated;


CREATE OR REPLACE FUNCTION public.respond_to_partnership_interest(_opportunity_id uuid, _counterpart_id uuid, _status text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _title text; _agreement_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _status NOT IN ('accepted','declined') THEN RAISE EXCEPTION 'Invalid response'; END IF;
  SELECT o.title INTO _title FROM public.opportunities o WHERE o.id = _opportunity_id AND o.owner_id = auth.uid();
  IF _title IS NULL THEN RAISE EXCEPTION 'Only the opportunity owner can respond'; END IF;
  UPDATE public.expressions_of_interest e SET status = _status, responded_at = now() WHERE e.opportunity_id = _opportunity_id AND e.user_id = _counterpart_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Expression of interest not found'; END IF;
  IF _status = 'accepted' THEN
    INSERT INTO public.partnership_agreements (opportunity_id,owner_id,counterpart_id,title) VALUES (_opportunity_id,auth.uid(),_counterpart_id,_title)
    ON CONFLICT (opportunity_id,counterpart_id) DO UPDATE SET updated_at = now() RETURNING id INTO _agreement_id;
  END IF;
  RETURN _agreement_id;
END; $$;

CREATE OR REPLACE FUNCTION public.save_partnership_agreement(_id uuid, _responsibilities text, _financial_arrangements text, _starts_on date, _ends_on date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF length(trim(_responsibilities)) < 20 OR length(trim(_financial_arrangements)) < 10 THEN RAISE EXCEPTION 'Document responsibilities and financial arrangements before confirmation'; END IF;
  IF _starts_on IS NOT NULL AND _ends_on IS NOT NULL AND _ends_on < _starts_on THEN RAISE EXCEPTION 'End date must not be before the start date'; END IF;
  UPDATE public.partnership_agreements a SET responsibilities = trim(_responsibilities), financial_arrangements = trim(_financial_arrangements),
      starts_on = _starts_on, ends_on = _ends_on, owner_confirmed = false, counterpart_confirmed = false, updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND auth.uid() IN (a.owner_id,a.counterpart_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Agreement is unavailable or no longer editable'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.confirm_partnership_agreement(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements a
  SET owner_confirmed = CASE WHEN auth.uid() = a.owner_id THEN true ELSE a.owner_confirmed END,
      counterpart_confirmed = CASE WHEN auth.uid() = a.counterpart_id THEN true ELSE a.counterpart_confirmed END, updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND auth.uid() IN (a.owner_id,a.counterpart_id) AND length(a.responsibilities) >= 20 AND length(a.financial_arrangements) >= 10;
  IF NOT FOUND THEN RAISE EXCEPTION 'Complete the agreement terms before confirming'; END IF;
  UPDATE public.partnership_agreements a SET status = 'active', activated_at = now(), updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND a.owner_confirmed AND a.counterpart_confirmed;
END; $$;

CREATE OR REPLACE FUNCTION public.terminate_partnership_agreement(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements a SET status = 'terminated', terminated_at = now(), updated_at = now()
  WHERE a.id = _id AND a.status = 'active' AND auth.uid() IN (a.owner_id,a.counterpart_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Active agreement not found'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.set_organisation_follow(_organisation_id uuid, _follow boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _follow THEN
    IF NOT EXISTS (SELECT 1 FROM public.organisations o WHERE o.id = _organisation_id AND o.published) THEN RAISE EXCEPTION 'Published organisation not found'; END IF;
    INSERT INTO public.organisation_follows (organisation_id,user_id) VALUES (_organisation_id,auth.uid()) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.organisation_follows WHERE organisation_id = _organisation_id AND user_id = auth.uid();
  END IF;
END; $$;

CREATE TABLE public.commercial_enquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CONSTRAINT commercial_enquiries_kind_check CHECK (kind IN ('membership','premium_listing','featured_opportunity','event_promotion','sponsorship','training')),
 contact_name text NOT NULL CHECK (char_length(contact_name) BETWEEN 2 AND 120), contact_email text NOT NULL CHECK (char_length(contact_email) BETWEEN 3 AND 254),
 organisation text NOT NULL DEFAULT '' CHECK (char_length(organisation) <= 200), details text NOT NULL CHECK (char_length(details) BETWEEN 20 AND 3000),
 status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','closed')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.commercial_enquiries TO authenticated; GRANT UPDATE (status) ON public.commercial_enquiries TO authenticated; GRANT ALL ON public.commercial_enquiries TO service_role;
ALTER TABLE public.commercial_enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY enquiry_private_read ON public.commercial_enquiries FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY enquiry_owner_insert ON public.commercial_enquiries FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'new' AND NOT public.has_role((SELECT auth.uid()), 'cbt'));
CREATE POLICY enquiry_admin_update ON public.commercial_enquiries FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX commercial_enquiries_user_idx ON public.commercial_enquiries(user_id);
CREATE INDEX commercial_enquiries_created_idx ON public.commercial_enquiries(created_at DESC);

CREATE TABLE public.partnership_assessments (agreement_id uuid NOT NULL REFERENCES public.partnership_agreements(id) ON DELETE CASCADE, assessor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scores jsonb NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (agreement_id, assessor_id));
GRANT SELECT ON public.partnership_assessments TO authenticated; GRANT ALL ON public.partnership_assessments TO service_role;
ALTER TABLE public.partnership_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY partnership_assessments_participant_read ON public.partnership_assessments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.certification_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  applicant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, track text NOT NULL CHECK (track IN ('cbt','partner')),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','certified','rejected','expired')),
  classification_scores jsonb NOT NULL DEFAULT '{}', rating_scores jsonb NOT NULL DEFAULT '{}', principle_scores jsonb NOT NULL DEFAULT '{}', partner_scores jsonb NOT NULL DEFAULT '{}',
  partner_mechanisms jsonb NOT NULL DEFAULT '[]'::jsonb, evidence_notes text NOT NULL,
  classification_percent numeric(5,2) NOT NULL DEFAULT 0, rating_percent numeric(5,2) NOT NULL DEFAULT 0, overall_percent numeric(5,2) NOT NULL DEFAULT 0,
  certification_level text NOT NULL DEFAULT '', eligible boolean NOT NULL DEFAULT false, review_notes text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES public.profiles(id), validity_years integer CHECK (validity_years BETWEEN 1 AND 3),
  submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, valid_until date, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.certification_applications TO authenticated; GRANT ALL ON public.certification_applications TO service_role;
ALTER TABLE public.certification_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY certification_applications_owner_read ON public.certification_applications FOR SELECT TO authenticated USING (applicant_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.valid_gcbtas_score_map(_scores jsonb, _keys text[])
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE _key text; _value numeric;
BEGIN
  IF jsonb_typeof(_scores) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(_scores)) <> cardinality(_keys) THEN RETURN false; END IF;
  FOREACH _key IN ARRAY _keys LOOP
    IF NOT (_scores ? _key) OR jsonb_typeof(_scores -> _key) <> 'number' THEN RETURN false; END IF;
    _value := (_scores ->> _key)::numeric;
    IF _value < 1 OR _value > 5 OR _value <> floor(_value) THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION public.calculate_cbt_certification(_classification jsonb, _rating jsonb, _principles jsonb)
RETURNS TABLE (classification_percent numeric, rating_percent numeric, overall_percent numeric, certification_level text, eligible boolean, critical_failures text[])
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE _critical text[] := ARRAY['P1','P2','P3','P4','P5','P7','P10','P13','P18','P20','P21','P22','P25']; _failures text[];
BEGIN
  SELECT round(avg(value::numeric) * 20,2) INTO classification_percent FROM jsonb_each_text(_classification);
  SELECT round(avg(value::numeric) * 20,2) INTO rating_percent FROM jsonb_each_text(_rating);
  overall_percent := round(classification_percent * 0.7 + rating_percent * 0.3,2);
  SELECT coalesce(array_agg(key ORDER BY key),'{}') INTO _failures FROM jsonb_each_text(_principles) WHERE key = ANY(_critical) AND value::numeric < 3;
  critical_failures := _failures;
  eligible := overall_percent >= 50 AND classification_percent >= 50 AND rating_percent >= 50 AND cardinality(_failures) = 0;
  certification_level := CASE WHEN NOT eligible THEN 'Not eligible' WHEN overall_percent <= 60 THEN 'Basic CBT' WHEN overall_percent <= 75 THEN 'Emerging CBT'
    WHEN overall_percent <= 85 THEN 'Strong CBT' WHEN overall_percent <= 95 THEN 'Advanced CBT' ELSE 'Flagship CBT' END;
  RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.assess_partnership(_agreement_id uuid, _scores jsonb, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = _agreement_id AND a.status = 'active' AND auth.uid() IN (a.owner_id,a.counterpart_id)) THEN
    RAISE EXCEPTION 'Only participants can assess an active partnership'; END IF;
  IF NOT public.valid_gcbtas_score_map(_scores,ARRAY['authority','transparency','benefits','inclusion','culture','environment']) THEN RAISE EXCEPTION 'Score all six partnership dimensions from 1 to 5'; END IF;
  IF length(trim(_reason)) < 10 OR length(trim(_reason)) > 500 THEN RAISE EXCEPTION 'Provide a short assessment reason'; END IF;
  INSERT INTO public.partnership_assessments (agreement_id,assessor_id,scores,reason) VALUES (_agreement_id,auth.uid(),_scores,trim(_reason))
  ON CONFLICT (agreement_id,assessor_id) DO UPDATE SET scores = EXCLUDED.scores, reason = EXCLUDED.reason, updated_at = now();
END; $$;

CREATE OR REPLACE FUNCTION public.submit_certification_application(_organisation_id uuid,_track text,_classification jsonb,_rating jsonb,_principles jsonb,_partner jsonb,_evidence_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _kind text; _result record; _id uuid; _overall numeric; _level text; _eligible boolean; _authority numeric;
  _cs text[] := ARRAY['CS01','CS02','CS03','CS04','CS05','CS06','CS07','CS08','CS09','CS10','CS11','CS12','CS13','CS14','CS15','CS16','CS17','CS18','CS19','CS20','CS21'];
  _rd text[] := ARRAY['RD01','RD02','RD03','RD04','RD05','RD06','RD07','RD08','RD09','RD10','RD11','RD12','RD13','RD14','RD15','RD16','RD17','RD18','RD19','RD20','RD21','RD22','RD23','RD24','RD25','RD26','RD27','RD28','RD29','RD30','RD31','RD32','RD33','RD34','RD35','RD36','RD37','RD38','RD39','RD40','RD41','RD42','RD43','RD44','RD45','RD46','RD47','RD48','RD49','RD50'];
  _p text[] := ARRAY['P1','P2','P3','P4','P5','P6','P7','P8','P9','P10','P11','P12','P13','P14','P15','P16','P17','P18','P19','P20','P21','P22','P23','P24','P25'];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT kind INTO _kind FROM public.organisations WHERE id = _organisation_id AND owner_id = auth.uid();
  IF _kind IS NULL OR (_track = 'cbt' AND _kind <> 'cbt') OR (_track = 'partner' AND _kind <> 'company') THEN RAISE EXCEPTION 'Select an eligible organisation you own'; END IF;
  IF length(trim(_evidence_notes)) < 20 OR length(trim(_evidence_notes)) > 6000 THEN RAISE EXCEPTION 'Describe the supporting evidence'; END IF;
  IF _track = 'cbt' THEN
    IF NOT public.valid_gcbtas_score_map(_classification,_cs) OR NOT public.valid_gcbtas_score_map(_rating,_rd) OR NOT public.valid_gcbtas_score_map(_principles,_p) THEN
      RAISE EXCEPTION 'Complete all 21 classification, 50 rating and 25 principle scores'; END IF;
    SELECT * INTO _result FROM public.calculate_cbt_certification(_classification,_rating,_principles);
    INSERT INTO public.certification_applications (organisation_id,applicant_id,track,classification_scores,rating_scores,principle_scores,evidence_notes,classification_percent,rating_percent,overall_percent,certification_level,eligible)
    VALUES (_organisation_id,auth.uid(),'cbt',_classification,_rating,_principles,trim(_evidence_notes),_result.classification_percent,_result.rating_percent,_result.overall_percent,_result.certification_level,_result.eligible) RETURNING id INTO _id;
  ELSIF _track = 'partner' THEN
    IF NOT public.valid_gcbtas_score_map(_partner,ARRAY['authority','transparency','benefits','inclusion','culture','environment']) THEN RAISE EXCEPTION 'Complete all six partner recognition scores'; END IF;
    SELECT round(avg(value::numeric) * 20,2) INTO _overall FROM jsonb_each_text(_partner);
    _authority := (_partner ->> 'authority')::numeric;
    _eligible := _overall >= 50 AND _authority >= 3;
    _level := CASE WHEN NOT _eligible THEN 'Not eligible' WHEN _overall < 75 THEN 'Developing CBT Partner' WHEN _overall < 90 THEN 'Strong CBT Partner' ELSE 'Leading CBT Partner' END;
    INSERT INTO public.certification_applications (organisation_id,applicant_id,track,partner_scores,evidence_notes,overall_percent,certification_level,eligible)
    VALUES (_organisation_id,auth.uid(),'partner',_partner,trim(_evidence_notes),_overall,_level,_eligible) RETURNING id INTO _id;
  ELSE RAISE EXCEPTION 'Invalid certification track'; END IF;
  RETURN _id;
END; $$;

CREATE OR REPLACE FUNCTION public.submit_partner_mechanism_certification(_organisation_id uuid, _mechanisms jsonb, _evidence_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _keys text[] := ARRAY['authority','transparency','benefits','inclusion','culture','environment'];
  _item jsonb; _kind text; _id uuid; _overall numeric; _min_authority numeric; _eligible boolean; _level text;
  _custom int := 0; _names text[] := '{}'; _name text; _dims jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT kind INTO _kind FROM public.organisations WHERE id = _organisation_id AND owner_id = auth.uid();
  IF _kind IS DISTINCT FROM 'company' THEN RAISE EXCEPTION 'Select a tourism company you own'; END IF;
  IF length(trim(coalesce(_evidence_notes, ''))) NOT BETWEEN 20 AND 6000 THEN RAISE EXCEPTION 'Describe the supporting evidence'; END IF;
  IF jsonb_typeof(_mechanisms) IS DISTINCT FROM 'array' OR jsonb_array_length(_mechanisms) NOT BETWEEN 1 AND 25 THEN RAISE EXCEPTION 'Assess at least one partnership mechanism'; END IF;
  FOR _item IN SELECT value FROM jsonb_array_elements(_mechanisms) LOOP
    _name := lower(trim(coalesce(_item ->> 'name', '')));
    IF length(_name) NOT BETWEEN 3 AND 80 OR _name = ANY(_names) THEN RAISE EXCEPTION 'Each mechanism needs a unique name'; END IF;
    _names := _names || _name;
    IF NOT public.valid_gcbtas_score_map(_item -> 'scores', _keys) THEN RAISE EXCEPTION 'Score every mechanism on all six GCBTAS dimensions'; END IF;
    IF coalesce((_item ->> 'custom')::boolean, false) THEN
      _custom := _custom + 1;
      IF length(trim(coalesce(_item ->> 'explanation', ''))) NOT BETWEEN 20 AND 600 OR jsonb_typeof(_item -> 'principles') IS DISTINCT FROM 'array' OR jsonb_array_length(_item -> 'principles') < 1 THEN
        RAISE EXCEPTION 'Explain each other mechanism and link it to at least one GCBTAS principle'; END IF;
    END IF;
  END LOOP;
  IF _custom > 10 THEN RAISE EXCEPTION 'Add at most 10 other mechanisms'; END IF;
  SELECT jsonb_object_agg(k, v) INTO _dims FROM (SELECT k, round(avg((m -> 'scores' ->> k)::numeric), 2) AS v FROM jsonb_array_elements(_mechanisms) m CROSS JOIN unnest(_keys) k GROUP BY k) s;
  SELECT round(avg((m -> 'scores' ->> k)::numeric) * 20, 2) INTO _overall FROM jsonb_array_elements(_mechanisms) m CROSS JOIN unnest(_keys) k;
  SELECT min((m -> 'scores' ->> 'authority')::numeric) INTO _min_authority FROM jsonb_array_elements(_mechanisms) m;
  _eligible := _overall >= 50 AND _min_authority >= 3;
  _level := CASE WHEN NOT _eligible THEN 'Not eligible' WHEN _overall < 75 THEN 'Developing CBT Partner' WHEN _overall < 90 THEN 'Strong CBT Partner' ELSE 'Leading CBT Partner' END;
  INSERT INTO public.certification_applications (organisation_id, applicant_id, track, partner_scores, partner_mechanisms, evidence_notes, overall_percent, certification_level, eligible)
  VALUES (_organisation_id, auth.uid(), 'partner', _dims, _mechanisms, trim(_evidence_notes), _overall, _level, _eligible) RETURNING id INTO _id;
  RETURN _id;
END $function$;

CREATE OR REPLACE FUNCTION public.review_certification_application(_id uuid,_status text,_notes text,_validity_years integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF _status NOT IN ('certified','rejected') OR length(trim(_notes)) < 10 THEN RAISE EXCEPTION 'Provide a valid decision and review notes'; END IF;
  IF _status = 'certified' AND (_validity_years IS NULL OR _validity_years NOT BETWEEN 1 AND 3) THEN RAISE EXCEPTION 'Choose a validity period from 1 to 3 years'; END IF;
  UPDATE public.certification_applications SET status = _status, review_notes = trim(_notes), reviewed_by = auth.uid(), reviewed_at = now(),
    validity_years = CASE WHEN _status = 'certified' THEN _validity_years ELSE NULL END,
    valid_until = CASE WHEN _status = 'certified' THEN current_date + make_interval(years => _validity_years) ELSE NULL END
  WHERE id = _id AND status = 'submitted' AND (_status = 'rejected' OR eligible = true);
  IF NOT FOUND THEN RAISE EXCEPTION 'Application is unavailable or does not meet certification gates'; END IF;
END; $$;

CREATE FUNCTION public.get_public_organisation_directory_v2()
 RETURNS TABLE(id uuid, name text, country text, location text, category text, description text, website text, ownership text, kind text, services text[], languages text[], partnership_goals text, community_name text, capacity text, company_size text, markets text[], verification_status text, verified_at timestamp with time zone, ownership_model text, gcbtas_tier text, community_ownership_percent integer, decision_authority text, benefit_sharing text, consent_process text, cultural_safeguards text, environmental_practices text, partner_commitment text, local_procurement text, fair_employment text, certification_track text, certification_level text, certification_score numeric, certification_valid_until date, premium_listing boolean)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT o.id,o.name,o.country,o.location,o.category,o.description,o.website,o.ownership,o.kind,o.services,o.languages,
    o.partnership_goals,o.community_name,o.capacity,o.company_size,o.markets,o.verification_status,o.verified_at,
    o.ownership_model,o.gcbtas_tier,o.community_ownership_percent,o.decision_authority,o.benefit_sharing,o.consent_process,
    o.cultural_safeguards,o.environmental_practices,o.partner_commitment,o.local_procurement,o.fair_employment,
    c.track,c.certification_level,c.overall_percent,c.valid_until,
    (o.kind = 'company' AND o.premium_until IS NOT NULL AND o.premium_until >= current_date)
  FROM public.organisations o
  LEFT JOIN LATERAL (SELECT a.track,a.certification_level,a.overall_percent,a.valid_until FROM public.certification_applications a
    WHERE a.organisation_id = o.id AND a.status = 'certified' AND a.valid_until >= current_date ORDER BY a.reviewed_at DESC LIMIT 1) c ON true
  WHERE o.published = true ORDER BY o.name LIMIT 500;
$function$;

CREATE TABLE public.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('access','correction','deletion','objection','withdraw_consent','marketing_opt_out','complaint','other')),
  details text NOT NULL CHECK (char_length(details) BETWEEN 10 AND 3000), status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','completed','declined')),
  response text NOT NULL DEFAULT '' CHECK (char_length(response) <= 3000), created_at timestamptz NOT NULL DEFAULT now(), responded_at timestamptz);
GRANT SELECT, INSERT, UPDATE ON public.privacy_requests TO authenticated; GRANT ALL ON public.privacy_requests TO service_role;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_requests_own_read ON public.privacy_requests FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY privacy_requests_own_insert ON public.privacy_requests FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'new' AND response = '' AND responded_at IS NULL);
CREATE POLICY privacy_requests_admin_update ON public.privacy_requests FOR UPDATE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.delete_my_account_data()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements SET status = 'terminated', terminated_at = coalesce(terminated_at, now()), updated_at = now() WHERE counterpart_id = uid AND status <> 'terminated';
  DELETE FROM public.partnership_disputes WHERE reporter_id = uid;
  DELETE FROM public.post_reactions WHERE user_id = uid;
  DELETE FROM public.post_comments WHERE author_id = uid;
  DELETE FROM public.posts WHERE author_id = uid;
  DELETE FROM public.event_interests WHERE user_id = uid;
  DELETE FROM public.events WHERE creator_id = uid;
  DELETE FROM public.organisation_follows WHERE user_id = uid;
  DELETE FROM public.learning_completions WHERE user_id = uid;
  DELETE FROM public.newsletter_preferences WHERE user_id = uid;
  DELETE FROM public.subscriptions WHERE user_id = uid;
  UPDATE public.certification_applications SET reviewed_by = NULL WHERE reviewed_by = uid;
  DELETE FROM public.profiles WHERE id = uid;
  -- Leaving the network also removes the partnership membership role (admin and other roles stay).
  DELETE FROM public.user_roles WHERE user_id = uid AND role::text IN ('individual','cbt','company');
END $function$;

REVOKE ALL ON FUNCTION public.respond_to_partnership_interest(uuid,uuid,text), public.save_partnership_agreement(uuid,text,text,date,date), public.confirm_partnership_agreement(uuid), public.terminate_partnership_agreement(uuid), public.set_organisation_follow(uuid,boolean), public.assess_partnership(uuid,jsonb,text), public.submit_certification_application(uuid,text,jsonb,jsonb,jsonb,jsonb,text), public.review_certification_application(uuid,text,text,integer), public.submit_partner_mechanism_certification(uuid,jsonb,text), public.delete_my_account_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_partnership_interest(uuid,uuid,text), public.save_partnership_agreement(uuid,text,text,date,date), public.confirm_partnership_agreement(uuid), public.terminate_partnership_agreement(uuid), public.set_organisation_follow(uuid,boolean), public.assess_partnership(uuid,jsonb,text), public.submit_certification_application(uuid,text,jsonb,jsonb,jsonb,jsonb,text), public.review_certification_application(uuid,text,text,integer), public.submit_partner_mechanism_certification(uuid,jsonb,text), public.delete_my_account_data() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.valid_gcbtas_score_map(jsonb,text[]), public.calculate_cbt_certification(jsonb,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valid_gcbtas_score_map(jsonb,text[]), public.calculate_cbt_certification(jsonb,jsonb,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.get_public_organisation_directory_v2() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_organisation_directory_v2() TO anon, authenticated, service_role;DROP POLICY IF EXISTS "settings readable" ON public.ad_settings;
REVOKE SELECT ON public.ad_settings FROM anon;
CREATE POLICY "admin reads settings" ON public.ad_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS opportunities_public ON public.opportunities;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.organisations o WHERE o.owner_id = opportunities.owner_id AND o.published));
GRANT SELECT ON public.organisations TO anon;
CREATE POLICY organisations_published_owner_check ON public.organisations FOR SELECT TO anon, authenticated USING (published);




DROP POLICY IF EXISTS organisations_published_owner_check ON public.organisations;
REVOKE SELECT ON public.organisations FROM anon;
CREATE OR REPLACE FUNCTION public.owner_has_published_org(_owner uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organisations WHERE owner_id = _owner AND published)
$$;
DROP POLICY IF EXISTS opportunities_public ON public.opportunities;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon, authenticated
  USING (public.owner_has_published_org(owner_id));UPDATE public.ad_packages SET monthly_cents=1500, annual_cents=15000, weekly_cents=600, cpc_cents=15 WHERE slug='stamp';
UPDATE public.ad_packages SET monthly_cents=3500, annual_cents=35000, weekly_cents=1200, cpc_cents=25 WHERE slug='postcard';
UPDATE public.ad_packages SET monthly_cents=7500, annual_cents=75000, weekly_cents=2500, cpc_cents=40 WHERE slug='spotlight';
UPDATE public.ad_packages SET monthly_cents=19000, annual_cents=190000, weekly_cents=6000, cpc_cents=75 WHERE slug='takeover';
CREATE OR REPLACE FUNCTION public.ad_price_cents(p_package uuid, p_model billing_model, p_weeks integer DEFAULT 4, p_clicks integer DEFAULT 0)
RETURNS integer LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT greatest(1500, CASE p_model
    WHEN 'monthly' THEN monthly_cents
    WHEN 'annual' THEN annual_cents
    WHEN 'campaign' THEN weekly_cents * greatest(1, least(52, p_weeks))
    WHEN 'cpc' THEN cpc_cents * greatest(0, p_clicks)
  END) FROM public.ad_packages WHERE id = p_package
$$;-- Stop free ad activation: test payments are now off by default, and even when an
-- admin switches them on, only admins can use them (for trying the flow end to end).
-- Real advertisers will pay through a payment provider once one is connected.
ALTER TABLE public.ad_settings ALTER COLUMN test_payments_enabled SET DEFAULT false;
UPDATE public.ad_settings SET test_payments_enabled = false WHERE id = 1;
CREATE OR REPLACE FUNCTION public.checkout_campaign(p_campaign uuid, p_kind text DEFAULT 'initial', p_clicks int DEFAULT 0)
RETURNS public.ad_payments LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.campaigns; pl public.ad_placements; s public.ad_settings; amt int; live_count int;
  base timestamptz; new_end timestamptz; pay public.ad_payments;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id = p_campaign FOR UPDATE;
  IF c.id IS NULL OR c.user_id <> auth.uid() THEN RAISE EXCEPTION 'Campaign not found'; END IF;
  IF c.status IN ('suspended','cancelled') THEN RAISE EXCEPTION 'This campaign cannot be paid for'; END IF;
  SELECT * INTO s FROM public.ad_settings WHERE id = 1;
  IF NOT s.test_payments_enabled THEN RAISE EXCEPTION 'Online payment is not available yet. Please contact TravelogueX to book this ad.'; END IF;
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Test payments are for administrators only'; END IF;
  IF p_kind NOT IN ('initial','renewal','topup') THEN RAISE EXCEPTION 'Unknown payment type'; END IF;
  IF c.billing_model = 'cpc' AND p_clicks < 100 THEN RAISE EXCEPTION 'Pay-per-click needs at least 100 clicks'; END IF;
  SELECT * INTO pl FROM public.ad_placements WHERE key = c.placement_key;
  IF NOT (c.status = 'active' AND c.ends_at > now()) THEN
    SELECT count(*) INTO live_count FROM public.campaigns
      WHERE placement_key = c.placement_key AND status = 'active' AND ends_at > now() AND id <> c.id;
    IF live_count >= pl.max_slots THEN RAISE EXCEPTION 'This placement is fully booked right now; choose another placement'; END IF;
  END IF;
  amt := public.ad_price_cents(c.package_id, c.billing_model, c.weeks, p_clicks);
  base := CASE WHEN c.ends_at IS NOT NULL AND c.ends_at > now() THEN c.ends_at ELSE now() END;
  new_end := CASE c.billing_model
    WHEN 'monthly' THEN base + interval '1 month'
    WHEN 'annual' THEN base + interval '1 year'
    WHEN 'campaign' THEN base + make_interval(weeks => c.weeks)
    WHEN 'cpc' THEN greatest(base, now() + interval '1 year') END;
  PERFORM set_config('ads.trusted','on', true);
  UPDATE public.campaigns SET status = 'active',
    starts_at = coalesce(CASE WHEN c.ends_at > now() THEN c.starts_at END, now()),
    ends_at = new_end,
    click_budget = CASE WHEN c.billing_model = 'cpc' THEN click_budget + p_clicks ELSE click_budget END
    WHERE id = c.id;
  INSERT INTO public.ad_payments(user_id, campaign_id, amount_cents, currency, billing_model, kind, description, status, provider, period_start, period_end)
    VALUES (c.user_id, c.id, amt, s.currency, c.billing_model, p_kind,
      c.title || ' · ' || c.billing_model || CASE WHEN c.billing_model='cpc' THEN ' · ' || p_clicks || ' clicks' ELSE '' END,
      'succeeded', 'test', base, new_end)
    RETURNING * INTO pay;
  RETURN pay;
END $$;

-- Join the partnerships network as the signed-in TravelogueX member.
CREATE OR REPLACE FUNCTION public.join_partnerships(member_type text, consent jsonb, display_name text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF member_type NOT IN ('individual','cbt','company') THEN RAISE EXCEPTION 'Invalid membership'; END IF;
  IF coalesce(consent->>'adult','') <> 'true' OR coalesce(consent->>'privacy','') <> 'true' THEN
    RAISE EXCEPTION 'Please confirm you are 18 or older and have read the privacy notice';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role::text IN ('individual','cbt','company')) THEN
    RAISE EXCEPTION 'You are already a member of the partnerships network';
  END IF;
  INSERT INTO public.profiles(id, display_name, privacy_version, privacy_accepted_at, adult_confirmed, marketing_consent_at)
  VALUES (uid, left(coalesce(display_name, ''), 120), left(coalesce(consent->>'version', ''), 40), now(), true,
    CASE WHEN consent->>'marketing' = 'true' THEN now() ELSE NULL END)
  ON CONFLICT (id) DO UPDATE SET privacy_version = excluded.privacy_version, privacy_accepted_at = now(),
    adult_confirmed = true, marketing_consent_at = excluded.marketing_consent_at,
    display_name = CASE WHEN public.profiles.display_name = '' THEN excluded.display_name ELSE public.profiles.display_name END;
  INSERT INTO public.user_roles(user_id, role) VALUES (uid, member_type::public.app_role);
  IF consent->>'marketing' = 'true' THEN
    INSERT INTO public.newsletter_preferences(user_id, frequency) VALUES (uid, 'monthly') ON CONFLICT DO NOTHING;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.join_partnerships(text, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_partnerships(text, jsonb, text) TO authenticated, service_role;

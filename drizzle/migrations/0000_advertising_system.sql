
CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TYPE public.campaign_status AS ENUM ('pending_payment','active','paused','suspended','payment_failed','cancelled');
CREATE TYPE public.billing_model AS ENUM ('monthly','annual','campaign','cpc');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE POLICY "own roles readable" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.grant_first_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_first_admin AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_first_admin();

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
CREATE POLICY "ad media public read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'ad-media');
CREATE POLICY "ad media own upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ad-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "ad media own update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'ad-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "ad media own delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ad-media' AND (storage.foldername(name))[1] = auth.uid()::text);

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

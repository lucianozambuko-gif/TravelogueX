-- Advertising: members buy labelled ads on TravelogueX. TravelogueX's own product,
-- paid through PayFast in rand like the plans. The path of an ad:
--   draft -> review (our team checks it) -> approved -> paid -> active -> ended
-- Prices, order amounts and dates are worked out here, never in the browser, and
-- only the payment functions (service role) or an admin can switch an ad on.
-- Needs 20261226120000_trip_sharing.sql first.

CREATE TABLE public.ad_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  sales_open boolean NOT NULL DEFAULT true,
  min_order_cents int NOT NULL DEFAULT 29900 CHECK (min_order_cents >= 500)
);
INSERT INTO public.ad_settings DEFAULT VALUES;

-- One package per ad format: where it shows, how many can run at once, and its prices in cents (ZAR).
CREATE TABLE public.ad_packages (
  slug text PRIMARY KEY CHECK (slug IN ('stamp', 'postcard', 'spotlight', 'takeover')),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sections text[] NOT NULL,
  max_slots int NOT NULL CHECK (max_slots BETWEEN 0 AND 20),
  monthly_cents int NOT NULL CHECK (monthly_cents > 0),
  annual_cents int NOT NULL CHECK (annual_cents > 0),
  weekly_cents int NOT NULL CHECK (weekly_cents > 0),
  click_cents int NOT NULL CHECK (click_cents > 0),
  active boolean NOT NULL DEFAULT true,
  sort int NOT NULL DEFAULT 0
);
INSERT INTO public.ad_packages (slug, name, description, sections, max_slots, monthly_cents, annual_cents, weekly_cents, click_cents, sort) VALUES
  ('stamp', 'Passport Stamp', 'Your logo as a collectible stamp in the partner strip. A tap opens your postcard.',
    ARRAY['home','search','community-tourism','accommodation','articles','discover'], 6, 29900, 299000, 11900, 300, 1),
  ('postcard', 'Travel Postcard', 'A photo card with your headline, text and button, next to matching trips, stays and articles.',
    ARRAY['search','community-tourism','article'], 4, 69900, 699000, 23900, 500, 2),
  ('spotlight', 'Spotlight Journey', 'A slim banner across the page that opens into a full showcase.',
    ARRAY['home','articles','trip'], 2, 149900, 1499000, 49900, 800, 3),
  ('takeover', 'Destination Takeover', 'One large photo section for a single partner. Only one runs at a time.',
    ARRAY['community-tourism','discover'], 1, 379900, 3799000, 119900, 1500, 4);

CREATE TABLE public.ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  package_slug text NOT NULL REFERENCES public.ad_packages(slug),
  company_name text NOT NULL CHECK (length(company_name) <= 80),
  title text NOT NULL CHECK (length(title) <= 80),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 240),
  cta_label text NOT NULL DEFAULT 'Discover' CHECK (length(cta_label) <= 24),
  link_url text NOT NULL CHECK (length(link_url) <= 500),
  destination text NOT NULL DEFAULT '' CHECK (length(destination) <= 80),
  country text NOT NULL DEFAULT '' CHECK (length(country) <= 80),
  image_path text,
  logo_path text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','changes','approved','active','paused','stopped','cancelled')),
  review_note text NOT NULL DEFAULT '',
  -- New wording or pictures for an ad that is already running, waiting for our check.
  pending jsonb,
  billing_model text CHECK (billing_model IN ('monthly','annual','campaign','clicks')),
  starts_at timestamptz,
  ends_at timestamptz,
  click_budget int NOT NULL DEFAULT 0,
  clicks_used int NOT NULL DEFAULT 0,
  views int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  ending_notice_for timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  reviewed_at timestamptz
);
CREATE INDEX ads_member_idx ON public.ads (member_id, created_at DESC);
CREATE INDEX ads_live_idx ON public.ads (package_slug, status, ends_at);

CREATE TABLE public.ad_orders (
  payment_id uuid PRIMARY KEY,
  order_number bigint GENERATED ALWAYS AS IDENTITY,
  ad_id uuid NOT NULL REFERENCES public.ads(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  billing_model text NOT NULL CHECK (billing_model IN ('monthly','annual','campaign','clicks')),
  weeks int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  amount_cents int NOT NULL CHECK (amount_cents > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid')),
  provider text NOT NULL DEFAULT 'payfast' CHECK (provider IN ('payfast','manual')),
  reference text NOT NULL DEFAULT '',
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX ad_orders_ad_idx ON public.ad_orders (ad_id, created_at DESC);
CREATE INDEX ad_orders_member_idx ON public.ad_orders (member_id);

CREATE TABLE public.ad_daily_stats (
  ad_id uuid NOT NULL REFERENCES public.ads(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT current_date,
  views int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  PRIMARY KEY (ad_id, day)
);

ALTER TABLE public.ad_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_daily_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ad_settings, public.ad_packages, public.ads, public.ad_orders, public.ad_daily_stats FROM anon, authenticated;
GRANT SELECT ON public.ad_settings, public.ad_packages TO anon, authenticated;
GRANT UPDATE (sales_open, min_order_cents) ON public.ad_settings TO authenticated;
GRANT UPDATE (description, max_slots, monthly_cents, annual_cents, weekly_cents, click_cents, active) ON public.ad_packages TO authenticated;
GRANT SELECT ON public.ads, public.ad_orders, public.ad_daily_stats TO authenticated;
CREATE POLICY "Ad settings are public" ON public.ad_settings FOR SELECT USING (true);
CREATE POLICY "Admins change ad settings" ON public.ad_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Ad packages are public" ON public.ad_packages FOR SELECT USING (true);
CREATE POLICY "Admins change ad packages" ON public.ad_packages FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own ads" ON public.ads FOR SELECT TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own ad orders" ON public.ad_orders FOR SELECT TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own ad statistics" ON public.ad_daily_stats FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ads a WHERE a.id = ad_id));

-- Pictures can be added but never replaced or deleted by members: an approved ad
-- must keep the exact picture our team checked.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ad-media', 'ad-media', true, 3145728, ARRAY['image/jpeg', 'image/png']);
CREATE POLICY "Members upload ad pictures" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ad-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- slots and prices

-- An ad that has been paid for and hasn't run out. It keeps its slot while paused.
CREATE OR REPLACE FUNCTION public.ad_is_running(a public.ads) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT a.status IN ('active', 'paused') AND a.ends_at > now() AND (a.billing_model <> 'clicks' OR a.clicks_used < a.click_budget)
$$;

CREATE OR REPLACE FUNCTION public.ad_slots() RETURNS TABLE (slug text, max_slots int, taken int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.max_slots, (SELECT count(*)::int FROM public.ads a WHERE a.package_slug = p.slug AND public.ad_is_running(a))
  FROM public.ad_packages p
$$;

CREATE OR REPLACE FUNCTION public.ad_price_cents(_package text, _model text, _weeks int, _clicks int) RETURNS int
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT greatest(s.min_order_cents, CASE _model
    WHEN 'monthly' THEN p.monthly_cents
    WHEN 'annual' THEN p.annual_cents
    WHEN 'campaign' THEN p.weekly_cents * _weeks
    WHEN 'clicks' THEN p.click_cents * _clicks END)
  FROM public.ad_packages p, public.ad_settings s WHERE p.slug = _package
$$;

-- ---------------------------------------------------------------- making an ad

CREATE OR REPLACE FUNCTION public.save_ad(_id uuid, _package text, _content jsonb, _submit boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _me uuid := public.current_member_id();
  a public.ads;
  _company text := btrim(coalesce(_content ->> 'company_name', ''));
  _title text := btrim(coalesce(_content ->> 'title', ''));
  _body text := btrim(coalesce(_content ->> 'body', ''));
  _cta text := coalesce(nullif(btrim(_content ->> 'cta_label'), ''), 'Discover');
  _link text := btrim(coalesce(_content ->> 'link_url', ''));
  _dest text := btrim(coalesce(_content ->> 'destination', ''));
  _country text := btrim(coalesce(_content ->> 'country', ''));
  _image text := nullif(_content ->> 'image_path', '');
  _logo text := nullif(_content ->> 'logo_path', '');
  _own text := '^' || auth.uid()::text || '/[0-9a-f-]{36}\.(jpg|png)$';
  _clean jsonb;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Finish your profile before making an ad'; END IF;
  IF length(_company) > 80 OR length(_title) > 80 OR length(_dest) > 80 OR length(_country) > 80 THEN RAISE EXCEPTION 'Company, title, destination and country can have at most 80 characters'; END IF;
  IF length(_body) > 240 THEN RAISE EXCEPTION 'The text can have at most 240 characters'; END IF;
  IF length(_cta) > 24 THEN RAISE EXCEPTION 'The button can have at most 24 characters'; END IF;
  IF _link <> '' AND (_link !~* '^https://[^\s<>"'']+\.[^\s<>"'']+$' OR length(_link) > 500) THEN RAISE EXCEPTION 'The link must be a full web address starting with https://'; END IF;
  IF (_image IS NOT NULL AND _image !~ _own) OR (_logo IS NOT NULL AND _logo !~ _own) THEN RAISE EXCEPTION 'Upload the picture again'; END IF;
  IF _id IS NOT NULL THEN
    SELECT * INTO a FROM public.ads WHERE id = _id AND member_id = _me FOR UPDATE;
    IF a.id IS NULL THEN RAISE EXCEPTION 'Ad not found'; END IF;
    IF a.status IN ('stopped', 'cancelled') THEN RAISE EXCEPTION 'This ad can''t be changed any more'; END IF;
    IF a.status IN ('active', 'paused') THEN _submit := true; _package := a.package_slug; END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ad_packages WHERE slug = _package AND (active OR slug = a.package_slug)) THEN RAISE EXCEPTION 'Choose an ad format'; END IF;
  IF _submit AND (length(_company) < 2 OR length(_title) < 5 OR _link = '' OR _image IS NULL) THEN
    RAISE EXCEPTION 'Add your company name, a title, a link and a picture first';
  END IF;
  _clean := jsonb_build_object('company_name', _company, 'title', _title, 'body', _body, 'cta_label', _cta, 'link_url', _link,
    'destination', _dest, 'country', _country, 'image_path', _image, 'logo_path', _logo);

  IF a.status IN ('active', 'paused') THEN
    -- The approved version keeps running until the new one has been checked.
    UPDATE public.ads SET pending = _clean, submitted_at = now(), review_note = '' WHERE id = a.id;
  ELSIF a.id IS NOT NULL THEN
    UPDATE public.ads SET package_slug = _package, company_name = _company, title = _title, body = _body, cta_label = _cta,
      link_url = _link, destination = _dest, country = _country, image_path = _image, logo_path = _logo,
      status = CASE WHEN _submit THEN 'review' ELSE 'draft' END, submitted_at = CASE WHEN _submit THEN now() END
    WHERE id = a.id;
  ELSE
    INSERT INTO public.ads (member_id, package_slug, company_name, title, body, cta_label, link_url, destination, country, image_path, logo_path, status, submitted_at)
    VALUES (_me, _package, _company, _title, _body, _cta, _link, _dest, _country, _image, _logo,
      CASE WHEN _submit THEN 'review' ELSE 'draft' END, CASE WHEN _submit THEN now() END)
    RETURNING * INTO a;
  END IF;
  IF _submit THEN PERFORM public.notify_admins('ad_update', 'An ad is waiting for your check', _company || ': ' || _title, '/admin?section=advertising'); END IF;
  RETURN a.id;
END $$;

CREATE OR REPLACE FUNCTION public.set_ad_state(_id uuid, _state text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.ads;
BEGIN
  SELECT * INTO a FROM public.ads WHERE id = _id AND member_id = public.current_member_id() FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Ad not found'; END IF;
  IF (_state = 'paused' AND a.status = 'active') OR (_state = 'active' AND a.status = 'paused')
     OR (_state = 'cancelled' AND a.status IN ('draft', 'review', 'changes', 'approved')) THEN
    UPDATE public.ads SET status = _state WHERE id = _id;
  ELSE
    RAISE EXCEPTION 'That isn''t possible for this ad right now';
  END IF;
END $$;

-- ---------------------------------------------------------------- paying (service role only)

CREATE OR REPLACE FUNCTION public.create_ad_order(_payment uuid, _ad uuid, _user uuid, _model text, _weeks int, _clicks int, _provider text DEFAULT 'payfast')
RETURNS TABLE (amount numeric, item_name text, member_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.ads; p public.ad_packages; _cents int; _held int;
BEGIN
  SELECT x.* INTO a FROM public.ads x JOIN public.members m ON m.id = x.member_id WHERE x.id = _ad AND m.user_id = _user FOR UPDATE OF x;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Ad not found'; END IF;
  IF a.status NOT IN ('approved', 'active', 'paused') THEN RAISE EXCEPTION 'This ad needs our approval before you can pay for it'; END IF;
  -- Lock the package so two people can't take the last slot together.
  SELECT * INTO p FROM public.ad_packages WHERE slug = a.package_slug FOR UPDATE;
  IF NOT p.active OR NOT (SELECT sales_open FROM public.ad_settings) THEN RAISE EXCEPTION 'This ad format isn''t on sale right now'; END IF;
  IF _model NOT IN ('monthly', 'annual', 'campaign', 'clicks') THEN RAISE EXCEPTION 'Choose how you want to pay'; END IF;
  _weeks := CASE WHEN _model = 'campaign' THEN coalesce(_weeks, 0) ELSE 0 END;
  _clicks := CASE WHEN _model = 'clicks' THEN coalesce(_clicks, 0) ELSE 0 END;
  IF _model = 'campaign' AND _weeks NOT BETWEEN 1 AND 52 THEN RAISE EXCEPTION 'Choose 1 to 52 weeks'; END IF;
  IF _model = 'clicks' AND _clicks NOT BETWEEN 100 AND 10000 THEN RAISE EXCEPTION 'Choose 100 to 10,000 clicks'; END IF;
  IF public.ad_is_running(a) THEN
    IF (a.billing_model = 'clicks') <> (_model = 'clicks') THEN
      RAISE EXCEPTION 'You can switch between paying for time and paying for clicks once the current run has ended';
    END IF;
  ELSE
    -- Running ads, plus checkouts other advertisers started in the last 30 minutes.
    SELECT count(*) INTO _held FROM public.ads x WHERE x.package_slug = p.slug AND x.id <> a.id AND (
      public.ad_is_running(x) OR EXISTS (SELECT 1 FROM public.ad_orders o
        WHERE o.ad_id = x.id AND o.status = 'pending' AND o.created_at > now() - interval '30 minutes'));
    IF _held >= p.max_slots THEN RAISE EXCEPTION 'Every % place is taken right now. Try again later or choose another format', p.name; END IF;
  END IF;
  _cents := public.ad_price_cents(p.slug, _model, _weeks, _clicks);
  INSERT INTO public.ad_orders (payment_id, ad_id, member_id, billing_model, weeks, clicks, amount_cents, provider)
  VALUES (_payment, a.id, a.member_id, _model, _weeks, _clicks, _cents, _provider);
  RETURN QUERY SELECT _cents / 100.0, 'TravelogueX ad: ' || p.name || CASE _model
    WHEN 'monthly' THEN ', 1 month' WHEN 'annual' THEN ', 1 year'
    WHEN 'campaign' THEN ', ' || _weeks || CASE WHEN _weeks = 1 THEN ' week' ELSE ' weeks' END
    ELSE ', ' || _clicks || ' clicks' END, a.member_id;
END $$;

-- Switches the ad on once the money is in. Safe to call twice for one payment.
CREATE OR REPLACE FUNCTION public.settle_ad_order(_payment uuid, _amount numeric, _reference text DEFAULT '') RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.ad_orders; a public.ads; _from timestamptz; _to timestamptz; _running boolean;
BEGIN
  SELECT * INTO o FROM public.ad_orders WHERE payment_id = _payment FOR UPDATE;
  IF o.payment_id IS NULL THEN RETURN 'unknown'; END IF;
  IF o.status = 'paid' THEN RETURN 'already'; END IF;
  IF _amount IS NULL OR _amount * 100 < o.amount_cents - 1 THEN RETURN 'underpaid'; END IF;
  SELECT * INTO a FROM public.ads WHERE id = o.ad_id FOR UPDATE;
  _running := public.ad_is_running(a);
  _from := CASE WHEN _running AND o.billing_model <> 'clicks' THEN a.ends_at ELSE now() END;
  _to := CASE o.billing_model
    WHEN 'monthly' THEN _from + interval '1 month'
    WHEN 'annual' THEN _from + interval '1 year'
    WHEN 'campaign' THEN _from + make_interval(weeks => o.weeks)
    ELSE now() + interval '1 year' END;
  UPDATE public.ad_orders SET status = 'paid', paid_at = now(), period_start = _from, period_end = _to, reference = left(coalesce(_reference, ''), 100)
  WHERE payment_id = _payment;
  IF a.status NOT IN ('approved', 'active', 'paused') THEN
    -- Stopped or cancelled between paying and the payment arriving: keep the record, don't switch it on.
    PERFORM public.notify_admins('ad_update', 'A payment arrived for an ad that isn''t running', a.company_name || ': ' || a.title, '/admin?section=advertising');
    RETURN 'held';
  END IF;
  UPDATE public.ads SET
    status = CASE WHEN _running THEN status ELSE 'active' END,
    billing_model = o.billing_model,
    starts_at = CASE WHEN _running THEN starts_at ELSE now() END,
    ends_at = _to,
    click_budget = CASE WHEN o.billing_model <> 'clicks' THEN 0 WHEN _running THEN click_budget + o.clicks ELSE o.clicks END,
    clicks_used = CASE WHEN _running THEN clicks_used ELSE 0 END,
    ending_notice_for = NULL
  WHERE id = a.id;
  PERFORM public.notify_member(a.member_id, NULL, 'ad_update', CASE WHEN _running THEN 'Your ad was extended' ELSE 'Your ad is live' END,
    a.title, '/dashboard?section=advertising');
  RETURN 'paid';
END $$;

-- ---------------------------------------------------------------- showing ads

CREATE OR REPLACE FUNCTION public.get_live_ads(_section text, _country text DEFAULT NULL)
RETURNS TABLE (id uuid, format text, company_name text, title text, body text, cta_label text, link_url text, destination text, image_path text, logo_path text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.id, a.package_slug, a.company_name, a.title, a.body, a.cta_label, a.link_url, a.destination, a.image_path, a.logo_path
  FROM public.ads a JOIN public.ad_packages p ON p.slug = a.package_slug
  WHERE a.status = 'active' AND public.ad_is_running(a) AND _section = ANY (p.sections)
  ORDER BY (a.country <> '' AND lower(a.country) = lower(coalesce(_country, ''))) DESC, random()
  LIMIT 24
$$;

-- Counts once per visitor per day, and never the advertiser's own visits, so nobody
-- can use up a competitor's clicks by pressing again and again.
CREATE OR REPLACE FUNCTION public.record_ad_event(_ad uuid, _kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.ads;
BEGIN
  IF _kind NOT IN ('view', 'click') THEN RETURN; END IF;
  SELECT * INTO a FROM public.ads WHERE id = _ad;
  IF a.id IS NULL OR a.status <> 'active' OR NOT public.ad_is_running(a) OR a.member_id = public.current_member_id() THEN RETURN; END IF;
  IF NOT public.first_event_today('ad_' || _kind, _ad) THEN RETURN; END IF;
  UPDATE public.ads SET
    views = views + (_kind = 'view')::int, clicks = clicks + (_kind = 'click')::int,
    clicks_used = clicks_used + (_kind = 'click' AND billing_model = 'clicks')::int
  WHERE id = _ad;
  INSERT INTO public.ad_daily_stats (ad_id, views, clicks) VALUES (_ad, (_kind = 'view')::int, (_kind = 'click')::int)
  ON CONFLICT (ad_id, day) DO UPDATE SET views = ad_daily_stats.views + EXCLUDED.views, clicks = ad_daily_stats.clicks + EXCLUDED.clicks;
END $$;

-- ---------------------------------------------------------------- admin

CREATE OR REPLACE FUNCTION public.admin_list_ads()
RETURNS TABLE (ad jsonb, member_name text, running boolean, paid_cents bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT to_jsonb(a), m.full_name::text, public.ad_is_running(a),
    (SELECT coalesce(sum(o.amount_cents), 0)::bigint FROM public.ad_orders o WHERE o.ad_id = a.id AND o.status = 'paid')
  FROM public.ads a JOIN public.members m ON m.id = a.member_id
  WHERE a.status <> 'draft' ORDER BY coalesce(a.submitted_at, a.created_at) DESC LIMIT 500;
END $$;

CREATE OR REPLACE FUNCTION public.admin_review_ad(_id uuid, _decision text, _note text DEFAULT '') RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.ads; _n text := left(btrim(coalesce(_note, '')), 500); _title text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO a FROM public.ads WHERE id = _id FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Ad not found'; END IF;
  IF _decision IN ('changes', 'stop') AND _n = '' THEN RAISE EXCEPTION 'Write a short note so the advertiser knows why'; END IF;

  IF _decision = 'approve' AND a.pending IS NOT NULL THEN
    UPDATE public.ads SET company_name = pending ->> 'company_name', title = pending ->> 'title', body = pending ->> 'body',
      cta_label = pending ->> 'cta_label', link_url = pending ->> 'link_url', destination = pending ->> 'destination',
      country = pending ->> 'country', image_path = pending ->> 'image_path', logo_path = pending ->> 'logo_path',
      pending = NULL, review_note = '', reviewed_at = now() WHERE id = _id;
    _title := 'The changes to your ad are live';
  ELSIF _decision = 'changes' AND a.pending IS NOT NULL THEN
    UPDATE public.ads SET pending = NULL, review_note = _n, reviewed_at = now() WHERE id = _id;
    _title := 'The changes to your ad weren''t accepted';
  ELSIF _decision = 'approve' AND a.status = 'review' THEN
    UPDATE public.ads SET status = 'approved', review_note = '', reviewed_at = now() WHERE id = _id;
    _title := 'Your ad is approved. Pay to put it live';
  ELSIF _decision = 'changes' AND a.status IN ('review', 'approved') THEN
    UPDATE public.ads SET status = 'changes', review_note = _n, reviewed_at = now() WHERE id = _id;
    _title := 'Your ad needs a change';
  ELSIF _decision = 'stop' AND a.status IN ('approved', 'active', 'paused') THEN
    UPDATE public.ads SET status = 'stopped', pending = NULL, review_note = _n, reviewed_at = now() WHERE id = _id;
    _title := 'Your ad was stopped by our team';
  ELSIF _decision = 'restore' AND a.status = 'stopped' THEN
    UPDATE public.ads SET status = CASE WHEN a.ends_at IS NULL THEN 'approved' ELSE 'active' END, review_note = '', reviewed_at = now() WHERE id = _id;
    _title := 'Your ad is allowed again';
  ELSE
    RAISE EXCEPTION 'That isn''t possible for this ad right now';
  END IF;
  PERFORM public.notify_member(a.member_id, NULL, 'ad_update', _title, coalesce(nullif(_n, ''), a.title), '/dashboard?section=advertising');
END $$;

-- For an ad paid by EFT: records it at the normal price and switches it on.
CREATE OR REPLACE FUNCTION public.admin_record_ad_payment(_id uuid, _model text, _weeks int, _clicks int, _reference text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pid uuid := gen_random_uuid(); _user uuid; _amount numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF btrim(coalesce(_reference, '')) = '' THEN RAISE EXCEPTION 'Add the payment reference'; END IF;
  SELECT m.user_id INTO _user FROM public.ads a JOIN public.members m ON m.id = a.member_id WHERE a.id = _id;
  SELECT c.amount INTO _amount FROM public.create_ad_order(_pid, _id, _user, _model, _weeks, _clicks, 'manual') c;
  PERFORM public.settle_ad_order(_pid, _amount, btrim(_reference));
END $$;

-- ---------------------------------------------------------------- daily upkeep

CREATE OR REPLACE FUNCTION public.run_ads_housekeeping() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a record;
BEGIN
  FOR a IN SELECT x.id, x.member_id, x.title, x.ends_at FROM public.ads x
    WHERE x.status IN ('active', 'paused') AND x.ends_at BETWEEN now() AND now() + interval '3 days'
      AND x.ending_notice_for IS DISTINCT FROM x.ends_at LOOP
    PERFORM public.notify_member(a.member_id, NULL, 'ad_update', 'Your ad ends on ' || to_char(a.ends_at, 'DD Mon'),
      a.title || '. It stops by itself; extend it if you want it to keep running.', '/dashboard?section=advertising');
    UPDATE public.ads SET ending_notice_for = ends_at WHERE id = a.id;
  END LOOP;
  DELETE FROM public.viewer_events WHERE day < current_date - 2;
END $$;
SELECT cron.schedule('ads-housekeeping', '40 5 * * *', 'SELECT public.run_ads_housekeeping()');

-- ---------------------------------------------------------------- who may call what

DO $do$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['save_ad(uuid,text,jsonb,boolean)', 'set_ad_state(uuid,text)', 'admin_list_ads()',
    'admin_review_ad(uuid,text,text)', 'admin_record_ad_payment(uuid,text,int,int,text)'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['create_ad_order(uuid,uuid,uuid,text,int,int,text)', 'settle_ad_order(uuid,numeric,text)', 'run_ads_housekeeping()'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $do$;
GRANT EXECUTE ON FUNCTION public.ad_slots(), public.ad_price_cents(text,text,int,int), public.get_live_ads(text,text), public.record_ad_event(uuid,text) TO anon, authenticated;

-- Stop free ad activation: test payments are now off by default, and even when an
-- admin switches them on, only admins can use them (for trying the flow end to end).
-- Real advertisers will pay through a payment provider once one is connected.
ALTER TABLE public.ad_settings ALTER COLUMN test_payments_enabled SET DEFAULT false;
--> statement-breakpoint
UPDATE public.ad_settings SET test_payments_enabled = false WHERE id = 1;
--> statement-breakpoint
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

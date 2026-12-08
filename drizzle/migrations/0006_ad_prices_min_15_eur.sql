UPDATE public.ad_packages SET monthly_cents=1500, annual_cents=15000, weekly_cents=600, cpc_cents=15 WHERE slug='stamp';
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
$$;
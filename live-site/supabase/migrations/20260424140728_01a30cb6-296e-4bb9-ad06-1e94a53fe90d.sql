-- Public (security-definer) reader for the admin-configured consultancy
-- platform fee, stored in payment_settings under key
-- 'consultancy_platform_fee_usd'. Defaults to 2.00 USD when unset or invalid.
CREATE OR REPLACE FUNCTION public.get_consultancy_platform_fee_usd()
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    NULLIF(
      (SELECT setting_value FROM public.payment_settings
        WHERE setting_key = 'consultancy_platform_fee_usd'
        LIMIT 1),
      ''
    )::numeric,
    2.00
  );
$$;

-- Allow anonymous and authenticated users to call the reader.
GRANT EXECUTE ON FUNCTION public.get_consultancy_platform_fee_usd() TO anon, authenticated;
DELETE FROM public.payment_settings WHERE setting_key = 'consultancy_platform_fee_usd';
DROP FUNCTION IF EXISTS public.get_consultancy_platform_fee_usd();
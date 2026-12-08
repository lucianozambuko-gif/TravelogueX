ALTER TABLE public.members ADD COLUMN IF NOT EXISTS whatsapp_number text;

INSERT INTO public.withdrawal_settings (setting_key, setting_value)
VALUES ('whatsapp_support', '{"number": ""}'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;
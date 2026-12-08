
ALTER TABLE public.member_subscriptions ADD COLUMN IF NOT EXISTS payment_id text;
ALTER TABLE public.priority_subscriptions ADD COLUMN IF NOT EXISTS payment_id text;

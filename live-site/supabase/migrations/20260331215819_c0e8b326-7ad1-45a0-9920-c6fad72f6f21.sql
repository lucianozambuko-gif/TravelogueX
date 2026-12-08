
-- Table to track premium (paid) subscriptions per member
CREATE TABLE public.member_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  package_id UUID REFERENCES public.subscription_packages(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active',
  amount_paid NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '1 year'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.member_subscriptions ENABLE ROW LEVEL SECURITY;

-- Everyone can see subscriptions (needed for gating checks)
CREATE POLICY "Subscriptions viewable by everyone"
  ON public.member_subscriptions FOR SELECT
  TO public
  USING (true);

-- Users can insert their own subscriptions
CREATE POLICY "Users can insert own subscriptions"
  ON public.member_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins can manage all subscriptions
CREATE POLICY "Admins can manage subscriptions"
  ON public.member_subscriptions FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

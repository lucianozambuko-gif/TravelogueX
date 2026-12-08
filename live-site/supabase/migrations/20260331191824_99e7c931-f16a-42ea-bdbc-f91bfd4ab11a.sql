
-- 1. Subscription packages table (admin-configurable)
CREATE TABLE public.subscription_packages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL DEFAULT 5.00,
  currency TEXT NOT NULL DEFAULT 'EUR',
  duration_days INTEGER NOT NULL DEFAULT 365,
  package_type TEXT NOT NULL DEFAULT 'premium' CHECK (package_type IN ('premium', 'priority', 'bundle')),
  features JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Add status column to members
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

-- RLS for subscription_packages
ALTER TABLE public.subscription_packages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Packages viewable by everyone"
  ON public.subscription_packages FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Admins can manage packages"
  ON public.subscription_packages FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Insert default packages
INSERT INTO public.subscription_packages (name, description, price, currency, package_type, features) VALUES
  ('Premium Membership', 'Full access to AI Trip Builder, community posts, private messaging, and member profiles.', 5.00, 'EUR', 'premium', '["AI Trip Builder", "Community Posts", "Private Messaging", "Full Member Profiles"]'::jsonb),
  ('Priority Listing', 'Boost your profile to the top of search results. Each slot covers up to 2 countries and 2 classifications.', 35.00, 'EUR', 'priority', '["Top Search Placement", "2 Countries per Slot", "2 Classifications per Slot"]'::jsonb),
  ('Premium + Priority Bundle', 'Get premium membership plus one priority listing slot in a single checkout.', 38.00, 'EUR', 'bundle', '["Everything in Premium", "1 Priority Listing Slot", "Best Value"]'::jsonb);

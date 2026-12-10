-- Membership plans matched to the portals (2026-12-10)
--   Plan 1 Traveler        = package_type 'premium'
--   Plan 2 Creator & Agent = package_type 'bundle'   (Premium + 1 priority slot)
--   Plan 3 Business        = package_type 'business' (Premium + 3 priority slots
--                            + company portal + marketing help)
-- Extra priority slots ('priority') stay on sale as an add-on.

-- 1. Allow the new Business package type.
ALTER TABLE public.subscription_packages
  DROP CONSTRAINT IF EXISTS subscription_packages_package_type_check;
ALTER TABLE public.subscription_packages
  ADD CONSTRAINT subscription_packages_package_type_check
  CHECK (package_type IN ('premium', 'priority', 'bundle', 'business'));

-- 2. Rename and describe the existing packages as plans (prices unchanged).
UPDATE public.subscription_packages SET
  name = 'Plan 1: Traveler',
  description = 'For travellers and locals: everything you need to research, plan and take your next trip.',
  features = '["Full member profiles and contact details", "Complete itineraries, costs and travel maps", "Private messaging with trip authors", "Create and post in community travel groups", "AI Trip Builder: full day-by-day plans"]'::jsonb,
  updated_at = now()
WHERE package_type = 'premium';

UPDATE public.subscription_packages SET
  name = 'Plan 2: Creator & Agent',
  description = 'For travel bloggers and new travel agents: grow an audience and find your first clients.',
  features = '["Everything in Traveler", "1 priority listing slot", "Creator Studio: referral code, booking links and stats", "Showcase organised trips and take enquiries"]'::jsonb,
  updated_at = now()
WHERE package_type = 'bundle';

UPDATE public.subscription_packages SET
  name = 'Extra priority slot',
  description = 'Add-on for any plan: your trips at the top of search for up to 2 countries and 2 trip types.',
  updated_at = now()
WHERE package_type = 'priority';

INSERT INTO public.subscription_packages (name, description, price, currency, package_type, features)
SELECT
  'Plan 3: Business',
  'For tourism companies and established agencies: everything on TravelogueX, plus our team helps market your company.',
  120.00,
  'EUR',
  'business',
  '["Everything in Creator & Agent", "3 priority listing slots", "Company portal to manage listings and leads", "Marketing help: homepage and social media features", "Verified business profile and priority support"]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM public.subscription_packages WHERE package_type = 'business');

-- 3. Record which plan each membership row was bought on.
ALTER TABLE public.member_subscriptions ADD COLUMN IF NOT EXISTS plan text;
COMMENT ON COLUMN public.member_subscriptions.plan IS
  'premium (Plan 1 Traveler), bundle (Plan 2 Creator & Agent) or business (Plan 3 Business). NULL for older rows.';

-- 4. Members must not be able to grant themselves a paid plan. Rows are
--    written only by the PayFast webhook (service role) and admins (EFT).
DROP POLICY IF EXISTS "Users can insert own subscriptions" ON public.member_subscriptions;

-- 5. Slots too long for PayFast's 255-character custom field are kept here
--    between checkout (payfast-payment) and the webhook (payfast-itn).
CREATE TABLE IF NOT EXISTS public.payment_intents (
  payment_id text PRIMARY KEY,
  payment_type text NOT NULL,
  user_id uuid,
  member_id uuid,
  slots jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (edge functions) reads or writes it.

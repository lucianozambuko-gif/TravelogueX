-- 1. Fix member_subscriptions: replace broad authenticated SELECT with owner-only
DROP POLICY IF EXISTS "Authenticated users can view subscriptions" ON public.member_subscriptions;

CREATE POLICY "Users can view own subscriptions"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Fix trip-gallery: remove the duplicate permissive INSERT policy
DROP POLICY IF EXISTS "Authenticated users can upload gallery photos" ON storage.objects;

-- 1. Fix member_subscriptions: replace public SELECT with authenticated-only policies
DROP POLICY IF EXISTS "Subscriptions viewable by everyone" ON public.member_subscriptions;

CREATE POLICY "Users can view own subscriptions"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Authenticated can check subscription by member_id"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING (true);

-- Actually, the above two overlap. Let's simplify: authenticated users can SELECT (needed for checking other members' paid status on profiles), admins already have ALL policy.
-- Drop the redundant one and keep a single authenticated SELECT.
DROP POLICY IF EXISTS "Users can view own subscriptions" ON public.member_subscriptions;
DROP POLICY IF EXISTS "Authenticated can check subscription by member_id" ON public.member_subscriptions;

CREATE POLICY "Authenticated users can view subscriptions"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING (true);

-- 2. Remove user_roles from realtime publication
ALTER PUBLICATION supabase_realtime DROP TABLE public.user_roles;

-- 3. Fix trip-gallery storage INSERT policy (add ownership check)
DROP POLICY IF EXISTS "Allow authenticated uploads to trip-gallery" ON storage.objects;
CREATE POLICY "Allow authenticated uploads to trip-gallery"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'trip-gallery'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Add UPDATE policy for trip-gallery storage scoped to owner
CREATE POLICY "Allow owner updates in trip-gallery"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'trip-gallery'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'trip-gallery'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

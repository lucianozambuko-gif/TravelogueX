-- 1. Fix priority_subscriptions: restrict SELECT to owner + admin
DROP POLICY IF EXISTS "Subscriptions are viewable by everyone" ON public.priority_subscriptions;

CREATE POLICY "Users can view own priority subscriptions"
  ON public.priority_subscriptions
  FOR SELECT
  TO authenticated
  USING (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
  );

-- 2. Fix trip_gallery: add UPDATE policy for owner
CREATE POLICY "Users can update own gallery photos"
  ON public.trip_gallery
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

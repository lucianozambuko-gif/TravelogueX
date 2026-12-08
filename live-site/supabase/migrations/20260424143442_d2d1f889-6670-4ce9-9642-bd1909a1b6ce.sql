-- Explicit deny-all policy for non-service-role access. The service role
-- bypasses RLS, so edge functions can still read/write freely.
CREATE POLICY "No direct client access to serp_cache"
ON public.serp_cache
FOR ALL
TO authenticated, anon
USING (false)
WITH CHECK (false);
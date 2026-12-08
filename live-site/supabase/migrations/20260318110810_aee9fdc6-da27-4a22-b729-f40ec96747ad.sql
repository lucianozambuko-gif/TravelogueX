
-- Allow admins to read all private_messages
CREATE POLICY "Admins can view all messages"
ON public.private_messages
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to read all connections
CREATE POLICY "Admins can view all connections"
ON public.connections
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to read all ai_trips
CREATE POLICY "Admins can view all AI trips"
ON public.ai_trips
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

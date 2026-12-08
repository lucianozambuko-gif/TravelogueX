
-- Allow admins to delete members
CREATE POLICY "Admins can delete members"
ON public.members
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Allow admins to update members
CREATE POLICY "Admins can update members"
ON public.members
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Allow admins to delete trips
CREATE POLICY "Admins can delete trips"
ON public.trips
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Allow admins to delete AI trips
CREATE POLICY "Admins can delete AI trips"
ON public.ai_trips
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Allow admins to delete reviews
CREATE POLICY "Admins can delete reviews"
ON public.trip_reviews
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

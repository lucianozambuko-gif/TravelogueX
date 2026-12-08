
-- Add trip_id column to private_messages
ALTER TABLE public.private_messages
  ADD COLUMN trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL;

-- Allow admins to insert messages (for admin-to-member communication)
CREATE POLICY "Admins can send messages"
  ON public.private_messages FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'));

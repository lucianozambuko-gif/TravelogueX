
-- Create trips table for user-posted trips
CREATE TABLE public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  countries text[] NOT NULL DEFAULT '{}',
  locations text[] NOT NULL DEFAULT '{}',
  classifications text[] NOT NULL DEFAULT '{}',
  start_date date,
  end_date date,
  total_days integer DEFAULT 0,
  total_cost numeric DEFAULT 0,
  difficulty integer DEFAULT 1,
  transport text[] NOT NULL DEFAULT '{}',
  itinerary jsonb DEFAULT '[]',
  is_public boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

-- Everyone can view published public trips
CREATE POLICY "Public trips viewable by everyone"
  ON public.trips FOR SELECT
  USING (is_public = true AND status = 'published');

-- Users can view their own trips (including private)
CREATE POLICY "Users can view own trips"
  ON public.trips FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own trips
CREATE POLICY "Users can insert own trips"
  ON public.trips FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own trips
CREATE POLICY "Users can update own trips"
  ON public.trips FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can delete their own trips
CREATE POLICY "Users can delete own trips"
  ON public.trips FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can view all trips
CREATE POLICY "Admins can view all trips"
  ON public.trips FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'));

-- Add updated_at trigger
CREATE TRIGGER update_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable realtime for trips
ALTER PUBLICATION supabase_realtime ADD TABLE public.trips;

CREATE TABLE public.cbt_listings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  email TEXT,
  email2 TEXT,
  phone TEXT,
  address TEXT,
  image TEXT,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free','featured','premium')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','archived')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.cbt_listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cbt_listings TO authenticated;
GRANT ALL ON public.cbt_listings TO service_role;

ALTER TABLE public.cbt_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published listings are viewable by everyone"
  ON public.cbt_listings FOR SELECT
  USING (status = 'published' OR owner_id = auth.uid());

CREATE POLICY "Members can create their own listings"
  ON public.cbt_listings FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update their own listings"
  ON public.cbt_listings FOR UPDATE TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can delete their own listings"
  ON public.cbt_listings FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

CREATE TRIGGER update_cbt_listings_updated_at
  BEFORE UPDATE ON public.cbt_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.cbt_listings REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.cbt_listings;
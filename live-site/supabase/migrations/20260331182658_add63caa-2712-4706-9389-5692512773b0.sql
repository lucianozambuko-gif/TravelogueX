
-- Search history table (logs search queries and viewed trips)
CREATE TABLE public.search_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  search_type TEXT NOT NULL DEFAULT 'query',
  search_query TEXT,
  filters JSONB,
  trip_id TEXT,
  trip_title TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own search history" ON public.search_history
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own search history" ON public.search_history
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own search history" ON public.search_history
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Trip reviews / experience reports
CREATE TABLE public.trip_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  trip_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  rating SMALLINT NOT NULL DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews are viewable by everyone" ON public.trip_reviews
  FOR SELECT USING (true);

CREATE POLICY "Users can insert own reviews" ON public.trip_reviews
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reviews" ON public.trip_reviews
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own reviews" ON public.trip_reviews
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Trip gallery photos
CREATE TABLE public.trip_gallery (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  trip_id TEXT,
  caption TEXT,
  photo_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_gallery ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gallery photos are viewable by everyone" ON public.trip_gallery
  FOR SELECT USING (true);

CREATE POLICY "Users can insert own gallery photos" ON public.trip_gallery
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own gallery photos" ON public.trip_gallery
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Storage bucket for gallery photos
INSERT INTO storage.buckets (id, name, public) VALUES ('trip-gallery', 'trip-gallery', true);

-- Storage policies for trip-gallery bucket
CREATE POLICY "Anyone can view gallery photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'trip-gallery');

CREATE POLICY "Authenticated users can upload gallery photos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'trip-gallery');

CREATE POLICY "Users can delete own gallery photos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'trip-gallery' AND (storage.foldername(name))[1] = auth.uid()::text);

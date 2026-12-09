-- Trip photos: where each photo was taken (typed place name and/or device location).
ALTER TABLE public.trip_gallery
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS trip_gallery_trip_id_idx ON public.trip_gallery (trip_id, sort_order);

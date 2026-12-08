
ALTER TABLE public.members
ADD COLUMN cities_visited text[] NOT NULL DEFAULT '{}'::text[];

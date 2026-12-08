CREATE TABLE IF NOT EXISTS public.serp_cache (
  cache_key text PRIMARY KEY,
  source text NOT NULL DEFAULT 'tripadvisor',
  query text NOT NULL,
  hits jsonb NOT NULL DEFAULT '[]'::jsonb,
  hit_count integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS serp_cache_expires_at_idx ON public.serp_cache (expires_at);
CREATE INDEX IF NOT EXISTS serp_cache_source_idx ON public.serp_cache (source);

ALTER TABLE public.serp_cache ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS serp_cache_set_updated_at ON public.serp_cache;
CREATE TRIGGER serp_cache_set_updated_at
BEFORE UPDATE ON public.serp_cache
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
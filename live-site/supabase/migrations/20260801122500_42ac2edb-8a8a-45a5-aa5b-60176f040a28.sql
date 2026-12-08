ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS current_country text,
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS profile_category text NOT NULL DEFAULT 'traveler',
  ADD COLUMN IF NOT EXISTS category_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS category_consent_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'members_profile_category_check'
  ) THEN
    ALTER TABLE public.members
      ADD CONSTRAINT members_profile_category_check
      CHECK (profile_category IN ('traveler','travel_agent','travel_blogger'));
  END IF;
END $$;
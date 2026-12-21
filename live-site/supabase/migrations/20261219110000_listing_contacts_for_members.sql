-- A listing's email and phone are for signed-in members only (owner's choice,
-- 19 Dec 2026). Now that any member can list, a traveller hosting a homestay
-- shouldn't have a personal number public to everyone. Visitors who aren't
-- signed in still see everything else, and can sign in to enquire through
-- Messages. The team's review note on a listing is for its owner only.

REVOKE SELECT ON public.cbt_listings FROM anon;
GRANT SELECT (
  id, owner_id, name, country, city, description, address, image, tier, status,
  created_at, updated_at, category, website, submitted_at, reviewed_at,
  price_from, price_currency, price_unit, max_guests, min_nights, duration_label,
  inclusions, cancellation_policy, photos, offer_text, offer_ends, accepts_enquiries
) ON public.cbt_listings TO anon;

-- Live updates would send whole rows, contact details included, to anyone
-- listening. The directory reloads when it is opened instead.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication_tables
             WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'cbt_listings') THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.cbt_listings;
  END IF;
END $$;

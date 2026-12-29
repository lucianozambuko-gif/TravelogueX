-- Company types and more listing types, so every kind of tourism business on the owner's
-- portal list (29 Dec 2026) can sign up and list what it offers:
--
--   Portal 4, Tourism company, now asks what kind of company it is:
--     accommodation, transportation, food_beverage,
--     agency_general_intl, agency_general_local, agency_food, agency_community,
--     attractions, tour_guiding, other (with company_type_other, "specify").
--   Portal 5, Community-based tourism project, business or enterprise, signs up as a
--     tourism company with company_type = 'community_based', so it gets every company
--     tool (company page, listings, enquiries, Business plan) with its own label.
--
--   Listings get hotels, resorts, hostels and campsites (stays), transport
--   (car hire, transfers, buses, trains, boats, flights), attractions, museums and
--   heritage sites, entertainment, excursions and travel packages.
--
-- Nothing here touches payments. Safe to run twice. Run after 20261226131000_food_tourism.sql.

-- ============================================================ 1. company type on members

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS company_type text,
  ADD COLUMN IF NOT EXISTS company_type_other text;

ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_company_type_check;
ALTER TABLE public.members ADD CONSTRAINT members_company_type_check CHECK (
  (company_type IS NULL OR company_type IN (
    'accommodation', 'transportation', 'food_beverage',
    'agency_general_intl', 'agency_general_local', 'agency_food', 'agency_community',
    'attractions', 'tour_guiding', 'other', 'community_based'))
  AND (company_type_other IS NULL OR char_length(company_type_other) <= 80)
);

-- The directory and member pages read these, like the other public profile columns.
GRANT SELECT (company_type, company_type_other) ON public.members TO anon, authenticated;

-- ============================================================ 2. more listing types

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_category_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_category_check CHECK (category IN (
  -- stays
  'homestay', 'guesthouse', 'eco_lodge', 'hotel', 'resort', 'hostel', 'campsite',
  -- tours, experiences and things to do
  'tour', 'experience', 'cultural', 'excursion', 'attraction', 'museum_heritage', 'entertainment',
  'travel_package',
  -- transport
  'car_rental', 'transfer', 'bus_coach', 'rail', 'boat_ferry', 'flight',
  'other',
  -- food and drink (20261226131000_food_tourism.sql)
  'restaurant', 'cafe_bakery', 'food_market', 'winery', 'food_producer',
  'cooking_class', 'food_tour', 'food_festival', 'community_food'));

-- Stays are booked by the night (check-in and check-out dates, minimum nights).
CREATE OR REPLACE FUNCTION public.listing_is_stay(p_category text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_category IN ('homestay', 'guesthouse', 'eco_lodge', 'hotel', 'resort', 'hostel', 'campsite')
$$;

-- Part 2 of the plan features (2026-12-10). Run AFTER the new site is deployed:
-- the old site reads members/trips with select("*"), which these REVOKEs stop.
-- NOTE for future migrations: a NEW column on members or trips must be added to
-- these GRANT lists (and to src/lib/dbColumns.ts), or the app can't read it.

-- Contact details: only via get_member_contact() (paying members, the owner, admins).
REVOKE SELECT ON public.members FROM anon, authenticated;
GRANT SELECT (
  id, user_id, full_name, description, countries_visited, classifications, website,
  trip_count, created_at, updated_at, consultancy_available, consultancy_type,
  consultancy_rate, consultancy_currency, consultancy_description, avatar_url, status,
  cities_visited, current_country, languages, profile_category, category_consent,
  category_consent_at
) ON public.members TO anon, authenticated;

-- Full itineraries: only via get_trip_itinerary() (paying members, the owner, admins).
REVOKE SELECT ON public.trips FROM anon, authenticated;
GRANT SELECT (
  id, user_id, member_id, title, description, countries, locations, classifications,
  start_date, end_date, total_days, total_cost, difficulty, transport, is_public, status,
  created_at, updated_at, is_organised, organised_info
) ON public.trips TO anon, authenticated;

/**
 * Columns the browser may read. Contact details (members) and itineraries (trips)
 * are not readable directly: they come from get_member_contact() and
 * get_trip_itinerary(), which only answer for paying members, the owner or admins.
 * A new column added to either table must be added here AND to the GRANT list in
 * the database (see migration 20261210090000_plan_features.sql).
 */
export const MEMBER_COLUMNS =
  "id, user_id, full_name, description, countries_visited, classifications, website, trip_count, " +
  "created_at, updated_at, consultancy_available, consultancy_type, consultancy_rate, consultancy_currency, " +
  "consultancy_description, avatar_url, status, cities_visited, current_country, languages, profile_category, " +
  "category_consent, category_consent_at";

export const TRIP_COLUMNS =
  "id, user_id, member_id, title, description, countries, locations, classifications, start_date, end_date, " +
  "total_days, total_cost, difficulty, transport, is_public, status, created_at, updated_at, is_organised, organised_info";

export const TRIP_WITH_AUTHOR = `${TRIP_COLUMNS}, member:members!trips_member_id_fkey(id, full_name, avatar_url)`;

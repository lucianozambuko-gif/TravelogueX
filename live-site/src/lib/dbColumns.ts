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

/**
 * Listing columns everyone may read. Email and phone are for signed-in members
 * only (migration 20261219110000_listing_contacts_for_members.sql).
 */
export const LISTING_PUBLIC_COLUMNS =
  "id, owner_id, name, country, city, description, address, image, tier, status, created_at, updated_at, " +
  "category, website, submitted_at, reviewed_at, price_from, price_currency, price_unit, max_guests, min_nights, " +
  "duration_label, inclusions, cancellation_policy, photos, offer_text, offer_ends, accepts_enquiries, cuisine, dietary";

/** What a listing query selects: contact details too when someone is signed in. */
export const listingColumns = (signedIn: boolean) => (signedIn ? "*" : LISTING_PUBLIC_COLUMNS);

export const TRIP_COLUMNS =
  "id, user_id, member_id, title, description, countries, locations, classifications, start_date, end_date, " +
  "total_days, total_cost, difficulty, transport, is_public, status, created_at, updated_at, is_organised, organised_info";

export const TRIP_WITH_AUTHOR = `${TRIP_COLUMNS}, member:members!trips_member_id_fkey(id, full_name, avatar_url)`;

/**
 * The same columns plus cost_currency (migration 20261218090000). Until that
 * migration has run, reads fall back to the columns above and costs are
 * treated as USD; see withTripCostCurrency().
 */
export const TRIP_COLUMNS_WITH_CURRENCY = `${TRIP_COLUMNS}, cost_currency`;
export const TRIP_WITH_AUTHOR_AND_CURRENCY = `${TRIP_COLUMNS_WITH_CURRENCY}, member:members!trips_member_id_fkey(id, full_name, avatar_url)`;

/** True for the error Postgres/PostgREST gives when cost_currency doesn't exist yet. */
export function isMissingCostCurrency(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204" || /cost_currency/.test(error.message ?? "");
}

/**
 * Runs a trips query with cost_currency, and once more without it if the
 * database doesn't have the column yet.
 */
export async function withTripCostCurrency<T>(
  run: (columns: { plain: string; withAuthor: string }) => PromiseLike<{ data: T | null; error: any }>,
): Promise<{ data: T | null; error: any }> {
  const first = await run({ plain: TRIP_COLUMNS_WITH_CURRENCY, withAuthor: TRIP_WITH_AUTHOR_AND_CURRENCY });
  if (!isMissingCostCurrency(first.error)) return first;
  return run({ plain: TRIP_COLUMNS, withAuthor: TRIP_WITH_AUTHOR });
}

// ─────────────────────────────────────────────────────────────
// Booking.com affiliate integration
// ─────────────────────────────────────────────────────────────
// Every outbound link to booking.com routes through the helpers in this
// file so affiliate tracking (aid + label) is applied consistently and
// commission is credited to TraveloguéX.
//
// SETUP CHECKLIST (once approved as a Booking.com affiliate partner):
//   1. Add your Partner ID (aid) to `.env` as:
//        VITE_BOOKING_AFFILIATE_ID="1234567"
//      or set `BOOKING_AFFILIATE_ID` below as a fallback.
//   2. (Optional) Override the default label campaign prefix via:
//        VITE_BOOKING_LABEL_PREFIX="traveloguex"
//   3. Review Booking.com's Affiliate Terms — disclosure of the affiliate
//      relationship is required on-page (already implemented in the UI).
// ─────────────────────────────────────────────────────────────

const ENV_AID =
  (typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_BOOKING_AFFILIATE_ID) ||
  "";

const ENV_LABEL_PREFIX =
  (typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_BOOKING_LABEL_PREFIX) ||
  "traveloguex";

/**
 * Booking.com partner "aid", set with VITE_BOOKING_AFFILIATE_ID in the
 * hosting provider's environment settings (it is built into the site, so
 * redeploy after setting it). Empty until then: links still work, they just
 * earn no commission, and no placeholder id is sent to Booking.com.
 */
export const BOOKING_AFFILIATE_ID = ENV_AID.trim();
export const BOOKING_LABEL_PREFIX = ENV_LABEL_PREFIX;
export const BOOKING_IS_CONFIGURED = /^\d+$/.test(BOOKING_AFFILIATE_ID);

export type BookingCurrency = "USD" | "EUR" | "GBP" | "AUD" | "CAD" | "JPY" | "ZAR";
export type BookingLanguage = "en-us" | "en-gb" | "es" | "fr" | "de" | "it" | "pt";

/**
 * Booking.com `nflt` (native filters) semicolon-separated list.
 * Each entry is `key=value`; passing a value straight through preserves any
 * mapping the caller already computed (e.g. `ht_id=204`, `review_score=80`).
 */
export type BookingNflt = string[];

export type BookingSearchParams = {
  destination?: string;
  hotelName?: string;
  checkin?: string; // YYYY-MM-DD
  checkout?: string; // YYYY-MM-DD
  adults?: number;
  children?: number;
  childrenAges?: number[]; // ages 0–17, one per child
  rooms?: number;
  currency?: BookingCurrency;
  language?: BookingLanguage;
  /** Native filter entries appended as Booking's `nflt` param. */
  nflt?: BookingNflt;
  /** Sort order: e.g. `price`, `bayesian_review_score`, `popularity`. */
  order?: string;
  /** Booking destination id (from their location autocomplete). */
  destId?: string | number;
  /** Destination type: `city`, `region`, `country`, `district`, `landmark`, `hotel`. */
  destType?: "city" | "region" | "country" | "district" | "landmark" | "hotel";
  /** Travel purpose — improves relevance of results. */
  travelPurpose?: "leisure" | "business";
  /**
   * Free-form tracking label suffix (e.g. "hero", "card:kyoto-machiya").
   * Combined with the campaign prefix + page slug into the final `label` param.
   */
  label?: string;
  /** Page slug where the click originated (e.g. "accommodation", "home"). */
  source?: string;
};


/**
 * Build a tracking label that Booking.com surfaces in the affiliate
 * dashboard so you can attribute commission back to a specific
 * page/section/property.
 *
 * Format: `<prefix>-<source>-<label>`  (dashes only, lowercase, ≤ 100 chars).
 * Booking's `label` accepts up to ~200 chars; 100 keeps dashboards tidy.
 */
export function buildBookingLabel(source?: string, label?: string) {
  return [BOOKING_LABEL_PREFIX, source, label]
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

function baseParams({
  currency = "USD",
  language = "en-us",
  source,
  label,
}: Pick<BookingSearchParams, "currency" | "language" | "source" | "label">) {
  const q = new URLSearchParams();
  if (BOOKING_IS_CONFIGURED) q.set("aid", BOOKING_AFFILIATE_ID);
  q.set("label", buildBookingLabel(source, label));
  q.set("selected_currency", currency);
  q.set("lang", language);
  return q;
}

function applySearchParams(q: URLSearchParams, p: BookingSearchParams) {
  const ss = p.hotelName || p.destination;
  if (ss) q.set("ss", ss);
  if (p.destId != null) q.set("dest_id", String(p.destId));
  if (p.destType) q.set("dest_type", p.destType);
  if (p.checkin) q.set("checkin", p.checkin);
  if (p.checkout) q.set("checkout", p.checkout);
  q.set("group_adults", String(Math.max(1, p.adults ?? 2)));
  const kidCount = Math.max(0, p.children ?? 0);
  q.set("group_children", String(kidCount));
  q.set("no_rooms", String(Math.max(1, p.rooms ?? 1)));
  if (kidCount > 0) {
    // Booking requires one `age` param per child (0–17). If the caller
    // hasn't collected ages yet, default them to 8 so the deep link still
    // resolves without Booking prompting the user again.
    const ages = (p.childrenAges && p.childrenAges.length === kidCount)
      ? p.childrenAges
      : Array.from({ length: kidCount }, (_, i) => p.childrenAges?.[i] ?? 8);
    for (const age of ages) q.append("age", String(Math.max(0, Math.min(17, age))));
  }
  if (p.travelPurpose) q.set("sb_travel_purpose", p.travelPurpose);
  if (p.nflt && p.nflt.length) {
    // Booking joins native filters with ";" — do NOT URL-encode the joiner.
    q.set("nflt", p.nflt.join(";"));
  }
  if (p.order) q.set("order", p.order);
  // Nudge Booking.com to open the map/list view with our params applied.
  q.set("sb", "1");
  q.set("src", "index");
}


/**
 * Full Booking.com search URL. Use for the hero search box, empty-state
 * fallbacks and any "Search Booking.com" CTA.
 */
export function bookingSearchUrl(params: BookingSearchParams = {}) {
  const q = baseParams(params);
  applySearchParams(q, params);
  return `https://www.booking.com/searchresults.html?${q.toString()}`;
}

/**
 * Deep-link to a specific property. If you later capture Booking.com's
 * numeric `hotel_id` per property, prefer `bookingHotelUrlById`.
 */
export function bookingPropertyUrl(params: BookingSearchParams) {
  return bookingSearchUrl(params);
}

/**
 * Once you know a property's Booking.com hotel_id and URL slug, this is
 * the highest-converting deep link (skips the search results page).
 */
export function bookingHotelUrlById({
  hotelSlug,
  ...rest
}: BookingSearchParams & { hotelSlug: string }) {
  const q = baseParams(rest);
  applySearchParams(q, rest);
  return `https://www.booking.com/hotel/${encodeURIComponent(hotelSlug)}.html?${q.toString()}`;
}

/** Shared rel attribute for compliant outbound affiliate links. */
export const BOOKING_LINK_REL = "noopener noreferrer sponsored nofollow";

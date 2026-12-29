// Extra fields for each kind of listing: room types and check-in for stays, routes and
// timetables for transport, opening hours for attractions, meeting points for tours.
// Kept in cbt_listings.details (jsonb, migration 20261229110000_listing_details.sql).
import { supabase } from "@/integrations/supabase/client";
import { isFoodCategory, isStayCategory, LISTING_CATEGORIES } from "@/lib/companyListings";

export type DetailKind = "text" | "textarea" | "number" | "time" | "select" | "multi";

export type DetailField = {
  key: string;
  label: string;
  kind: DetailKind;
  options?: string[];
  placeholder?: string;
  /** Shown after a number, e.g. "seats". */
  unit?: string;
};

export type ListingDetails = Record<string, string | string[]>;

export const MAX_DETAIL_TEXT = 120;
export const MAX_DETAIL_TEXTAREA = 600;
export const MAX_DETAIL_NUMBER = 100_000;

const YES_NO = ["Yes", "No"];

const STAY_AMENITIES = [
  "Wi-Fi", "Parking", "Breakfast included", "Restaurant on site", "Swimming pool", "Air conditioning",
  "Self-catering kitchen", "Laundry", "Airport shuttle", "Wheelchair access", "Family rooms", "Pets allowed",
];
const CAMP_AMENITIES = ["Electric hook-ups", "Hot showers", "Braai or fire pits", "Shop on site", "Shade", "Wi-Fi", "Pets allowed"];
const VISIT_FEATURES = [
  "Wheelchair access", "Step-free", "Family friendly", "Parking", "Guided tours available",
  "Audio guide", "Café or restaurant", "Gift shop", "Toilets", "Photography allowed",
];

const ROUTE: DetailField[] = [
  { key: "route_from", label: "From", kind: "text", placeholder: "e.g. Johannesburg" },
  { key: "route_to", label: "To", kind: "text", placeholder: "e.g. Durban" },
  { key: "stops", label: "Stops on the way (one per line)", kind: "textarea" },
  { key: "schedule", label: "Timetable", kind: "textarea", placeholder: "e.g. Daily at 07:00 and 15:00" },
];

const TOUR: DetailField[] = [
  { key: "meeting_point", label: "Meeting point", kind: "text", placeholder: "e.g. Hotel pick-up, or the main gate" },
  { key: "start_times", label: "Start times", kind: "text", placeholder: "e.g. 08:00 and 14:00" },
  { key: "difficulty", label: "Fitness level", kind: "select", options: ["Easy", "Moderate", "Challenging"] },
  { key: "group_size", label: "Largest group", kind: "number", unit: "people" },
  { key: "languages", label: "Languages", kind: "text", placeholder: "e.g. English, isiZulu" },
  { key: "what_to_bring", label: "What to bring", kind: "textarea" },
];

const FIELDS_BY_CATEGORY: Record<string, DetailField[]> = {
  // Places to stay
  hotel: [
    { key: "star_rating", label: "Star grading", kind: "select", options: ["1 star", "2 stars", "3 stars", "4 stars", "5 stars", "Not graded"] },
  ],
  resort: [
    { key: "star_rating", label: "Star grading", kind: "select", options: ["1 star", "2 stars", "3 stars", "4 stars", "5 stars", "Not graded"] },
  ],
  campsite: [
    { key: "pitches", label: "Number of sites", kind: "number", unit: "sites" },
    { key: "pitch_types", label: "Kinds of site", kind: "multi", options: ["Tents", "Caravans", "Camper vans", "Chalets or huts", "Glamping tents"] },
    { key: "amenities", label: "Facilities", kind: "multi", options: CAMP_AMENITIES },
  ],

  // Transport
  car_rental: [
    { key: "vehicle_types", label: "Vehicles (one per line)", kind: "textarea", placeholder: "e.g. Small hatchback\n4x4 double cab" },
    { key: "transmission", label: "Gearbox", kind: "select", options: ["Manual", "Automatic", "Both"] },
    { key: "driver", label: "Driver", kind: "select", options: ["Self-drive", "With a driver", "Both"] },
    { key: "min_driver_age", label: "Youngest driver", kind: "number", unit: "years" },
    { key: "pickup_locations", label: "Pick-up places (one per line)", kind: "textarea" },
    { key: "cross_border", label: "Can cross borders", kind: "select", options: YES_NO },
  ],
  transfer: [
    { key: "service_area", label: "Area you cover", kind: "text", placeholder: "e.g. Cape Town and the Winelands" },
    { key: "vehicle", label: "Vehicle", kind: "text", placeholder: "e.g. 7-seat minibus" },
    { key: "seats", label: "Seats", kind: "number", unit: "seats" },
    { key: "airport_transfers", label: "Airport transfers", kind: "select", options: YES_NO },
    { key: "hours", label: "Hours", kind: "text", placeholder: "e.g. 24 hours" },
  ],
  bus_coach: [
    ...ROUTE,
    { key: "travel_class", label: "Classes", kind: "text", placeholder: "e.g. Standard, Luxury" },
    { key: "seats", label: "Seats", kind: "number", unit: "seats" },
    { key: "luggage", label: "Luggage allowed", kind: "text", placeholder: "e.g. 2 bags of 20 kg" },
  ],
  rail: [
    ...ROUTE,
    { key: "travel_class", label: "Classes", kind: "text", placeholder: "e.g. Economy, Sleeper" },
    { key: "luggage", label: "Luggage allowed", kind: "text" },
  ],
  boat_ferry: [
    ...ROUTE,
    { key: "vessel", label: "Boat or ship", kind: "text", placeholder: "e.g. 40-seat catamaran" },
    { key: "seats", label: "Passengers", kind: "number", unit: "people" },
    { key: "cabins", label: "Cabins", kind: "select", options: ["No cabins", "Cabins available"] },
  ],
  flight: [
    ...ROUTE,
    { key: "aircraft", label: "Aircraft", kind: "text", placeholder: "e.g. 12-seat Cessna Caravan" },
    { key: "baggage", label: "Baggage allowed", kind: "text", placeholder: "e.g. 15 kg soft bag" },
  ],

  // Things to do
  attraction: [
    { key: "opening_hours", label: "Opening hours", kind: "textarea", placeholder: "e.g. Mon to Fri 08:00 to 17:00" },
    { key: "best_time", label: "Best time to visit", kind: "text" },
    { key: "visit_length", label: "Time to allow", kind: "text", placeholder: "e.g. 2 to 3 hours" },
    { key: "ages", label: "Ages", kind: "text", placeholder: "e.g. All ages, or 12 and over" },
    { key: "booking_needed", label: "Booking needed", kind: "select", options: ["No", "Recommended", "Yes"] },
    { key: "features", label: "On site", kind: "multi", options: VISIT_FEATURES },
  ],
  museum_heritage: [
    { key: "opening_hours", label: "Opening hours", kind: "textarea" },
    { key: "visit_length", label: "Time to allow", kind: "text", placeholder: "e.g. 1 to 2 hours" },
    { key: "guided_tours", label: "Guided tours", kind: "text", placeholder: "e.g. Daily at 10:00 and 14:00" },
    { key: "booking_needed", label: "Booking needed", kind: "select", options: ["No", "Recommended", "Yes"] },
    { key: "features", label: "On site", kind: "multi", options: VISIT_FEATURES },
  ],
  entertainment: [
    { key: "opening_hours", label: "Opening hours or show times", kind: "textarea" },
    { key: "ages", label: "Ages", kind: "text", placeholder: "e.g. 18 and over" },
    { key: "capacity", label: "Capacity", kind: "number", unit: "people" },
    { key: "booking_needed", label: "Booking needed", kind: "select", options: ["No", "Recommended", "Yes"] },
    { key: "features", label: "On site", kind: "multi", options: VISIT_FEATURES },
  ],

  // Tours and packages
  tour: TOUR,
  excursion: TOUR,
  experience: TOUR,
  cultural: TOUR,
  travel_package: [
    { key: "destinations", label: "Places on the trip (one per line)", kind: "textarea" },
    { key: "nights", label: "Nights", kind: "number", unit: "nights" },
    { key: "departures", label: "Departure dates", kind: "text", placeholder: "e.g. Every Saturday, or 12 Mar" },
    { key: "transport_included", label: "Transport included", kind: "select", options: ["Flights and transfers", "Transfers only", "Not included"] },
    { key: "meals", label: "Meals", kind: "select", options: ["All meals", "Breakfast and dinner", "Breakfast only", "Not included"] },
    { key: "group_size", label: "Largest group", kind: "number", unit: "people" },
  ],
};

/** Fields every stay shares, before any extra fields for its kind. */
const STAY_FIELDS: DetailField[] = [
  { key: "room_types", label: "Rooms or units (one per line)", kind: "textarea", placeholder: "e.g. Double room\nFamily room for 4" },
  { key: "check_in", label: "Check-in from", kind: "time" },
  { key: "check_out", label: "Check-out by", kind: "time" },
  { key: "amenities", label: "Amenities", kind: "multi", options: STAY_AMENITIES },
];

/** Fields every food business shares. */
const FOOD_FIELDS: DetailField[] = [
  { key: "opening_hours", label: "Opening hours", kind: "textarea", placeholder: "e.g. Tue to Sun 11:00 to 22:00" },
  { key: "reservations", label: "Reservations", kind: "select", options: ["Not needed", "Recommended", "Needed"] },
  { key: "seats", label: "Seats", kind: "number", unit: "seats" },
];

/** The extra fields a listing of this category asks for, in order. */
export function fieldsFor(category?: string | null): DetailField[] {
  const c = category ?? "";
  if (isStayCategory(c)) {
    const extra = FIELDS_BY_CATEGORY[c] ?? [];
    // A campsite lists facilities instead of the general amenities.
    const base = c === "campsite" ? STAY_FIELDS.filter((f) => f.key !== "amenities") : STAY_FIELDS;
    return [...base, ...extra];
  }
  if (isFoodCategory(c)) return FOOD_FIELDS;
  return FIELDS_BY_CATEGORY[c] ?? [];
}

const maxFor = (f: DetailField) => (f.kind === "textarea" ? MAX_DETAIL_TEXTAREA : MAX_DETAIL_TEXT);

/** Keeps only this category's fields, trimmed, with choices from their lists. Empty fields are dropped. */
export function cleanDetails(category: string, input: ListingDetails | null | undefined): ListingDetails {
  const out: ListingDetails = {};
  if (!input || typeof input !== "object") return out;
  for (const f of fieldsFor(category)) {
    const v = input[f.key];
    if (f.kind === "multi") {
      const picked = Array.isArray(v) ? v.filter((x) => f.options?.includes(x)) : [];
      if (picked.length) out[f.key] = [...new Set(picked)];
      continue;
    }
    if (typeof v !== "string" || !v.trim()) continue;
    const s = v.trim();
    if (f.kind === "select" && !f.options?.includes(s)) continue;
    if (f.kind === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) continue;
    out[f.key] = s;
  }
  return out;
}

/** What's wrong with each detail field, by key. */
export function validateDetails(category: string, d: ListingDetails): Record<string, string> {
  const e: Record<string, string> = {};
  for (const f of fieldsFor(category)) {
    const v = d[f.key];
    if (typeof v !== "string" || !v.trim()) continue;
    if (v.trim().length > maxFor(f)) e[f.key] = `Keep it under ${maxFor(f)} characters.`;
    if (f.kind === "number") {
      const n = Number(v.trim());
      if (!Number.isInteger(n) || n < 0 || n > MAX_DETAIL_NUMBER) e[f.key] = "Use a whole number.";
    }
    if (f.kind === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim())) e[f.key] = "Pick a time.";
  }
  return e;
}

/** One line per filled field, for the listing page. */
export function detailLines(category: string, d: ListingDetails | null | undefined): { label: string; value: string; list: boolean }[] {
  const clean = cleanDetails(category, d);
  return fieldsFor(category)
    .filter((f) => clean[f.key] !== undefined)
    .map((f) => {
      const v = clean[f.key];
      if (Array.isArray(v)) return { label: f.label.replace(/ \(one per line\)$/, ""), value: v.join(", "), list: false };
      const value = f.kind === "number" && f.unit ? `${v} ${f.unit}` : v;
      return { label: f.label.replace(/ \(one per line\)$/, ""), value, list: f.kind === "textarea" };
    });
}

/** True when the database doesn't have the details column yet. */
const isMissingDetails = (error: { code?: string; message?: string } | null | undefined) =>
  !!error && (/details/.test(error.message ?? "") || error.code === "42703" || error.code === "PGRST204");

/**
 * Saves a listing's details in their own write, so the rest of the listing still saves
 * before migration 20261229110000_listing_details.sql has run.
 */
export async function saveListingDetails(listingId: string, category: string, details: ListingDetails): Promise<{ error: string | null }> {
  const { error } = await (supabase.from("cbt_listings") as never as {
    update: (v: unknown) => { eq: (c: string, v: string) => PromiseLike<{ error: { code?: string; message?: string } | null }> };
  })
    .update({ details: cleanDetails(category, details) })
    .eq("id", listingId);
  if (error && !isMissingDetails(error)) return { error: error.message ?? "Could not save the extra details." };
  return { error: null };
}

/** Reads one listing's details; empty when the column doesn't exist yet. */
export async function loadListingDetails(listingId: string): Promise<ListingDetails> {
  const { data, error } = await (supabase.from("cbt_listings") as never as {
    select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: { details?: unknown } | null; error: unknown }> } };
  })
    .select("details")
    .eq("id", listingId)
    .maybeSingle();
  if (error || !data || !data.details || typeof data.details !== "object") return {};
  return data.details as ListingDetails;
}

/** Every category key used anywhere above, for tests and the migration check. */
export const DETAIL_CATEGORIES = LISTING_CATEGORIES.map((c) => c.id);

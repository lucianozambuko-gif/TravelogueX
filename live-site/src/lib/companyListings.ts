// Company listings in the community tourism directory and the food pages: shared labels and checks.
// The database enforces the same rules (migrations 20261212100000_company_listings and 20261226131000_food_tourism).

export type ListingStatus = "draft" | "pending" | "changes_requested" | "published" | "archived";
export type FoodCategory =
  | "restaurant" | "cafe_bakery" | "food_market" | "winery" | "food_producer"
  | "cooking_class" | "food_tour" | "food_festival" | "community_food";
export type ListingCategory =
  | "homestay" | "guesthouse" | "eco_lodge" | "hotel" | "resort" | "hostel" | "campsite"
  | "tour" | "experience" | "cultural" | "excursion" | "attraction" | "museum_heritage" | "entertainment"
  | "travel_package"
  | "car_rental" | "transfer" | "bus_coach" | "rail" | "boat_ferry" | "flight"
  | "other" | FoodCategory;

export type ListingGroup = "stay" | "do" | "transport";
export const LISTING_GROUP_LABELS: Record<ListingGroup, string> = {
  stay: "Places to stay",
  do: "Tours, attractions and community projects",
  transport: "Transport",
};

export const LISTING_CATEGORIES: { id: ListingCategory; label: string; group: ListingGroup }[] = [
  { id: "hotel", label: "Hotel", group: "stay" },
  { id: "resort", label: "Resort", group: "stay" },
  { id: "guesthouse", label: "Guesthouse or B&B", group: "stay" },
  { id: "hostel", label: "Hostel or backpackers", group: "stay" },
  { id: "homestay", label: "Homestay", group: "stay" },
  { id: "eco_lodge", label: "Lodge, eco-lodge or camp", group: "stay" },
  { id: "campsite", label: "Campsite or caravan park", group: "stay" },
  { id: "tour", label: "Guided tour or trek", group: "do" },
  { id: "excursion", label: "Day trip or adventure excursion", group: "do" },
  { id: "travel_package", label: "Travel package or holiday", group: "do" },
  { id: "experience", label: "Local experience", group: "do" },
  { id: "cultural", label: "Cultural or craft project", group: "do" },
  { id: "attraction", label: "Attraction, park or nature site", group: "do" },
  { id: "museum_heritage", label: "Museum or heritage site", group: "do" },
  { id: "entertainment", label: "Entertainment venue or event", group: "do" },
  { id: "car_rental", label: "Car hire", group: "transport" },
  { id: "transfer", label: "Taxi, shuttle or airport transfer", group: "transport" },
  { id: "bus_coach", label: "Bus or coach", group: "transport" },
  { id: "rail", label: "Train or railway", group: "transport" },
  { id: "boat_ferry", label: "Ferry, boat or cruise", group: "transport" },
  { id: "flight", label: "Flight or air charter", group: "transport" },
  { id: "other", label: "Other", group: "do" },
];

/** Food tourism: places to eat and drink show on /restaurants, things to do on /food-experiences. */
export const FOOD_CATEGORIES: { id: FoodCategory; label: string; group: "eat" | "do" }[] = [
  { id: "restaurant", label: "Restaurant", group: "eat" },
  { id: "cafe_bakery", label: "Cafe or bakery", group: "eat" },
  { id: "food_market", label: "Food market", group: "eat" },
  { id: "winery", label: "Winery, brewery or distillery", group: "eat" },
  { id: "food_producer", label: "Farm or food producer", group: "do" },
  { id: "cooking_class", label: "Cooking class", group: "do" },
  { id: "food_tour", label: "Food tour or tasting", group: "do" },
  { id: "food_festival", label: "Food festival or event", group: "do" },
  { id: "community_food", label: "Community food experience", group: "do" },
];

export const isFoodCategory = (c?: string | null) => FOOD_CATEGORIES.some((f) => f.id === c);
export const foodGroup = (c?: string | null) => FOOD_CATEGORIES.find((f) => f.id === c)?.group ?? null;
/** Transport listings have their own page, /transport. */
export const TRANSPORT_CATEGORIES: ListingCategory[] = ["car_rental", "transfer", "bus_coach", "rail", "boat_ferry", "flight"];
/** Attractions, museums, entertainment, excursions and packages show on /things-to-do. */
export const THINGS_TO_DO_CATEGORIES: ListingCategory[] = ["attraction", "museum_heritage", "entertainment", "excursion", "travel_package"];
/** Hotels, resorts and hostels show with stays on /accommodation, not in the community directory. */
export const BUSINESS_STAY_CATEGORIES: ListingCategory[] = ["hotel", "resort", "hostel"];
export const isTransportCategory = (c?: string | null) => TRANSPORT_CATEGORIES.includes((c ?? "") as ListingCategory);
export const isThingToDoCategory = (c?: string | null) => THINGS_TO_DO_CATEGORIES.includes((c ?? "") as ListingCategory);

/**
 * The community tourism directory leaves food businesses to the food pages (except community
 * food projects), transport to /transport, attractions and packages to /things-to-do, and
 * hotels, resorts and hostels to /accommodation.
 */
export const inCommunityDirectory = (c?: string | null) =>
  (!isFoodCategory(c) || c === "community_food") &&
  !isTransportCategory(c) &&
  !isThingToDoCategory(c) &&
  !BUSINESS_STAY_CATEGORIES.includes((c ?? "") as ListingCategory);
/** The directory a listing shows in. */
export const directoryFor = (c?: string | null): { path: string; label: string } =>
  isStayCategory(c)
    ? { path: "/accommodation", label: "All stays" }
    : isTransportCategory(c)
      ? { path: "/transport", label: "Transport" }
      : isThingToDoCategory(c)
        ? { path: "/things-to-do", label: "Things to do" }
        : foodGroup(c) === "eat"
          ? { path: "/restaurants", label: "Restaurants and places to eat" }
          : foodGroup(c) === "do"
            ? { path: "/food-experiences", label: "Food experiences" }
            : { path: "/community-tourism", label: "Community tourism" };

export type DietaryId = "vegetarian" | "vegan" | "halal" | "kosher" | "gluten_free" | "dairy_free" | "nut_free";
export const DIETARY_OPTIONS: { id: DietaryId; label: string }[] = [
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "halal", label: "Halal" },
  { id: "kosher", label: "Kosher" },
  { id: "gluten_free", label: "Gluten free" },
  { id: "dairy_free", label: "Dairy free" },
  { id: "nut_free", label: "Nut free" },
];
export const dietaryLabel = (id: string) => DIETARY_OPTIONS.find((d) => d.id === id)?.label ?? "";
export const MAX_CUISINE = 80;

export const categoryLabel = (id?: string | null) =>
  [...LISTING_CATEGORIES, ...FOOD_CATEGORIES].find((c) => c.id === id)?.label ?? "Local experience";

/** Most listings a member can have that aren't hidden. Matches the database. */
export const MAX_OPEN_LISTINGS = 10;
export const MIN_DESCRIPTION = 60;
export const MAX_DESCRIPTION = 4000;

export const STATUS_INFO: Record<ListingStatus, { label: string; text: string; tone: "wait" | "live" | "fix" | "off" }> = {
  draft: { label: "Draft", text: "Not sent yet.", tone: "off" },
  pending: { label: "Waiting for review", text: "Our team checks new listings and edits, usually within 2 working days.", tone: "wait" },
  changes_requested: { label: "Needs changes", text: "Our team asked for a change before it can go live.", tone: "fix" },
  published: { label: "Live", text: "Travellers can find it on the site.", tone: "live" },
  archived: { label: "Hidden", text: "Not shown on the site.", tone: "off" },
};

export const statusInfo = (s?: string | null) => STATUS_INFO[(s as ListingStatus) ?? "pending"] ?? STATUS_INFO.pending;

export type ListingDraft = {
  name: string;
  category: string;
  country: string;
  city: string;
  description: string;
  address: string;
  email: string;
  email2: string;
  phone: string;
  website: string;
  image: string;
  /** Price as typed, e.g. "650". Empty means "ask for a price". */
  priceFrom: string;
  priceCurrency: string;
  priceUnit: string;
  maxGuests: string;
  minNights: string;
  durationLabel: string;
  /** One item per line in the form. */
  inclusions: string;
  cancellationPolicy: string;
  /** Extra photos, after the main one. */
  photos: string[];
  offerText: string;
  /** YYYY-MM-DD or empty. */
  offerEnds: string;
  acceptsEnquiries: boolean;
  /** Food listings only. */
  cuisine: string;
  dietary: string[];
  /** Extra fields for this kind of listing (src/lib/listingDetails.ts). Saved in their own write. */
  details: Record<string, string | string[]>;
};

export const EMPTY_DRAFT: ListingDraft = {
  name: "",
  category: "experience",
  country: "",
  city: "",
  description: "",
  address: "",
  email: "",
  email2: "",
  phone: "",
  website: "",
  image: "",
  priceFrom: "",
  priceCurrency: "ZAR",
  priceUnit: "",
  maxGuests: "",
  minNights: "",
  durationLabel: "",
  inclusions: "",
  cancellationPolicy: "",
  photos: [],
  offerText: "",
  offerEnds: "",
  acceptsEnquiries: true,
  cuisine: "",
  dietary: [],
  details: {},
};

/** Stays are booked by the night (check-in and check-out); everything else by the day. */
export const STAY_CATEGORIES: ListingCategory[] = LISTING_CATEGORIES.filter((c) => c.group === "stay").map((c) => c.id);
export const isStayCategory = (c?: string | null) => STAY_CATEGORIES.includes((c ?? "") as ListingCategory);

export type PriceUnit = "night" | "person_night" | "person" | "group" | "day";
export const PRICE_UNITS: { id: PriceUnit; label: string }[] = [
  { id: "night", label: "per night" },
  { id: "person_night", label: "per person per night" },
  { id: "person", label: "per person" },
  { id: "group", label: "per group" },
  { id: "day", label: "per day" },
];
export const priceUnitLabel = (u?: string | null) => PRICE_UNITS.find((p) => p.id === u)?.label ?? "";
/** The unit a new listing of this type starts with: car hire by the day, stays by the night. */
export const defaultPriceUnit = (category: string): PriceUnit =>
  isStayCategory(category) ? "night" : category === "car_rental" ? "day" : "person";

export const LISTING_CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "BWP", "NAD", "ZMW", "KES", "TZS", "UGX", "MZN", "LSL", "SZL"];

/** Matches the database limits. */
export const MAX_EXTRA_PHOTOS = 7;
export const MAX_INCLUSIONS = 12;
export const MAX_INCLUSION_LENGTH = 80;
export const MAX_OFFER_TEXT = 140;
export const MAX_CANCELLATION = 1000;

/** "Breakfast\nWi-Fi" -> ["Breakfast", "Wi-Fi"], dropping empty lines. */
export function splitInclusions(text: string): string[] {
  return text
    .split(/\r?\n|;/)
    .map((x) => x.trim().replace(/^[-*•]\s*/, ""))
    .filter(Boolean);
}

/** "From ZAR 650 per night". Empty when there's no price. */
export function formatListingPrice(
  price: number | null | undefined,
  currency: string | null | undefined,
  unit: string | null | undefined,
): string {
  if (price == null || !Number.isFinite(Number(price))) return "";
  const cur = /^[A-Z]{3}$/.test(currency ?? "") ? (currency as string) : "ZAR";
  let amount: string;
  try {
    const digits = Number(price) % 1 === 0 ? 0 : 2;
    amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: cur,
      currencyDisplay: "code",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(price));
  } catch {
    amount = `${cur} ${Number(price).toFixed(0)}`;
  }
  // Intl puts a non-breaking space after the code; keep it readable everywhere.
  amount = amount.replace(/\u00a0/g, " ");
  const label = priceUnitLabel(unit);
  return Number(price) === 0 ? "Free" : `From ${amount}${label ? ` ${label}` : ""}`;
}

/**
 * The listing's price as the host set it, plus about how much that is in the
 * visitor's currency when theirs is different: "From USD 70 per night (about ZAR 1,300)".
 * `convert` and `format` come from useCurrency().
 */
export function formatListingPriceForVisitor(
  price: number | null | undefined,
  currency: string | null | undefined,
  unit: string | null | undefined,
  visitorCurrency: string,
  convert: (amount: number, from: string) => number,
  format: (amount: number) => string,
): string {
  const base = formatListingPrice(price, currency, unit);
  if (!base || Number(price) === 0) return base;
  const cur = /^[A-Z]{3}$/.test(currency ?? "") ? (currency as string) : "ZAR";
  if (!visitorCurrency || visitorCurrency.toUpperCase() === cur) return base;
  const converted = convert(Number(price), cur);
  if (!Number.isFinite(converted) || converted <= 0) return base;
  const rounded = converted >= 1000 ? Math.round(converted / 10) * 10 : Math.round(converted);
  return `${base} (about ${format(rounded)})`;
}

/** Is the offer still running on this day (YYYY-MM-DD)? No end date means yes. */
export function offerIsLive(offerText?: string | null, offerEnds?: string | null, today = isoToday()): boolean {
  if (!offerText || !offerText.trim()) return false;
  return !offerEnds || offerEnds >= today;
}

export function isoToday(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Adds https:// when someone types "example.com". Empty stays empty. */
export function normaliseWebsite(v: string): string {
  const t = v.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Field errors for the listing form, keyed by field. Empty object means it can be sent. */
export function validateListing(d: ListingDraft): Partial<Record<keyof ListingDraft, string>> {
  const e: Partial<Record<keyof ListingDraft, string>> = {};
  const name = d.name.trim();
  if (name.length < 2) e.name = "Add the name travellers will see.";
  else if (name.length > 120) e.name = "Keep the name under 120 characters.";
  if (![...LISTING_CATEGORIES, ...FOOD_CATEGORIES].some((c) => c.id === d.category)) e.category = "Pick a type.";
  if (isFoodCategory(d.category) && d.cuisine.trim().length > MAX_CUISINE)
    e.cuisine = `Keep the cuisine under ${MAX_CUISINE} characters.`;
  if (!d.country.trim()) e.country = "Pick the country.";
  if (d.city.trim().length > 80) e.city = "Keep the town or area under 80 characters.";
  const desc = d.description.trim();
  if (desc.length < MIN_DESCRIPTION)
    e.description = `Tell travellers a bit more (at least ${MIN_DESCRIPTION} characters, you have ${desc.length}).`;
  else if (desc.length > MAX_DESCRIPTION) e.description = `Keep it under ${MAX_DESCRIPTION} characters.`;
  if (d.address.trim().length > 300) e.address = "Keep the address under 300 characters.";
  if (!d.email.trim() && !d.phone.trim()) e.email = "Add an email or a phone number so travellers can reach you.";
  if (d.email.trim() && !EMAIL_RE.test(d.email.trim())) e.email = "That email doesn't look right.";
  if (d.email2.trim() && !EMAIL_RE.test(d.email2.trim())) e.email2 = "That email doesn't look right.";
  if (d.phone.trim().length > 40) e.phone = "That phone number is too long.";
  const site = normaliseWebsite(d.website);
  if (site) {
    try {
      const u = new URL(site);
      if (!u.hostname.includes(".")) e.website = "That web address doesn't look right.";
    } catch {
      e.website = "That web address doesn't look right.";
    }
    if (site.length > 300) e.website = "That web address is too long.";
  }
  const price = d.priceFrom.trim().replace(",", ".");
  if (price) {
    const n = Number(price);
    if (!Number.isFinite(n) || n < 0) e.priceFrom = "Type the price as a number, like 650.";
    else if (n > 10_000_000) e.priceFrom = "That price is too high.";
    else if (!PRICE_UNITS.some((u) => u.id === d.priceUnit)) e.priceUnit = "Pick what the price covers.";
  }
  if (!/^[A-Z]{3}$/.test(d.priceCurrency)) e.priceCurrency = "Pick a currency.";
  const guests = d.maxGuests.trim();
  if (guests && !(Number.isInteger(Number(guests)) && Number(guests) >= 1 && Number(guests) <= 500))
    e.maxGuests = "Use a whole number from 1 to 500.";
  const nights = d.minNights.trim();
  if (nights && !(Number.isInteger(Number(nights)) && Number(nights) >= 1 && Number(nights) <= 60))
    e.minNights = "Use a whole number of nights from 1 to 60.";
  if (d.durationLabel.trim().length > 60) e.durationLabel = "Keep the length under 60 characters.";
  const inc = splitInclusions(d.inclusions);
  if (inc.length > MAX_INCLUSIONS) e.inclusions = `List up to ${MAX_INCLUSIONS} things.`;
  else if (inc.some((x) => x.length > MAX_INCLUSION_LENGTH))
    e.inclusions = `Keep each line under ${MAX_INCLUSION_LENGTH} characters.`;
  if (d.cancellationPolicy.trim().length > MAX_CANCELLATION)
    e.cancellationPolicy = `Keep it under ${MAX_CANCELLATION} characters.`;
  if (d.photos.length > MAX_EXTRA_PHOTOS) e.photos = `Add up to ${MAX_EXTRA_PHOTOS} extra photos.`;
  if (d.offerText.trim().length > MAX_OFFER_TEXT) e.offerText = `Keep the offer under ${MAX_OFFER_TEXT} characters.`;
  if (d.offerEnds && !/^\d{4}-\d{2}-\d{2}$/.test(d.offerEnds)) e.offerEnds = "Pick a date.";
  if (d.offerEnds && !d.offerText.trim()) e.offerText = "Describe the offer, or clear the end date.";
  return e;
}

/** The row sent to Supabase. Empty optional fields become null. */
export function toListingRow(d: ListingDraft) {
  const opt = (v: string) => (v.trim() ? v.trim() : null);
  return {
    name: d.name.trim(),
    category: d.category,
    country: d.country.trim(),
    city: d.city.trim(),
    description: d.description.trim(),
    address: opt(d.address),
    email: opt(d.email),
    email2: opt(d.email2),
    phone: opt(d.phone),
    website: opt(normaliseWebsite(d.website)),
    image: opt(d.image),
    price_from: d.priceFrom.trim() ? Number(d.priceFrom.trim().replace(",", ".")) : null,
    price_currency: d.priceCurrency,
    price_unit: d.priceFrom.trim() ? d.priceUnit : null,
    max_guests: d.maxGuests.trim() ? Number(d.maxGuests.trim()) : null,
    min_nights: isStayCategory(d.category) && d.minNights.trim() ? Number(d.minNights.trim()) : null,
    duration_label: d.durationLabel.trim(),
    inclusions: splitInclusions(d.inclusions),
    cancellation_policy: d.cancellationPolicy.trim(),
    photos: d.photos.slice(0, MAX_EXTRA_PHOTOS),
    offer_text: d.offerText.trim(),
    offer_ends: d.offerEnds || null,
    accepts_enquiries: d.acceptsEnquiries,
    cuisine: isFoodCategory(d.category) ? d.cuisine.trim() : "",
    dietary: isFoodCategory(d.category) ? d.dietary : [],
  };
}

/** Turns a database error into words for the member. */
export function listingErrorMessage(message?: string | null): string {
  const m = message ?? "";
  if (/cbt_listings_offer_check/.test(m)) return "One of the price, guest, photo or offer fields isn't valid. Please check and try again.";
  if (/cbt_listings_food_check/.test(m)) return "The cuisine or dietary choices aren't valid. Please check and try again.";
  if (/cbt_listings_fields_check/.test(m)) return "One of the fields is too long or isn't a web address. Please check and try again.";
  if (/row-level security/i.test(m)) return "You can only change your own listings.";
  return m || "Something went wrong. Please try again.";
}

/** Address of a listing's own page. */
export const listingPath = (id: string) => `/listing/${id}`;

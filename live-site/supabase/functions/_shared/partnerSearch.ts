// Accommodation & More: builds partner search links for stays, flights, car rentals and attractions,
// and reads Travelpayouts' answers. Shared by the partner-search Edge Function and the website
// (which uses the same links as a fallback when the function can't be reached). No Deno or browser
// APIs in here, so both can import it and the tests can run it.
//
// How tracking works: the partner-search function sends every candidate link for a search to
// Travelpayouts' partner link API (one request, up to 10 links) with TravelogueX's marker and
// project id. Travelpayouts converts only links of brands TravelogueX has joined; the first
// converted link in the order below is the one the visitor opens. So joining a brand in
// Travelpayouts is all it takes to start using it here, and nothing breaks if a brand is not joined.

export type SearchKind = "stays" | "flights" | "cars" | "attractions";

export const SEARCH_KINDS: SearchKind[] = ["stays", "flights", "cars", "attractions"];

/** The partner name a click is logged under in My bookings (see log_partner_click). */
export const CLICK_PARTNER: Record<SearchKind, string> = {
  stays: "hotels",
  flights: "flights",
  cars: "car_rental",
  attractions: "activities",
};

/** TravelogueX's own Travelpayouts short links, used when no searchable brand converts. */
export const FALLBACK_SHORT_LINKS = {
  kiwi: "https://kiwi.tpo.lu/aW6tdvrI",
  klook: "https://klook.tpo.lu/iQpFkKfp",
} as const;

export interface SearchInput {
  kind: SearchKind;
  /** Stays, car rentals, attractions: where. Flights: flying to. */
  destination: string;
  /** Flights: flying from. */
  origin: string;
  /** YYYY-MM-DD. Flights: departure. Cars: pick-up. */
  checkin: string;
  /** YYYY-MM-DD. Flights: return (empty for one way). Cars: drop-off. */
  checkout: string;
  adults: number;
  children: number;
  childrenAges: number[];
  rooms: number;
  currency: string;
  /** IATA codes for flights, when known. */
  originCode?: string;
  destinationCode?: string;
}

export interface Candidate {
  brand: string;
  name: string;
  url: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY"];

const clampInt = (v: unknown, min: number, max: number, dflt: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

const cleanText = (v: unknown, max = 80) =>
  Array.from(String(v ?? ""), (ch) => (ch.charCodeAt(0) < 32 || ch === "<" || ch === ">" ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const cleanDate = (v: unknown) => {
  const s = String(v ?? "").trim();
  if (!DATE_RE.test(s)) return "";
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? "" : s;
};

const cleanIata = (v: unknown) => {
  const s = String(v ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(s) ? s : "";
};

/** Checks and trims what a visitor sent. Returns null when the kind is unknown. */
export function cleanSearchInput(raw: unknown): SearchInput | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const kind = String(r.kind ?? "") as SearchKind;
  if (!SEARCH_KINDS.includes(kind)) return null;
  const children = clampInt(r.children, 0, 8, 0);
  const ages = Array.isArray(r.childrenAges) ? r.childrenAges : [];
  const currency = String(r.currency ?? "").toUpperCase();
  const checkin = cleanDate(r.checkin);
  let checkout = cleanDate(r.checkout);
  if (checkin && checkout && checkout <= checkin) checkout = "";
  return {
    kind,
    destination: cleanText(r.destination),
    origin: cleanText(r.origin),
    checkin,
    checkout,
    adults: clampInt(r.adults, 1, 9, 2),
    children,
    childrenAges: Array.from({ length: children }, (_, i) => clampInt(ages[i], 0, 17, 8)),
    rooms: clampInt(r.rooms, 1, 8, 1),
    currency: CURRENCIES.includes(currency) ? currency : "USD",
    originCode: cleanIata(r.originCode) || undefined,
    destinationCode: cleanIata(r.destinationCode) || undefined,
  };
}

const q = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
  return sp.toString();
};

/** DDMM as Aviasales writes dates in its search path. */
const ddmm = (iso: string) => `${iso.slice(8, 10)}${iso.slice(5, 7)}`;

/** Aviasales search path, e.g. JNB3012CPT02012 (2 adults). Null without both codes and a date. */
export function aviasalesPath(i: Pick<SearchInput, "originCode" | "destinationCode" | "checkin" | "checkout" | "adults" | "children">): string | null {
  if (!i.originCode || !i.destinationCode || !i.checkin) return null;
  const back = i.checkout ? ddmm(i.checkout) : "";
  const pax = `${i.adults}${i.children > 0 ? i.children : ""}`;
  return `/search/${i.originCode}${ddmm(i.checkin)}${i.destinationCode}${back}${pax}`;
}

function bookingComUrl(i: SearchInput): string {
  const sp = new URLSearchParams();
  if (i.destination) sp.set("ss", i.destination);
  if (i.checkin) sp.set("checkin", i.checkin);
  if (i.checkout) sp.set("checkout", i.checkout);
  sp.set("group_adults", String(i.adults));
  sp.set("group_children", String(i.children));
  sp.set("no_rooms", String(i.rooms));
  for (const a of i.childrenAges) sp.append("age", String(a));
  sp.set("selected_currency", i.currency);
  return `https://www.booking.com/searchresults.html?${sp.toString()}`;
}

/** Expedia-group search (Expedia, Hotels.com): children as 1_AGE per child in the first room. */
function expediaGroupUrl(host: string, i: SearchInput): string {
  return `https://${host}/Hotel-Search?${q({
    destination: i.destination || undefined,
    startDate: i.checkin || undefined,
    endDate: i.checkout || undefined,
    adults: i.adults,
    children: i.childrenAges.length ? i.childrenAges.map((a) => `1_${a}`).join(",") : undefined,
    rooms: i.rooms,
  })}`;
}

/** The links to try for a search, in the order TravelogueX prefers them. */
export function searchCandidates(i: SearchInput): Candidate[] {
  switch (i.kind) {
    case "stays":
      return [
        { brand: "booking", name: "Booking.com", url: bookingComUrl(i) },
        { brand: "expedia", name: "Expedia", url: expediaGroupUrl("www.expedia.com", i) },
        { brand: "hotels_com", name: "Hotels.com", url: expediaGroupUrl("www.hotels.com", i) },
        {
          brand: "vrbo",
          name: "Vrbo",
          url: `https://www.vrbo.com/search?${q({
            destination: i.destination || undefined,
            startDate: i.checkin || undefined,
            endDate: i.checkout || undefined,
            adults: i.adults,
          })}`,
        },
        { brand: "agoda", name: "Agoda", url: "https://www.agoda.com/" },
        { brand: "tripcom", name: "Trip.com", url: "https://www.trip.com/hotels/" },
        { brand: "hostelworld", name: "Hostelworld", url: "https://www.hostelworld.com/" },
      ];
    case "flights": {
      const list: Candidate[] = [];
      const path = aviasalesPath(i);
      list.push({ brand: "aviasales", name: "Aviasales", url: `https://www.aviasales.com${path ?? "/"}` });
      if (i.originCode && i.destinationCode && i.checkin) {
        list.push({
          brand: "tripcom",
          name: "Trip.com",
          url: `https://www.trip.com/flights/showfarefirst?${q({
            dcity: i.originCode.toLowerCase(),
            acity: i.destinationCode.toLowerCase(),
            ddate: i.checkin,
            rdate: i.checkout || undefined,
            triptype: i.checkout ? "rt" : "ow",
            class: "y",
            quantity: i.adults + i.children,
          })}`,
        });
      } else {
        list.push({ brand: "tripcom", name: "Trip.com", url: "https://www.trip.com/flights/" });
      }
      return list;
    }
    case "cars":
      // Brands TravelogueX joined on 16 Dec 2026 first, best reward first; Discover Cars only if joined later.
      return [
        { brand: "getrentacar", name: "GetRentacar", url: "https://getrentacar.com/" },
        { brand: "localrent", name: "Localrent", url: "https://localrent.com/en/" },
        { brand: "qeeq", name: "QEEQ", url: "https://www.qeeq.com/" },
        { brand: "economybookings", name: "EconomyBookings", url: "https://www.economybookings.com/" },
        { brand: "autoeurope", name: "Auto Europe", url: "https://www.autoeurope.eu/" },
        { brand: "discovercars", name: "Discover Cars", url: "https://www.discovercars.com/" },
      ];
    case "attractions": {
      const where = i.destination;
      return [
        {
          brand: "klook",
          name: "Klook",
          url: where ? `https://www.klook.com/search/result/?${q({ query: where })}` : "https://www.klook.com/",
        },
        {
          brand: "tiqets",
          name: "Tiqets",
          url: where ? `https://www.tiqets.com/en/search?${q({ q: where })}` : "https://www.tiqets.com/en/",
        },
        {
          brand: "getyourguide",
          name: "GetYourGuide",
          url: where ? `https://www.getyourguide.com/s/?${q({ q: where })}` : "https://www.getyourguide.com/",
        },
      ];
    }
  }
}

/**
 * Every partner site a visitor can choose from for a search. The searchCandidates come first, in the
 * same order; for stays, Klook is added, which TravelogueX has joined and which also sells hotels.
 */
export function searchOptions(i: SearchInput): Candidate[] {
  const list = searchCandidates(i);
  return i.kind === "stays" ? [...list, { brand: "klook", name: "Klook", url: "https://www.klook.com/hotels/" }] : list;
}

export interface PartnerLink {
  url: string;
  brand: string;
  name: string;
  /** True when Travelpayouts converted the link, so a booking earns TravelogueX a commission. */
  tracked: boolean;
}

/** Adds a sub_id to one of TravelogueX's own short links (same rule as withSubId). */
function shortLinkWithSubId(url: string, subId: string | null | undefined): string {
  if (!subId || !SUB_ID_RE.test(subId)) return url;
  const u = new URL(url);
  u.searchParams.set("sub_id", subId);
  return u.toString();
}

export const SUB_ID_RE = /^tx[a-f0-9]{16}$/;

/**
 * Where to send the visitor when nothing could be converted: TravelogueX's own tracked short link
 * where one fits the search (Kiwi.com for flights, Klook for attractions), else the first candidate,
 * untracked.
 */
export function fallbackLink(i: SearchInput, subId?: string | null): PartnerLink {
  if (i.kind === "flights") {
    return { url: shortLinkWithSubId(FALLBACK_SHORT_LINKS.kiwi, subId), brand: "kiwi", name: "Kiwi.com", tracked: true };
  }
  if (i.kind === "attractions" && !i.destination) {
    return { url: shortLinkWithSubId(FALLBACK_SHORT_LINKS.klook, subId), brand: "klook", name: "Klook", tracked: true };
  }
  const first = searchCandidates(i)[0];
  return { url: first.url, brand: first.brand, name: first.name, tracked: false };
}

// ------------------------------------------------------------------ Travelpayouts partner link API

export const TP_LINKS_URL = "https://api.travelpayouts.com/links/v1/create";
export const TP_LINKS_MAX = 10;

export function linksRequestBody(
  candidates: Pick<Candidate, "url">[],
  cfg: { marker: string; trs: string },
  subId?: string | null,
) {
  return {
    trs: Number(cfg.trs),
    marker: Number(cfg.marker),
    shorten: false,
    links: candidates.slice(0, TP_LINKS_MAX).map((c) => ({
      url: c.url,
      ...(subId && SUB_ID_RE.test(subId) ? { sub_id: subId } : {}),
    })),
  };
}

/** Only https links on a partner's own site or Travelpayouts' redirect hosts are passed on. */
export function isSafePartnerUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 4000) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && !!u.hostname && u.hostname.includes(".");
  } catch {
    return false;
  }
}

/**
 * Converted partner links from Travelpayouts' answer, in the candidates' order (null where a
 * link failed, e.g. "trs is not subscribed for brand").
 */
export function convertedLinks(answer: unknown, count: number): (string | null)[] {
  const out: (string | null)[] = Array.from({ length: count }, () => null);
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, unknown>;
  const result = (a.result && typeof a.result === "object" ? a.result : {}) as Record<string, unknown>;
  const links = Array.isArray(result.links) ? result.links : [];
  links.slice(0, count).forEach((l, idx) => {
    const item = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
    if (item.code === "success" && isSafePartnerUrl(item.partner_url)) out[idx] = item.partner_url as string;
  });
  return out;
}

/** The first candidate Travelpayouts converted, or null when none was. */
export function pickConverted(candidates: Candidate[], converted: (string | null)[]): PartnerLink | null {
  for (let idx = 0; idx < candidates.length; idx++) {
    const url = converted[idx];
    if (url) return { url, brand: candidates[idx].brand, name: candidates[idx].name, tracked: true };
  }
  return null;
}

/** Every option as a link: the ones that earn a commission first, then the partners' plain links. */
export function partnerLinks(options: Candidate[], converted: (string | null)[]): PartnerLink[] {
  const all = options.map((c, idx) => ({ url: converted[idx] ?? c.url, brand: c.brand, name: c.name, tracked: !!converted[idx] }));
  return [...all.filter((l) => l.tracked), ...all.filter((l) => !l.tracked)];
}

/** The brands that converted, for the admin check (no links, just names). */
export function joinedBrands(candidates: Candidate[], converted: (string | null)[]): string[] {
  return candidates.filter((_, idx) => !!converted[idx]).map((c) => c.name);
}

// ------------------------------------------------------------------ flights: places and prices

export const TP_PLACES_URL = "https://autocomplete.travelpayouts.com/places2";
export const TP_PRICES_URL = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates";

export interface Place {
  code: string;
  /** City or airport name, with its country. */
  name: string;
  type: "city" | "airport";
}

/** Cities and airports from Travelpayouts' place search, best match first. */
export function placesFrom(answer: unknown, max = 6): Place[] {
  if (!Array.isArray(answer)) return [];
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const p of answer) {
    const item = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const code = cleanIata(item.code);
    const type = item.type === "city" || item.type === "airport" ? item.type : null;
    if (!code || !type || seen.has(`${type}${code}`)) continue;
    seen.add(`${type}${code}`);
    const name = cleanText(item.name, 60);
    const country = cleanText(item.country_name, 60);
    const city = type === "airport" ? cleanText(item.city_name, 60) : "";
    out.push({ code, type, name: [name, city && city !== name ? city : "", country].filter(Boolean).join(", ") });
    if (out.length >= max) break;
  }
  return out;
}

/** The city (or airport) code for what a visitor typed, from Travelpayouts' place search. */
export function placeCodeFrom(answer: unknown): { code: string; name: string } | null {
  const first = placesFrom(answer, 1)[0];
  return first ? { code: first.code, name: first.name } : null;
}

/**
 * What to look up for a typed place, in order: the words as typed, then the part before a comma
 * ("Paris, France" -> "Paris"), then without a trailing code in brackets ("Johannesburg (JNB)").
 */
export function placeTerms(typed: string): string[] {
  const t = cleanText(typed, 80);
  const out = [t, t.split(",")[0].trim(), t.replace(/\s*\([A-Za-z]{3}\)\s*$/, "").trim()];
  const bracket = /\(([A-Za-z]{3})\)\s*$/.exec(t);
  if (bracket) out.push(bracket[1].toUpperCase());
  return [...new Set(out.filter((x) => x.length >= 2))];
}

/**
 * The fares query. Exact days first; with byMonth, the months of the trip, for routes where
 * Aviasales has no recent fare saved for those exact days.
 */
export function pricesQuery(i: SearchInput, byMonth = false): string | null {
  if (!i.originCode || !i.destinationCode || !i.checkin) return null;
  const day = (d: string) => (byMonth ? d.slice(0, 7) : d);
  return q({
    origin: i.originCode,
    destination: i.destinationCode,
    departure_at: day(i.checkin),
    return_at: i.checkout ? day(i.checkout) : undefined,
    one_way: i.checkout ? "false" : "true",
    direct: "false",
    sorting: "price",
    unique: "false",
    currency: i.currency.toLowerCase(),
    limit: 10,
    page: 1,
  });
}

export interface FlightPrice {
  price: number;
  currency: string;
  airline: string;
  departureAt: string;
  returnAt: string;
  transfers: number;
  returnTransfers: number | null;
  durationMinutes: number | null;
  /** Minutes there and back, when Aviasales gives them. */
  durationTo: number | null;
  durationBack: number | null;
  flightNumber: string;
  origin: string;
  destination: string;
  /** Aviasales search page for this fare (converted to a partner link by the function). */
  url: string;
}

/** Recent fares Aviasales found for the route (cached by Aviasales, so prices may have changed). */
export function flightPricesFrom(answer: unknown, currency: string): FlightPrice[] {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, unknown>;
  if (a.success === false || !Array.isArray(a.data)) return [];
  const cur = (typeof a.currency === "string" ? a.currency : currency).toUpperCase();
  const out: FlightPrice[] = [];
  for (const row of a.data) {
    const r = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
    const price = Number(r.price);
    const link = typeof r.link === "string" ? r.link : "";
    if (!Number.isFinite(price) || price <= 0 || !link.startsWith("/search/")) continue;
    const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : null);
    out.push({
      price,
      currency: cur,
      airline: cleanText(r.airline, 3),
      departureAt: cleanText(r.departure_at, 40),
      returnAt: cleanText(r.return_at, 40),
      transfers: num(r.transfers) ?? 0,
      returnTransfers: num(r.return_transfers),
      durationMinutes: num(r.duration),
      durationTo: num(r.duration_to),
      durationBack: num(r.duration_back),
      flightNumber: cleanText(r.flight_number, 8),
      origin: cleanIata(r.origin_airport) || cleanIata(r.origin),
      destination: cleanIata(r.destination_airport) || cleanIata(r.destination),
      url: `https://www.aviasales.com${link.replace(/[^\w/?=&%.-]/g, "")}`,
    });
  }
  return out.slice(0, 10);
}

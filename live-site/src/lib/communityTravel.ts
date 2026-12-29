// Getting to a community tourism listing: which airport to fly to, which fares to show, and opening them.
import { logPartnerClick } from "@/hooks/useBookings";
import type { AffiliatePartner } from "@/lib/affiliates";
import { getCitiesForCountry } from "@/lib/cities";
import { countryName } from "@/lib/listingCountry";
import {
  CLICK_PARTNER,
  fareLinkWithSubId,
  formatDuration,
  searchPlaces,
  type FlightPrice,
  type PlaceOption,
} from "@/lib/partnerSearch";

/** Where the fares and the flight search open. Only used for its tag: the links come from partner-search. */
export const AVIASALES_TAG: AffiliatePartner = {
  id: "flights",
  name: "Aviasales",
  url: "https://www.aviasales.com/",
  category: "Flights",
  blurb: "Compare flight prices",
  color: "#0EA5E9",
};

/** Real listing ids are UUIDs. Made-up example listings have other ids, and nobody can travel to those. */
export const isRealListingId = (id?: string | null) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id ?? "");

const plain = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

/** Country names that Travelpayouts writes differently from our own lists. */
const COUNTRY_ALIASES: Record<string, string> = {
  turkiye: "turkey",
  czechia: "czech republic",
  "viet nam": "vietnam",
  swaziland: "eswatini",
  "united states of america": "united states",
  "cote d ivoire": "ivory coast",
  "cape verde": "cabo verde",
};
const countryKey = (c: string) => COUNTRY_ALIASES[plain(c)] ?? plain(c);

/**
 * The place that really is this town in this country. The place search guesses when it doesn't know a
 * town ("Sa Dec" gives Karlsruhe), so anything that doesn't match both names is ignored.
 */
export function matchPlace(places: PlaceOption[], city: string, country: string): PlaceOption | null {
  const town = plain(city.split(",")[0]);
  if (!town) return null;
  return (
    places.find((p) => {
      const parts = p.name.split(",");
      const name = plain(parts[0]);
      return (
        !!name &&
        countryKey(parts[parts.length - 1]) === countryKey(countryName(country)) &&
        (name === town || `${town} `.startsWith(`${name} `) || `${name} `.startsWith(`${town} `))
      );
    }) ?? null
  );
}

export async function findAirport(city: string, country: string): Promise<PlaceOption | null> {
  return matchPlace(await searchPlaces(city), city, country);
}

/** Up to `max` main cities of a country that have an airport, for when a town has none. */
export async function mainAirports(country: string, max = 4): Promise<PlaceOption[]> {
  const cities = getCitiesForCountry(countryName(country)).slice(0, 6);
  const found = await Promise.all(cities.map((c) => findAirport(c, country)));
  const seen = new Set<string>();
  return found.filter((p): p is PlaceOption => !!p && !seen.has(p.code) && !!seen.add(p.code)).slice(0, max);
}

/** Countries whose main international airport isn't the first city in our list. */
const MAIN_HUB: Record<string, string> = { ZA: "Johannesburg", BR: "São Paulo", AU: "Sydney", TR: "Istanbul" };

/** The airport a visitor from this country (ISO code) most likely flies from. */
export async function homeAirport(iso2: string | null): Promise<PlaceOption | null> {
  if (!iso2) return null;
  let name = "";
  try {
    name = new Intl.DisplayNames(["en"], { type: "region" }).of(iso2) ?? "";
  } catch {
    return null;
  }
  const hub = MAIN_HUB[iso2.toUpperCase()] ?? getCitiesForCountry(name)[0];
  return hub ? findAirport(hub, name) : null;
}

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a.slice(0, 10)) - Date.parse(b)) / 86_400_000;

/** One fare per airline (its cheapest, nearest the chosen day when prices tie), cheapest first. */
export function pickFares<T extends FlightPrice>(prices: T[], day: string, max = 3): T[] {
  const sorted = [...prices].sort(
    (a, b) => a.price - b.price || daysApart(a.departureAt, day) - daysApart(b.departureAt, day),
  );
  const seen = new Set<string>();
  return sorted.filter((p) => !seen.has(p.airline) && !!seen.add(p.airline)).slice(0, max);
}

/** "Johannesburg" from "Johannesburg, South Africa". */
export const shortPlace = (name: string) => name.split(",")[0].trim();

/** "One-way flight from Johannesburg to Durban, direct, 1h 10m. Leaves Wed 3 Feb." */
export function describeFare(p: FlightPrice, from: string, to: string): string {
  const stops = p.transfers === 0 ? "direct" : `${p.transfers} stop${p.transfers === 1 ? "" : "s"}`;
  const time = formatDuration(p.durationTo || p.durationMinutes);
  const d = new Date(`${p.departureAt.slice(0, 10)}T12:00:00Z`);
  const day = Number.isNaN(d.getTime())
    ? ""
    : ` Leaves ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}.`;
  return `One-way flight from ${shortPlace(from)} to ${shortPlace(to)}, ${[stops, time].filter(Boolean).join(", ")}.${day}`;
}

const AIRLINES: Record<string, string> = {
  "4Z": "Airlink", FA: "FlySafair", SA: "South African Airways", GE: "LIFT", MN: "Kulula", BP: "Air Botswana",
  WV: "Fly Namibia", TM: "LAM Mozambique", UM: "Air Zimbabwe", FN: "fastjet", KQ: "Kenya Airways", ET: "Ethiopian Airlines",
  WB: "RwandAir", TC: "Air Tanzania", PW: "Precision Air", UR: "Uganda Airlines", DT: "TAAG Angola Airlines",
  MS: "EgyptAir", AT: "Royal Air Maroc", MK: "Air Mauritius", MD: "Madagascar Airlines", P4: "Air Peace", AH: "Air Algérie",
  EK: "Emirates", QR: "Qatar Airways", EY: "Etihad Airways", TK: "Turkish Airlines", PC: "Pegasus Airlines", SV: "Saudia",
  FZ: "flydubai", G9: "Air Arabia", WY: "Oman Air", GF: "Gulf Air", RJ: "Royal Jordanian", BA: "British Airways",
  VS: "Virgin Atlantic", LH: "Lufthansa", AF: "Air France", KL: "KLM", LX: "SWISS", OS: "Austrian Airlines",
  SN: "Brussels Airlines", IB: "Iberia", TP: "TAP Air Portugal", AZ: "ITA Airways", LO: "LOT Polish Airlines",
  SK: "SAS", AY: "Finnair", A3: "Aegean Airlines", OU: "Croatia Airlines", FR: "Ryanair", U2: "easyJet", W6: "Wizz Air",
  VY: "Vueling", EW: "Eurowings", DE: "Condor", UA: "United Airlines", AA: "American Airlines", DL: "Delta Air Lines",
  AC: "Air Canada", B6: "JetBlue", LA: "LATAM", AV: "Avianca", CM: "Copa Airlines", G3: "GOL", AD: "Azul",
  AM: "Aeroméxico", AR: "Aerolíneas Argentinas", H2: "SKY Airline", JA: "JetSMART", CX: "Cathay Pacific", SQ: "Singapore Airlines",
  TR: "Scoot", MH: "Malaysia Airlines", AK: "AirAsia", D7: "AirAsia X", TG: "Thai Airways", VN: "Vietnam Airlines",
  VJ: "VietJet Air", QH: "Bamboo Airways", GA: "Garuda Indonesia", PR: "Philippine Airlines", "5J": "Cebu Pacific",
  AI: "Air India", "6E": "IndiGo", UL: "SriLankan Airlines", RA: "Nepal Airlines", CA: "Air China", CZ: "China Southern",
  MU: "China Eastern", HU: "Hainan Airlines", CI: "China Airlines", BR: "EVA Air", JL: "Japan Airlines",
  NH: "All Nippon Airways", KE: "Korean Air", OZ: "Asiana Airlines", QF: "Qantas", VA: "Virgin Australia",
  JQ: "Jetstar", NZ: "Air New Zealand", FJ: "Fiji Airways",
};
/** The airline's name, or "Airline XX" for one we don't have a name for. */
export const airlineName = (code: string) => AIRLINES[code.toUpperCase()] ?? (code ? `Airline ${code}` : "Flight");

/** Opens a fare in a new tab, logged for signed-in members under the page they were on. */
export async function openFlightFare(url: string, signedIn: boolean, page: string): Promise<void> {
  // Opened straight away so browsers don't block it, then pointed at the fare.
  const tab = window.open("about:blank", "_blank");
  const subId = signedIn ? await logPartnerClick(CLICK_PARTNER.flights, { page }).catch(() => null) : null;
  const target = fareLinkWithSubId(url, subId);
  if (!tab) {
    window.location.assign(target);
    return;
  }
  try {
    tab.opener = null;
  } catch {
    /* some browsers don't allow it */
  }
  tab.location.replace(target);
}

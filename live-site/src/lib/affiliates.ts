/**
 * TravelogueX's Travelpayouts partner links. Every booking link in AI trip
 * plans goes through these so bookings are credited to TravelogueX.
 * To change a partner, edit the url here.
 */
export interface AffiliatePartner {
  id: string;
  name: string;
  url: string;
  category: string;
  blurb: string;
  /** Each partner's own tag colour, so visitors can tell them apart at a glance. */
  color: string;
}

export const AFFILIATES = {
  kiwi: { id: "kiwi", name: "Kiwi.com", url: "https://kiwi.tpo.lu/aW6tdvrI", category: "Flights", blurb: "Compare and book flights", color: "#10B981" },
  gettransfer: { id: "gettransfer", name: "GetTransfer", url: "https://gettransfer.tpo.lu/zP5MbdPI", category: "Transfers", blurb: "Airport and city transfers", color: "#3B82F6" },
  klook: { id: "klook", name: "Klook", url: "https://klook.tpo.lu/iQpFkKfp", category: "Tours & activities", blurb: "Tours, day trips and experiences", color: "#F43F5E" },
  tiqets: { id: "tiqets", name: "Tiqets", url: "https://tiqets.tpo.lu/Hvytb5xy", category: "Attraction tickets", blurb: "Skip-the-line museum and attraction tickets", color: "#8B5CF6" },
  airalo: { id: "airalo", name: "Airalo", url: "https://airalo.tpo.lu/cqz2skaS", category: "eSIM", blurb: "Travel eSIMs for 200+ countries", color: "#06B6D4" },
  yesim: { id: "yesim", name: "Yesim", url: "https://yesim.tpo.lu/TYABp57K", category: "eSIM", blurb: "Mobile data abroad", color: "#EC4899" },
  gigsky: { id: "gigsky", name: "GigSky", url: "https://gigsky.tpo.lu/GVeEHzWi", category: "eSIM", blurb: "Global eSIM data plans", color: "#84CC16" },
} satisfies Record<string, AffiliatePartner>;

/** Orange used for every booking button, distinct from the site's gold. */
export const BOOK_ORANGE = "#F97316";

/** rel value for paid partner links, as search engines expect. */
export const AFFILIATE_REL = "sponsored noopener noreferrer";

const TICKET_WORDS =
  /museum|gallery|castle|palace|tower|cathedral|church|temple|shrine|monument|memorial|dome|fort|zoo|aquarium|park|garden|observatory|theme|tickets?|exhibit/i;

/** Ticketed sights go to Tiqets; tours and experiences go to Klook. */
export function attractionPartner(name: string): AffiliatePartner {
  return TICKET_WORDS.test(name) ? AFFILIATES.tiqets : AFFILIATES.klook;
}

/** Flights go to Kiwi.com; trains, buses, taxis and ferries to GetTransfer. */
export function transportPartner(mode: string | undefined, service?: string): AffiliatePartner {
  const text = `${mode ?? ""} ${service ?? ""}`;
  return /flight|fly|air|plane/i.test(text) ? AFFILIATES.kiwi : AFFILIATES.gettransfer;
}

/** The AI sometimes returns titles like "[Name] Name"; keep just the name. */
export function cleanSourceTitle(label: string | undefined, title: string | undefined): string {
  const t = (title ?? "").replace(/^\s*\[[^\]]*\]\s*/, "").trim();
  return t || (label ?? "").replace(/^\[|\]$/g, "").trim();
}

export const BOOKING_PARTNERS: AffiliatePartner[] = [
  AFFILIATES.kiwi,
  AFFILIATES.gettransfer,
  AFFILIATES.klook,
  AFFILIATES.tiqets,
  AFFILIATES.airalo,
  AFFILIATES.yesim,
  AFFILIATES.gigsky,
];

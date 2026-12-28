/**
 * Accommodation & More: sends a search to the partner-search Edge Function, which turns it into
 * TravelogueX's Travelpayouts partner link, and opens it. If the function can't be reached, the
 * visitor still gets to a partner site (see fallbackLink in the shared module).
 */
import { supabase } from "@/integrations/supabase/client";
import { logPartnerClick } from "@/hooks/useBookings";
import { withSubId } from "@/lib/bookings";
import {
  CLICK_PARTNER,
  cleanSearchInput,
  fallbackLink,
  isSafePartnerUrl,
  partnerLinks,
  searchOptions,
  type FlightPrice,
  type PartnerLink,
  type Place as PlaceOption,
  type SearchInput,
  type SearchKind,
} from "../../supabase/functions/_shared/partnerSearch";

export type { FlightPrice, PartnerLink, PlaceOption, SearchInput, SearchKind };
export { CLICK_PARTNER };

export type SearchFields = Partial<Omit<SearchInput, "kind">> & { kind: SearchKind };

export interface Place {
  code: string;
  name: string;
}

interface LinkAnswer {
  link?: PartnerLink;
  places?: { from: Place | null; to: Place | null } | null;
}

/** The link to open for an answer from partner-search, or the fallback when the answer is unusable. */
export function linkFromAnswer(answer: unknown, fields: SearchFields, subId: string | null): PartnerLink {
  const a = (answer && typeof answer === "object" ? answer : {}) as LinkAnswer;
  const l = a.link;
  if (l && isSafePartnerUrl(l.url) && typeof l.name === "string") {
    return { url: l.url, brand: String(l.brand ?? ""), name: l.name.slice(0, 40), tracked: l.tracked === true };
  }
  const input = cleanSearchInput(fields);
  return input ? fallbackLink(input, subId) : fallbackLink(cleanSearchInput({ kind: "stays" })!, subId);
}

/**
 * Opens the partner search in a new tab. The tab is opened straight away (so browsers don't block
 * it) and pointed at the partner link once TravelogueX has it. Signed-in members' clicks are logged
 * in My bookings with an anonymous code, so Travelpayouts can report the booking back.
 */
export async function openPartnerSearch(fields: SearchFields, signedIn: boolean): Promise<PartnerLink> {
  const tab = typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  let subId: string | null = null;
  if (signedIn) subId = await logPartnerClick(CLICK_PARTNER[fields.kind], { page: "/accommodation" });
  let answer: unknown = null;
  try {
    const { data } = await supabase.functions.invoke("partner-search", { body: { action: "link", ...fields, subId } });
    answer = data;
  } catch {
    answer = null;
  }
  const link = linkFromAnswer(answer, fields, subId);
  if (tab) {
    try {
      tab.opener = null;
    } catch {
      /* some browsers don't allow it; the page is a partner's own site either way */
    }
    tab.location.replace(link.url);
  } else if (typeof window !== "undefined") {
    window.location.assign(link.url);
  }
  return link;
}

/** Every partner link in an answer from partner-search, or the partners' plain links when it is unusable. */
export function linksFromAnswer(answer: unknown, fields: SearchFields): PartnerLink[] {
  const list = (answer as { links?: unknown } | null | undefined)?.links;
  const usable = (Array.isArray(list) ? (list as PartnerLink[]) : [])
    .filter((l) => isSafePartnerUrl(l?.url) && typeof l.name === "string")
    .map((l) => ({ url: l.url, brand: String(l.brand ?? ""), name: l.name.slice(0, 40), tracked: l.tracked === true }));
  if (usable.length) return usable;
  const input = cleanSearchInput(fields);
  return input ? partnerLinks(searchOptions(input), []) : [];
}

/** Every partner site for a search, so the visitor can choose where to look. Opens nothing. */
export async function fetchPartnerLinks(fields: SearchFields): Promise<PartnerLink[]> {
  try {
    const { data } = await supabase.functions.invoke("partner-search", { body: { action: "link", ...fields } });
    return linksFromAnswer(data, fields);
  } catch {
    return linksFromAnswer(null, fields);
  }
}

export interface FlightPricesAnswer {
  prices: (FlightPrice & { tracked: boolean })[];
  /** True when no fare was saved for the exact days, so these are fares from the same months. */
  nearDates: boolean;
  from: Place | null;
  to: Place | null;
}

/** Recent fares for a route, read by partner-search from Aviasales (prices may have changed since). */
export async function fetchFlightPrices(fields: SearchFields): Promise<FlightPricesAnswer> {
  const empty: FlightPricesAnswer = { prices: [], nearDates: false, from: null, to: null };
  try {
    const { data, error } = await supabase.functions.invoke("partner-search", {
      body: { action: "flight_prices", ...fields, kind: "flights" },
    });
    if (error || !data || typeof data !== "object") return empty;
    const d = data as { prices?: unknown; nearDates?: unknown; places?: { from?: Place | null; to?: Place | null } | null };
    const prices = Array.isArray(d.prices)
      ? (d.prices as (FlightPrice & { tracked: boolean })[]).filter((p) => isSafePartnerUrl(p?.url) && Number(p?.price) > 0)
      : [];
    return { prices, nearDates: d.nearDates === true, from: d.places?.from ?? null, to: d.places?.to ?? null };
  } catch {
    return empty;
  }
}

const TRAVELPAYOUTS_LINK_HOSTS = /(^|\.)(tp\.media|tp\.st|tpo\.lu|tpk\.lv)$/i;

/** Puts the member's anonymous code on a partner link, when it is a Travelpayouts link. */
export function fareLinkWithSubId(url: string, subId: string | null): string {
  try {
    return TRAVELPAYOUTS_LINK_HOSTS.test(new URL(url).hostname) ? withSubId(url, subId) : url;
  } catch {
    return url;
  }
}

/** Opens one fare or partner site the visitor picked, logging the click for signed-in members. */
export async function openPicked(kind: SearchKind, url: string, signedIn: boolean): Promise<void> {
  const tab = window.open("about:blank", "_blank");
  const subId = signedIn ? await logPartnerClick(CLICK_PARTNER[kind], { page: "/accommodation" }) : null;
  const target = fareLinkWithSubId(url, subId);
  if (tab) {
    try {
      tab.opener = null;
    } catch {
      /* ignore */
    }
    tab.location.replace(target);
  } else {
    window.location.assign(target);
  }
}

/** City and airport suggestions while a visitor types a place (empty when nothing matches). */
export async function searchPlaces(term: string): Promise<PlaceOption[]> {
  const t = term.trim();
  if (t.length < 2) return [];
  try {
    const { data } = await supabase.functions.invoke("partner-search", { body: { action: "places", term: t } });
    const list = (data as { places?: unknown } | null)?.places;
    return Array.isArray(list)
      ? (list as PlaceOption[]).filter((p) => /^[A-Z]{3}$/.test(p?.code ?? "") && typeof p?.name === "string").slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

/** Airline logo from Aviasales' public image service, by the airline's two-letter code. */
export const airlineLogoUrl = (code: string) =>
  /^[A-Z0-9]{2}$/.test(code) ? `https://pics.avs.io/64/64/${code}.png` : "";

/** "2h 05m" from minutes, or "" when unknown. */
export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

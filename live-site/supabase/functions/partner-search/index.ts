// partner-search: turns an Accommodation & More search (stays, flights, car rentals, attractions)
// into a Travelpayouts partner link, so bookings made after the search are credited to TravelogueX.
// For flights it also returns recent fares Aviasales found for the route.
//
// Settings (Supabase > Edge Functions > Secrets):
//   TRAVELPAYOUTS_API_TOKEN  Travelpayouts > Profile > API token (already used by partner-bookings-sync)
// Optional overrides (not secret: both numbers appear in every partner link):
//   TRAVELPAYOUTS_MARKER     Travelpayouts partner ID (default 819325, shown under the account email)
//   TRAVELPAYOUTS_TRS        TravelogueX project ID "Traveloguexlivesite" (default 614158, as in the site's script)
// Without the token the function still answers, with the plain partner link and tracked: false.
//
// Open to signed-out visitors (verify_jwt = false). It never converts a link a visitor sends:
// it builds the brand links itself from the search fields (see _shared/partnerSearch.ts). The
// token stays here, on the server. A visitor can search at most 30 times a minute (120 place
// suggestions), and answers are
// kept for 10 minutes so repeated searches don't reach Travelpayouts again.
import {
  TP_LINKS_URL,
  TP_PLACES_URL,
  TP_PRICES_URL,
  SUB_ID_RE,
  cleanSearchInput,
  convertedLinks,
  fallbackLink,
  flightPricesFrom,
  joinedBrands,
  linksRequestBody,
  partnerLinks,
  pickConverted,
  placeTerms,
  placesFrom,
  pricesQuery,
  searchCandidates,
  searchOptions,
  type Candidate,
  type PartnerLink,
  type Place,
  type SearchInput,
} from "../_shared/partnerSearch.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** TravelogueX's Travelpayouts partner ID and project ID (Luciano, 16 Dec 2026). */
const DEFAULT_MARKER = "819325";
const DEFAULT_TRS = "614158";

const TIMEOUT_MS = 8000;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const PER_MINUTE = 30;
const PLACES_PER_MINUTE = 120;

const cache = new Map<string, { at: number; value: unknown }>();
function cached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.value as T;
}
function remember(key: string, value: unknown) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), value });
}

const hits = new Map<string, number[]>();
/** Searches allowed per visitor per minute; place suggestions (one per pause in typing) get more. */
function tooMany(req: Request, bucket: string, limit: number): boolean {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const key = `${bucket}|${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > limit;
}

async function fetchJson(url: string, init: RequestInit = {}): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      // Path and status only: never the query (it holds the visitor's search) or the token.
      console.warn(`partner-search: ${new URL(url).pathname} answered ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn(`partner-search: ${new URL(url).pathname} failed: ${String((err as Error)?.name ?? err).slice(0, 60)}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function config() {
  const token = (Deno.env.get("TRAVELPAYOUTS_API_TOKEN") ?? "").trim();
  const marker = (Deno.env.get("TRAVELPAYOUTS_MARKER") || DEFAULT_MARKER).trim();
  const trs = (Deno.env.get("TRAVELPAYOUTS_TRS") || DEFAULT_TRS).trim();
  const linksReady = !!token && /^\d+$/.test(marker) && /^\d+$/.test(trs);
  return { token, marker, trs, linksReady };
}

/** Converts the candidates in one Travelpayouts request; null entries didn't convert. */
async function convert(candidates: Pick<Candidate, "url">[], subId: string | null): Promise<(string | null)[]> {
  const cfg = config();
  if (!cfg.linksReady || candidates.length === 0) return candidates.map(() => null);
  const key = `links|${subId ?? ""}|${candidates.map((c) => c.url).join("|")}`;
  const hit = cached<(string | null)[]>(key);
  if (hit) return hit;
  const answer = await fetchJson(TP_LINKS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Access-Token": cfg.token },
    body: JSON.stringify(linksRequestBody(candidates, cfg, subId)),
  });
  const out = convertedLinks(answer, candidates.length);
  if (answer) remember(key, out);
  return out;
}

/** Cities and airports matching one term (Travelpayouts' public place search, no token). */
async function placeSearch(term: string): Promise<Place[]> {
  const key = `places|${term.toLowerCase()}`;
  const hit = cached<Place[]>(key);
  if (hit) return hit;
  const params = new URLSearchParams({ term, locale: "en" });
  params.append("types[]", "city");
  params.append("types[]", "airport");
  const answer = await fetchJson(`${TP_PLACES_URL}?${params.toString()}`);
  const found = placesFrom(answer, 6);
  if (answer) remember(key, found);
  return found;
}

/** The best city or airport for what a visitor typed, trying simpler forms of it if needed. */
async function placeCode(typed: string): Promise<{ code: string; name: string } | null> {
  for (const term of placeTerms(typed)) {
    if (/^[A-Z]{3}$/.test(term)) {
      const exact = (await placeSearch(term)).find((p) => p.code === term);
      if (exact) return exact;
      continue;
    }
    const first = (await placeSearch(term))[0];
    if (first) return first;
  }
  return null;
}

async function withFlightCodes(i: SearchInput) {
  const [from, to] = await Promise.all([
    i.originCode ? Promise.resolve({ code: i.originCode, name: i.origin }) : placeCode(i.origin),
    i.destinationCode ? Promise.resolve({ code: i.destinationCode, name: i.destination }) : placeCode(i.destination),
  ]);
  return {
    input: { ...i, originCode: from?.code, destinationCode: to?.code } as SearchInput,
    from,
    to,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send the search as JSON" }, 400);
  }
  if (body.action === "places") {
    if (tooMany(req, "places", PLACES_PER_MINUTE)) return json({ places: [] });
    const term = String(body.term ?? "").trim().slice(0, 60);
    if (term.length < 2) return json({ places: [] });
    return json({ places: await placeSearch(term) });
  }

  if (tooMany(req, "search", PER_MINUTE)) return json({ error: "Too many searches. Try again in a minute." }, 429);
  const action = body.action === "flight_prices" ? "flight_prices" : "link";
  let input = cleanSearchInput(body);
  if (!input) return json({ error: "Unknown search type" }, 400);
  const subId = typeof body.subId === "string" && SUB_ID_RE.test(body.subId) ? body.subId : null;
  const cfg = config();

  let places: { from: { code: string; name: string } | null; to: { code: string; name: string } | null } | null = null;
  if (input.kind === "flights") {
    const resolved = await withFlightCodes(input);
    input = resolved.input;
    places = { from: resolved.from, to: resolved.to };
  }

  if (action === "flight_prices") {
    if (input.kind !== "flights") return json({ error: "Prices are for flights only" }, 400);
    if (!pricesQuery(input) || !cfg.token) return json({ prices: [], places, configured: !!cfg.token });
    const fares = async (byMonth: boolean) => {
      const query = pricesQuery(input!, byMonth)!;
      const key = `prices|${query}`;
      let found = cached<ReturnType<typeof flightPricesFrom>>(key);
      if (!found) {
        const answer = await fetchJson(`${TP_PRICES_URL}?${query}`, { headers: { "X-Access-Token": cfg.token } });
        found = flightPricesFrom(answer, input!.currency);
        const a = answer as { success?: unknown; error?: unknown } | null;
        if (a && a.success === false) console.warn(`partner-search: fares refused: ${String(a.error ?? "").slice(0, 120)}`);
        if (answer) remember(key, found);
      }
      return found;
    };
    let prices = await fares(false);
    const nearDates = prices.length === 0;
    if (nearDates) prices = await fares(true);
    const converted = await convert(prices, subId);
    return json({
      prices: prices.map((p, idx) => ({ ...p, url: converted[idx] ?? p.url, tracked: !!converted[idx] })),
      nearDates,
      places,
      configured: cfg.linksReady,
    });
  }

  const candidates = searchCandidates(input);
  // The options start with the candidates, in the same order, so one conversion covers both.
  const options = searchOptions(input);
  const converted = await convert(options, subId);
  const link: PartnerLink = pickConverted(candidates, converted) ?? fallbackLink(input, subId);
  const links = partnerLinks(options, converted);
  return json({ link, links, joined: joinedBrands(options, converted), places, configured: cfg.linksReady });
});

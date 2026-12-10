import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TRIPADVISOR_BASE = "https://www.tripadvisor.co.za";
const SERP_SOURCE = "tripadvisor";

interface ResearchHit {
  title: string;
  url: string;
  snippet: string;
}

// ─── Query normalization ──────────────────────────────────────────────
// Single source of truth for cache keys. Every TripAdvisor search MUST
// route through normalizeQuery() so the same logical query produces the
// same cache key regardless of casing, whitespace, punctuation, or
// noise words. Keep this deterministic — never include locale-dependent
// transformations that could drift between edge instances.
const STOPWORDS = new Set([
  "a", "an", "the", "of", "in", "on", "at", "to", "for", "and", "or",
  "with", "best", "top", "good", "great", "near", "nearby", "around",
  "things", "stuff", "places", "place",
]);

function normalizeQuery(raw: string): string {
  if (!raw) return "";
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")          // strip diacritics
    .replace(/[^\p{L}\p{N}\s,]/gu, " ")        // drop punctuation (keep commas as separators)
    .replace(/,+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 0 && !STOPWORDS.has(tok))
    .sort()                                    // order-independent so "hotels paris" === "paris hotels"
    .join(" ")
    .trim();
}

function buildCacheKey(source: string, query: string): string {
  return `${source}::${normalizeQuery(query)}`;
}

// ─── Shared SERP cache (Supabase-backed, cross-instance) ──────────────
// Two-tier cache: an in-memory L1 per edge instance (fast, free) and a
// Supabase-backed L2 (`serp_cache` table) shared across all instances.
// Reads check L1 → L2; misses fall through to upstream. Writes populate
// both tiers. The L2 table is RLS-locked to the service role.
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const CACHE_MAX_ENTRIES = 500;
interface CacheEntry { hits: ResearchHit[]; expiresAt: number }
const memCache = new Map<string, CacheEntry>();

let _serviceClient: SupabaseClient | null = null;
function getServiceClient(): SupabaseClient | null {
  if (_serviceClient) return _serviceClient;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  _serviceClient = createClient(url, key, { auth: { persistSession: false } });
  return _serviceClient;
}

function memGet(key: string): ResearchHit[] | null {
  const entry = memCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    memCache.delete(key);
    return null;
  }
  // LRU bump
  memCache.delete(key);
  memCache.set(key, entry);
  return entry.hits;
}

function memSet(key: string, hits: ResearchHit[], expiresAt: number): void {
  memCache.set(key, { hits, expiresAt });
  while (memCache.size > CACHE_MAX_ENTRIES) {
    const oldest = memCache.keys().next().value;
    if (oldest === undefined) break;
    memCache.delete(oldest);
  }
}

async function sharedCacheGet(key: string): Promise<ResearchHit[] | null> {
  const local = memGet(key);
  if (local) return local;

  const supabase = getServiceClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("serp_cache")
      .select("hits, expires_at")
      .eq("cache_key", key)
      .maybeSingle();
    if (error || !data) return null;
    const expiresAt = new Date(data.expires_at).getTime();
    if (expiresAt < Date.now()) return null;
    const hits = Array.isArray(data.hits) ? (data.hits as ResearchHit[]) : [];
    memSet(key, hits, expiresAt); // promote to L1
    return hits;
  } catch (err) {
    console.warn("serp_cache read failed", key, err);
    return null;
  }
}

async function sharedCacheSet(key: string, query: string, hits: ResearchHit[]): Promise<void> {
  const expiresAt = Date.now() + CACHE_TTL_MS;
  memSet(key, hits, expiresAt);

  const supabase = getServiceClient();
  if (!supabase) return;

  try {
    await supabase.from("serp_cache").upsert(
      {
        cache_key: key,
        source: SERP_SOURCE,
        query,
        hits: hits as unknown as Record<string, unknown>[],
        hit_count: hits.length,
        expires_at: new Date(expiresAt).toISOString(),
      },
      { onConflict: "cache_key" },
    );
  } catch (err) {
    console.warn("serp_cache write failed", key, err);
  }
}

// ─── Concurrency limiter ──────────────────────────────────────────────
// Cap concurrent outbound requests to TripAdvisor to avoid bursts that
// trigger throttling / connection failures.
const MAX_CONCURRENT_FETCHES = 3;
let activeFetches = 0;
const fetchQueue: Array<() => void> = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeFetches >= MAX_CONCURRENT_FETCHES) {
    await new Promise<void>((resolve) => fetchQueue.push(resolve));
  }
  activeFetches++;
  try {
    return await fn();
  } finally {
    activeFetches--;
    const next = fetchQueue.shift();
    if (next) next();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Lightweight TripAdvisor "deep search" — fetches the SERP HTML for each
 * destination + tourism type and extracts the top organic result links/titles.
 * Used purely as grounding context for the AI generator. Failures are
 * non-fatal: we just fall back to whatever results we managed to collect.
 *
 * Cache strategy: every query is normalized via normalizeQuery() so that
 * casing, whitespace, punctuation, ordering and stopwords don't fragment
 * the cache. Lookups go through the shared two-tier cache (in-memory L1 +
 * Supabase `serp_cache` L2) so results are reused across edge instances.
 */
async function searchTripAdvisor(query: string): Promise<ResearchHit[]> {
  const normalized = normalizeQuery(query);
  if (!normalized) return [];
  const cacheKey = buildCacheKey(SERP_SOURCE, query);

  const cached = await sharedCacheGet(cacheKey);
  if (cached) return cached;

  const url = `${TRIPADVISOR_BASE}/Search?q=${encodeURIComponent(query)}`;
  const attempt = async (): Promise<{ ok: boolean; html?: string; status?: number }> => {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      if (!res.ok) return { ok: false, status: res.status };
      return { ok: true, html: await res.text() };
    } catch (err) {
      console.warn("TripAdvisor fetch threw", query, err);
      return { ok: false };
    }
  };

  try {
    let result = await withConcurrencyLimit(attempt);
    // Retry once on rate-limit / server / network failures.
    if (!result.ok && (result.status === undefined || result.status === 429 || result.status >= 500)) {
      await sleep(400 + Math.floor(Math.random() * 400));
      result = await withConcurrencyLimit(attempt);
    }
    if (!result.ok || !result.html) {
      console.warn("TripAdvisor SERP non-OK", result.status, query);
      // Negative-cache to avoid retry storms across instances.
      await sharedCacheSet(cacheKey, normalized, []);
      return [];
    }
    const html = result.html;

    // Pull anchor tags whose href points to a TripAdvisor detail page
    // (Hotel_Review, Restaurant_Review, Attraction_Review, Tourism, etc.)
    const hits: ResearchHit[] = [];
    const seen = new Set<string>();
    const anchorRe = /<a\s+[^>]*href="([^"]+)"[^>]*>([^<]{3,160})<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = anchorRe.exec(html)) && hits.length < 8) {
      const rawHref = m[1];
      const text = m[2].replace(/\s+/g, " ").trim();
      if (!text || text.length < 3) continue;
      if (
        !/Hotel_Review|Restaurant_Review|Attraction_Review|Attractions-|Restaurants-|Hotels-|Tourism-/i
          .test(rawHref)
      ) continue;
      const fullUrl = rawHref.startsWith("http")
        ? rawHref
        : `${TRIPADVISOR_BASE}${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;
      if (seen.has(fullUrl)) continue;
      seen.add(fullUrl);
      hits.push({ title: text, url: fullUrl, snippet: "" });
    }
    const final = hits.slice(0, 8);
    await sharedCacheSet(cacheKey, normalized, final);
    return final;
  } catch (err) {
    console.warn("TripAdvisor fetch failed", query, err);
    return [];
  }
}

/** Build a stable TripAdvisor search URL for a place name, used as a fallback. */
function tripAdvisorSearchUrl(name: string): string {
  return `${TRIPADVISOR_BASE}/Search?q=${encodeURIComponent(name)}`;
}


// ─── Gemini call with retries and model fallback ─────────────────────
// Google's Gemini API fails in two ways we must survive:
//   • 404: a model was retired → move to the next model straight away.
//   • 429 / 500 / 503 / 504 or a network error: the model is busy
//     ("This model is currently experiencing high demand") → wait briefly,
//     retry, then move to the next model, which has its own capacity.
// Every attempt respects an overall time budget so the edge function answers
// before the platform kills it. The caller gets the last response (or a
// synthetic 503) and turns it into a friendly message with aiErrorResponse().
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

interface GeminiFetchOptions {
  /** Attempts per model for busy/temporary errors (default 2). */
  attemptsPerModel?: number;
  /** Total time budget for all attempts, in ms. */
  budgetMs: number;
  /** Timeout of one attempt, in ms. */
  attemptTimeoutMs: number;
}


async function geminiFetch(model: string, init: RequestInit, opts: GeminiFetchOptions): Promise<Response> {
  const models = [model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model)];
  const attempts = opts.attemptsPerModel ?? 2;
  const deadline = Date.now() + opts.budgetMs;
  let last: Response | undefined;

  for (const m of models) {
    for (let i = 0; i < attempts; i++) {
      const remaining = deadline - Date.now();
      if (remaining < 1500) {
        console.warn("Gemini: time budget used up, giving up");
        return last ?? syntheticBusy();
      }
      const body = JSON.parse(init.body as string);
      body.model = m;
      try {
        const res = await fetch(GEMINI_URL, {
          ...init,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(Math.min(opts.attemptTimeoutMs, remaining)),
        });
        if (res.ok) return res;
        if (res.status === 404) {
          console.warn(`Gemini model ${m} unavailable (404), trying the next model`);
          await res.body?.cancel();
          break; // next model
        }
        if (!RETRYABLE_STATUS.has(res.status)) return res; // bad key, bad request… retrying won't help
        const detail = await res.text();
        console.warn(`Gemini model ${m} attempt ${i + 1} failed: ${res.status} ${detail.slice(0, 300)}`);
        last = new Response(detail, { status: res.status, headers: res.headers });
      } catch (e) {
        console.warn(`Gemini model ${m} attempt ${i + 1} network/timeout error:`, e instanceof Error ? e.message : e);
        last = syntheticBusy();
      }
      if (i < attempts - 1) await sleep(600 * (i + 1) + Math.floor(Math.random() * 400));
    }
  }
  return last ?? syntheticBusy();
}

function syntheticBusy(): Response {
  return new Response(JSON.stringify({ error: { code: 503, message: "Gemini unreachable" } }), { status: 503 });
}

/** Turn a failed Gemini response into a clear message + stable code for the app. */
async function aiErrorResponse(fn: string, res: Response): Promise<Response> {
  const detail = await res.text().catch(() => "");
  console.error(`${fn} AI error:`, res.status, detail.slice(0, 1000));
  let status = 503;
  let code = "AI_BUSY";
  let error = "Our AI planner is very busy right now. Please try again in a minute.";
  if (res.status === 429) {
    code = "AI_RATE_LIMITED";
    error = "Lots of people are planning trips right now. Please wait a minute and try again.";
  } else if (res.status === 400 && /api key/i.test(detail)) {
    status = 500;
    code = "AI_NOT_CONFIGURED";
    error = "The AI planner is not set up correctly. We've been notified; please try again later.";
  } else if (res.status === 401 || res.status === 403) {
    status = 500;
    code = "AI_NOT_CONFIGURED";
    error = "The AI planner is not set up correctly. We've been notified; please try again later.";
  } else if (res.status === 400) {
    status = 500;
    code = "AI_BAD_REQUEST";
    error = "The AI planner couldn't read this request. Try wording your trip idea differently.";
  }
  return new Response(JSON.stringify({ error, code }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function buildTrip(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { departure, destination, destinations, transportType, totalDays, tourismTypes, maxBudget, currency, additionalNotes } = await req.json();

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");
    const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash";

    const tourismLabels = (tourismTypes || []).join(", ");

    // ─── 1. TripAdvisor Deep Research ──────────────────────────────────
    // For each destination + tourism classification combination, query the
    // TripAdvisor SERP and collect the top result links. These are passed
    // to the AI as grounding context so recommendations align with what
    // travellers actually find on TripAdvisor.
    const researchTargets: { label: string; query: string }[] = [];
    const destList = (destinations || []).filter((d: any) => d?.country);
    for (const d of destList) {
      const cityText = d.cities && d.cities !== "Other" ? d.cities : (d.customCity || "");
      const place = cityText ? `${cityText}, ${d.country}` : d.country;
      researchTargets.push({ label: `Top things to do in ${place}`, query: `things to do in ${place}` });
      researchTargets.push({ label: `Top restaurants in ${place}`, query: `best restaurants in ${place}` });
      researchTargets.push({ label: `Top hotels in ${place}`, query: `best hotels in ${place}` });
      for (const t of (tourismTypes || []).slice(0, 2)) {
        researchTargets.push({ label: `${t} in ${place}`, query: `${t} ${place}` });
      }
    }

    // Cap to keep the function fast and avoid hammering TripAdvisor.
    const cappedTargets = researchTargets.slice(0, 12);
    const research = await Promise.all(
      cappedTargets.map(async (t) => ({ ...t, hits: await searchTripAdvisor(t.query) })),
    );

    const researchBlock = research
      .filter((r) => r.hits.length > 0)
      .map((r) => {
        const lines = r.hits
          .slice(0, 5)
          .map((h, i) => `  ${i + 1}. ${h.title} — ${h.url}`)
          .join("\n");
        return `### ${r.label}\n${lines}`;
      })
      .join("\n\n");

    const allResearchHits = research.flatMap((r) => r.hits);

    // ─── 2. System prompt — AI must anchor on TripAdvisor ──────────────
    const systemPrompt = `You are an expert travel planner for an international travel knowledge platform. You produce structured, research-based travel plans grounded in TripAdvisor (https://www.tripadvisor.co.za).

You will receive TRIPADVISOR RESEARCH CONTEXT below containing the top organic TripAdvisor results for each destination. Use these as the PRIMARY source for attractions, restaurants, and accommodations. Prefer named establishments that appear in the research. When you must propose something not in the research, still link it to a TripAdvisor search URL.

You must return a valid JSON object (no markdown, no code fences) with this exact structure:
{
  "title": "string - compelling trip title",
  "description": "string - 200-300 word professional trip description",
  "countries": ["array of countries visited"],
  "locations": ["array of specific cities/towns"],
  "transport": ["array of transport modes used"],
  "totalCost": number (estimated total cost per person in ${currency || "EUR"}),
  "researchSources": [
    { "label": "string — what this group covers", "url": "TripAdvisor URL", "title": "result title" }
  ],
  "mainTransportLinks": [
    { "service": "name of airline/train/bus company for main journey to destination", "url": "booking or official website URL", "notes": "brief description", "estimatedCost": number (return fare per person) }
  ],
  "itinerary": [
    {
      "dayNumber": number,
      "locations": ["locations for this day"],
      "attractions": [
        { "name": "string", "tripAdvisorUrl": "TripAdvisor attraction URL or search URL", "notes": "string", "estimatedPrice": number (typical ticket or tour price per person, 0 if free) }
      ],
      "activities": ["planned activities"],
      "notes": "practical notes",
      "transportBetweenLocations": [
        { "from": "origin city", "to": "destination city", "mode": "train/bus/flight/ferry/taxi", "service": "specific company name", "url": "booking URL for this service", "duration": "estimated duration", "cost": number }
      ],
      "accommodations": [
        { "name": "string", "location": "string", "pricePerNight": number, "url": "booking or official website URL", "tripAdvisorUrl": "TripAdvisor hotel URL or search URL" }
      ],
      "foodRecommendations": [
        { "name": "restaurant/place name", "cuisine": "type", "priceRange": "€/€€/€€€", "notes": "why recommended", "url": "website or Google Maps URL", "tripAdvisorUrl": "TripAdvisor restaurant URL or search URL" }
      ]
    }
  ],
  "budgetBreakdown": {
    "transport": number,
    "accommodation": number,
    "food": number,
    "activities": number,
    "other": number,
    "total": number
  },
  "tips": ["array of 3-5 practical travel tips"]
}

CRITICAL RULES:
- Use the TripAdvisor research context as your PRIMARY source. Quote real names from it.
- EVERY attraction, restaurant, and accommodation MUST include "tripAdvisorUrl". If you don't have a specific TripAdvisor detail page, build a TripAdvisor search URL: https://www.tripadvisor.co.za/Search?q=NAME+CITY (URL-encode spaces as +).
- The itinerary MUST have exactly the number of days requested (including travel days).
- Day 1 = departure/travel; last day = return.
- Distribute days logically across all destinations.
- For EVERY day involving movement between cities/locations, include at least one entry in transportBetweenLocations.
- Every food and accommodation entry MUST include the standard "url" booking/maps link AS WELL AS "tripAdvisorUrl".
- Provide up to 5 accommodation options per night with mixed price ranges.
- Provide 5 food recommendations per day.
- Include "researchSources" listing the TripAdvisor pages you actually relied on (8-15 entries).
- Give realistic estimatedPrice for every attraction and estimatedCost for every main transport link.
- Base every price on real local price levels at that destination (what a visitor actually pays there in the local currency today), then express it in ${currency || "EUR"}. Do not use home-country prices.
- Stay within the maximum budget per person.
- All costs in ${currency || "EUR"}.`;

    // Build destination description from structured data
    const destinationDesc = (destinations || [])
      .filter((d: any) => d.country)
      .map((d: any) => d.cities ? `${d.cities} in ${d.country}` : d.country)
      .join(", then ");

    const userPrompt = `TRIPADVISOR RESEARCH CONTEXT (use as primary source — these are the live top organic results from https://www.tripadvisor.co.za):

${researchBlock || "(No research results were retrievable for these destinations — fall back to your general knowledge but still produce TripAdvisor search URLs for every place.)"}

────────────────────────────────────────

Now create a detailed multi-destination travel plan with these parameters:
- Departure from: ${departure}
- Destinations (in order): ${destinationDesc || destination}
- Transport type for main travel: ${transportType}
- Total days (including travel): ${totalDays}
- Tourism type(s): ${tourismLabels}
- Maximum budget per person: ${maxBudget} ${currency || "EUR"}
${additionalNotes ? `- Additional notes: ${additionalNotes}` : ""}

The traveller wants to visit ALL listed destinations. Distribute days across all countries/cities logically. Include travel days between destinations. Anchor every attraction, restaurant, and hotel on the TripAdvisor research above wherever possible, and ALWAYS include a tripAdvisorUrl on each item.`;

    const response = await geminiFetch(GEMINI_MODEL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GEMINI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    }, { budgetMs: 100_000, attemptTimeoutMs: 80_000, attemptsPerModel: 1 });

    if (!response.ok) return await aiErrorResponse("ai-trip-builder", response);

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return new Response(JSON.stringify({ error: "No content generated" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse the JSON from the AI response
    let tripPlan;
    try {
      const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      tripPlan = JSON.parse(cleaned);
    } catch {
      console.error("Failed to parse AI response:", content);
      return new Response(JSON.stringify({ error: "Failed to parse AI response", raw: content }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ─── 3. Server-side guarantee: ensure every item has a tripAdvisorUrl ──
    // Even if the model omits one we backfill with a TripAdvisor search URL
    // so the UI never renders a broken/empty link.
    const ensureTaUrl = (name: string, city?: string): string =>
      tripAdvisorSearchUrl([name, city].filter(Boolean).join(" "));

    if (Array.isArray(tripPlan?.itinerary)) {
      for (const day of tripPlan.itinerary) {
        const cityHint = Array.isArray(day?.locations) ? day.locations[0] : "";
        // Normalise attractions: spec changed from string[] → object[].
        if (Array.isArray(day.attractions)) {
          day.attractions = day.attractions.map((a: any) => {
            if (typeof a === "string") {
              return { name: a, tripAdvisorUrl: ensureTaUrl(a, cityHint), notes: "" };
            }
            return {
              name: a?.name ?? "",
              notes: a?.notes ?? "",
              estimatedPrice: typeof a?.estimatedPrice === "number" ? a.estimatedPrice : undefined,
              tripAdvisorUrl: a?.tripAdvisorUrl || ensureTaUrl(a?.name ?? "", cityHint),
            };
          });
        }
        if (Array.isArray(day.accommodations)) {
          day.accommodations = day.accommodations.map((acc: any) => ({
            ...acc,
            tripAdvisorUrl: acc?.tripAdvisorUrl || ensureTaUrl(acc?.name ?? "", acc?.location || cityHint),
          }));
        }
        if (Array.isArray(day.foodRecommendations)) {
          day.foodRecommendations = day.foodRecommendations.map((food: any) => ({
            ...food,
            tripAdvisorUrl: food?.tripAdvisorUrl || ensureTaUrl(food?.name ?? "", cityHint),
          }));
        }
      }
    }

    // Backfill researchSources with the raw TripAdvisor hits we collected
    // if the AI didn't return any.
    if (!Array.isArray(tripPlan.researchSources) || tripPlan.researchSources.length === 0) {
      tripPlan.researchSources = allResearchHits.slice(0, 12).map((h) => ({
        label: "TripAdvisor",
        title: h.title,
        url: h.url,
      }));
    }

    return new Response(JSON.stringify({ tripPlan, researchCount: allResearchHits.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-trip-builder error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}

// ─── Free trial gate ─────────────────────────────────────────────────
// Paid members build unlimited plans. During the 6 free days after sign-up
// members build up to 10 plans a day (fair use). After that, unpaid members get
// 2 free plans in total (counted in ai_trip_credits). A plan is given back if
// generation fails.
const FREE_TRIP_LIMIT = 2;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const service = getServiceClient();
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!service || !token) return json({ error: "Please sign in to build a trip plan." }, 401);

  const { data: userData, error: userErr } = await service.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userErr || !userId) return json({ error: "Please sign in to build a trip plan." }, 401);

  let claim = "premium";
  const { data: claimed, error: claimErr } = await service.rpc("claim_ai_trip", { p_user_id: userId });
  if (claimErr) {
    // Don't lock members out if the counter is unavailable; log it so it gets fixed.
    console.error("claim_ai_trip failed:", claimErr.message);
  } else {
    claim = String(claimed);
  }

  if (claim === "trial_limit") {
    return json(
      {
        error: "You've built 10 trip plans today, the daily limit during your free days. You can build more tomorrow, or choose a plan for unlimited plans.",
        code: "TRIAL_DAILY_LIMIT",
      },
      429,
    );
  }

  if (claim === "limit") {
    return json(
      {
        error: `You've used your ${FREE_TRIP_LIMIT} free trip plans. Upgrade to premium to keep planning.`,
        code: "FREE_LIMIT",
      },
      402,
    );
  }

  let res: Response;
  try {
    res = await buildTrip(req);
  } catch (e) {
    console.error("ai-trip-builder error:", e);
    res = json({ error: "Unknown error" }, 500);
  }
  if (!res.ok && (claim === "free" || claim === "trial")) {
    const fn = claim === "free" ? "refund_ai_trip" : "refund_ai_trip_trial";
    const { error: refundErr } = await service.rpc(fn, { p_user_id: userId });
    if (refundErr) console.error(`${fn} failed:`, refundErr.message);
  }
  return res;
});

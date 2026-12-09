import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * ai-quick-trip — public, lightweight AI trip teaser
 *
 * Returns a SHORT preview (title, blurb, countries, suggested days, 3-5
 * highlights) — intentionally NO full itinerary, NO costs, NO transport, NO
 * accommodations. Used as a free teaser on the homepage to encourage signup
 * for the full AI Trip Builder.
 */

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const rawQuery = typeof body?.query === "string" ? body.query.trim() : "";

    if (!rawQuery || rawQuery.length < 2) {
      return new Response(JSON.stringify({ error: "Please enter a destination or trip idea.", code: "BAD_INPUT" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (rawQuery.length > 300) {
      return new Response(JSON.stringify({ error: "Please keep your trip idea under 300 characters.", code: "BAD_INPUT" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      console.error("ai-quick-trip: GEMINI_API_KEY secret is missing");
      return new Response(
        JSON.stringify({
          error: "The AI planner is not set up correctly. We've been notified; please try again later.",
          code: "AI_NOT_CONFIGURED",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash";

    const systemPrompt = `You generate SHORT travel teasers for a passionate-traveler directory. Your output is intentionally limited — a free preview that hints at a great trip without giving the full plan away.

Return ONLY a structured response via the suggest_quick_trip tool. Rules:
- title: 4-8 words, evocative, no clickbait
- summary: 2-3 sentences (max 60 words). Professional, factual tone — no hype, no emojis.
- countries: 1-4 ISO country names that the trip covers
- suggestedDays: realistic integer between 3 and 30
- bestSeason: ONE of "Spring", "Summer", "Autumn", "Winter", or "Year-round"
- highlights: exactly 4 short bullet phrases (max 8 words each), no full sentences
- difficulty: "Easy", "Moderate", or "Challenging"

Never include costs, prices, accommodation names, transport bookings, day-by-day itineraries, or contact info. Those are reserved for the full AI Trip Builder available to subscribers.`;

    const userPrompt = `Travel idea: ${rawQuery}\n\nGenerate a short teaser plan.`;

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
        tools: [
          {
            type: "function",
            function: {
              name: "suggest_quick_trip",
              description: "Return a short trip teaser.",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  summary: { type: "string" },
                  countries: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 4 },
                  suggestedDays: { type: "integer", minimum: 3, maximum: 30 },
                  bestSeason: {
                    type: "string",
                    enum: ["Spring", "Summer", "Autumn", "Winter", "Year-round"],
                  },
                  highlights: {
                    type: "array",
                    items: { type: "string" },
                    minItems: 3,
                    maxItems: 5,
                  },
                  difficulty: { type: "string", enum: ["Easy", "Moderate", "Challenging"] },
                },
                required: [
                  "title",
                  "summary",
                  "countries",
                  "suggestedDays",
                  "bestSeason",
                  "highlights",
                  "difficulty",
                ],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "suggest_quick_trip" } },
      }),
    }, { budgetMs: 40_000, attemptTimeoutMs: 20_000 });

    if (!response.ok) return await aiErrorResponse("ai-quick-trip", response);

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments;
    if (!argsStr) {
      console.error("ai-quick-trip: no tool call in response", JSON.stringify(data));
      return new Response(JSON.stringify({ error: "The AI didn't return a preview this time. Please tap Generate again.", code: "AI_EMPTY" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let teaser: unknown;
    try {
      teaser = JSON.parse(argsStr);
    } catch (e) {
      console.error("ai-quick-trip: JSON parse failed", argsStr);
      return new Response(JSON.stringify({ error: "The AI returned an unreadable preview. Please tap Generate again.", code: "AI_EMPTY" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ teaser }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-quick-trip error:", e);
    return new Response(
      JSON.stringify({ error: "Something went wrong while drafting your trip. Please try again.", code: "INTERNAL" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

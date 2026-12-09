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

// Google retires Gemini models over time. Try the configured model first, then
// newer fallbacks, so a retired model (404) doesn't break AI features.
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];

async function geminiFetch(model: string, init: RequestInit): Promise<Response> {
  const models = [model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model)];
  let res: Response | undefined;
  for (const m of models) {
    const body = JSON.parse(init.body as string);
    body.model = m;
    res = await fetch(GEMINI_URL, { ...init, body: JSON.stringify(body) });
    if (res.status !== 404) return res;
    console.warn(`Gemini model ${m} unavailable (404), trying the next one`);
    await res.body?.cancel();
  }
  return res!;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const rawQuery = typeof body?.query === "string" ? body.query.trim() : "";

    if (!rawQuery || rawQuery.length < 2) {
      return new Response(JSON.stringify({ error: "Please enter a destination or trip idea." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (rawQuery.length > 300) {
      return new Response(JSON.stringify({ error: "Query too long (max 300 chars)." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");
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
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Too many requests. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI service is temporarily unavailable. Please try again later." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await response.text();
      console.error("ai-quick-trip gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI generation failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments;
    if (!argsStr) {
      console.error("ai-quick-trip: no tool call in response", JSON.stringify(data));
      return new Response(JSON.stringify({ error: "No teaser generated" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let teaser: unknown;
    try {
      teaser = JSON.parse(argsStr);
    } catch (e) {
      console.error("ai-quick-trip: JSON parse failed", argsStr);
      return new Response(JSON.stringify({ error: "Failed to parse AI response" }), {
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
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

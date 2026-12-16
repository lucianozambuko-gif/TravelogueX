import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { DEFAULT_GEMINI_MODEL, fallbackModelsFromEnv, geminiFetch } from "../_shared/geminiFetch.ts";
import {
  HELP_ANSWER_TOOL,
  HELP_LIMITS,
  buildSystemPrompt,
  cleanHistory,
  cleanPagePath,
  parseHelpReply,
  type MemberContext,
  type PlanKey,
  type Portal,
} from "../_shared/helpGuide.ts";

/**
 * ai-help-assistant — answers "how do I…" questions about TravelogueX.
 *
 * Open to signed-out visitors (general answers) and members (answers fitted to
 * their portal and plan). It reads nothing else about the member and can't
 * change anything. Daily limits per member, per visitor (hashed IP address)
 * and for the whole site keep the AI bill small.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

let _service: SupabaseClient | null = null;
function serviceClient(): SupabaseClient | null {
  if (_service) return _service;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  _service = createClient(url, key, { auth: { persistSession: false } });
  return _service;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A stable, anonymous key for a signed-out visitor: a salted hash of their IP address. */
async function visitorBucket(req: Request): Promise<string> {
  const ip =
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const salt = Deno.env.get("HELP_IP_SALT") || Deno.env.get("SUPABASE_URL") || "traveloguex";
  return `v:${(await sha256Hex(`${salt}|${ip}`)).slice(0, 32)}`;
}

const PORTALS = new Set(["traveler", "travel_blogger", "travel_agent", "tourism_company"]);
const PLANS = new Set(["premium", "bundle", "business"]);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST.", code: "BAD_INPUT" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    if (question.length < 2) return json({ error: "Type a question first.", code: "BAD_INPUT" }, 400);
    if (question.length > HELP_LIMITS.questionChars) {
      return json({ error: `Please keep your question under ${HELP_LIMITS.questionChars} characters.`, code: "BAD_INPUT" }, 400);
    }

    const service = serviceClient();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!service || !GEMINI_API_KEY) {
      console.error("ai-help-assistant: missing", !service ? "service client" : "GEMINI_API_KEY");
      return json({ error: "The help assistant isn't available right now. Please use Help & support.", code: "AI_NOT_CONFIGURED" }, 500);
    }

    // Who is asking: a signed-in member, or a visitor.
    let ctx: MemberContext = { signedIn: false };
    let bucket: string;
    let limit = HELP_LIMITS.visitorPerDay;
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: userData } = token ? await service.auth.getUser(token) : { data: null };
    const userId = userData?.user?.id ?? null;
    if (userId) {
      bucket = `m:${userId}`;
      limit = HELP_LIMITS.memberPerDay;
      const { data: c, error: cErr } = await service.rpc("help_member_context", { p_user: userId });
      if (cErr) console.error("help_member_context failed:", cErr.message);
      const raw = (c ?? {}) as Record<string, unknown>;
      ctx = {
        signedIn: true,
        portal: PORTALS.has(String(raw.portal)) ? (raw.portal as Portal) : null,
        plan: PLANS.has(String(raw.plan)) ? (raw.plan as PlanKey) : null,
        paid: raw.paid === true,
        inFreeWeek: raw.in_free_week === true,
        admin: raw.admin === true,
      };
    } else {
      bucket = await visitorBucket(req);
    }

    const { data: claim, error: claimErr } = await service.rpc("claim_help_question", {
      p_bucket: bucket,
      p_limit: limit,
      p_site_limit: HELP_LIMITS.sitePerDay,
    });
    if (claimErr) {
      // Without the counter we can't keep costs in check, so don't answer.
      console.error("claim_help_question failed:", claimErr.message);
      return json({ error: "The help assistant isn't available right now. Please try again later.", code: "AI_BUSY" }, 503);
    }
    if (claim === "limit") {
      return json(
        {
          error: userId
            ? `You've asked ${limit} questions today, the daily limit. You can ask more tomorrow, or ask our team in Help & support.`
            : `You've asked ${limit} questions today. Sign in to ask more, or try again tomorrow.`,
          code: "DAILY_LIMIT",
        },
        429,
      );
    }
    if (claim === "busy") {
      return json({ error: "The help assistant has answered a lot of questions today. Please try again tomorrow, or use Help & support.", code: "SITE_LIMIT" }, 429);
    }

    const page = cleanPagePath(body?.page);
    const history = cleanHistory(body?.history);
    const model = Deno.env.get("GEMINI_HELP_MODEL") || Deno.env.get("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL;

    const res = await geminiFetch(model, {
      method: "POST",
      headers: { Authorization: `Bearer ${GEMINI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: buildSystemPrompt(ctx, page) },
          ...history,
          { role: "user", content: question },
        ],
        tools: [HELP_ANSWER_TOOL],
        tool_choice: { type: "function", function: { name: HELP_ANSWER_TOOL.function.name } },
      }),
    }, {
      label: "ai-help-assistant",
      budgetMs: 30_000,
      attemptTimeoutMs: 14_000,
      attemptsPerModel: 2,
      minAttemptMs: 4_000,
      fallbackModels: fallbackModelsFromEnv(Deno.env.get("GEMINI_FALLBACK_MODELS")),
    });

    const reply = res.ok ? parseHelpReply(await res.json().catch(() => null)) : null;
    if (!reply) {
      if (!res.ok) console.error("ai-help-assistant AI error:", res.status, (await res.text().catch(() => "")).slice(0, 500));
      else console.error("ai-help-assistant: empty reply");
      const { error: refundErr } = await service.rpc("refund_help_question", { p_bucket: bucket });
      if (refundErr) console.error("refund_help_question failed:", refundErr.message);
      return json({ error: "The help assistant is busy right now. Please try again in a minute.", code: "AI_BUSY" }, 503);
    }

    return json(reply);
  } catch (e) {
    console.error("ai-help-assistant error:", e);
    return json({ error: "Something went wrong. Please try again.", code: "INTERNAL" }, 500);
  }
});

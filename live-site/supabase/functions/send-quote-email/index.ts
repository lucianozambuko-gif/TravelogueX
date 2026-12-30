// send-quote-email: emails a quote to the member it is for, through Bird.
//
// Called by the site right after a Travel Agent sends or changes a quote: POST { quote_id }.
// Only the agent on the quote can trigger it. claim_agent_quote_email() checks that, limits
// repeats and returns the member's confirmed address, which never goes back to the agent.
//
// Settings (Supabase > Edge Functions > Secrets):
//   BIRD_API_KEY      Bird API key with "emails: write" only
//   QUOTE_EMAIL_FROM  sender address on a domain verified in Bird, e.g. quotes@traveloguex.com
//   SITE_URL          optional: the site's address, used for the button in the email
// Until the first two are set it answers { emailed: false, reason: "not_configured" } and the
// quote simply isn't emailed.
//
// Always answers 200 with { emailed, reason? } once the caller is signed in: an email that
// can't go out never undoes the quote.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import { birdEmailUrl, buildQuoteEmail, oneLine } from "../_shared/quoteEmail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const DEFAULT_SITE_URL = "https://traveloguexlivesite.vercel.app";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who?.user) return json({ error: "Please sign in again and retry." }, 401);

  let quoteId = "";
  try {
    quoteId = String((await req.json())?.quote_id ?? "");
  } catch { /* handled below */ }
  if (!UUID.test(quoteId)) return json({ error: "Which quote?" }, 400);

  const apiKey = (Deno.env.get("BIRD_API_KEY") ?? "").trim();
  const from = (Deno.env.get("QUOTE_EMAIL_FROM") ?? "").trim();
  const endpoint = birdEmailUrl(apiKey);
  if (!endpoint || !from) return json({ emailed: false, reason: "not_configured" });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: claim, error } = await admin.rpc("claim_agent_quote_email", { _quote: quoteId, _user: who.user.id });
  if (error) {
    console.error("claim_agent_quote_email", error.message);
    return json({ emailed: false, reason: "failed" });
  }
  if (!claim?.ok) return json({ emailed: false, reason: claim?.reason ?? "failed" });

  let accepted = false;
  // Only a clear refusal frees the claim. After a timeout the email may have gone out.
  let refused = false;
  try {
    const mail = buildQuoteEmail(claim, Deno.env.get("SITE_URL")?.trim() || DEFAULT_SITE_URL);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `quote-email-${claim.email_id}`,
      },
      body: JSON.stringify({
        from: { email: from, name: oneLine(`${claim.agent_name} via TravelogueX`, 100) },
        to: [claim.to],
        ...mail,
        category: "transactional",
        track_opens: false,
        track_clicks: false,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    accepted = res.ok;
    refused = !res.ok;
    // The status is enough to look it up in Bird; the body can repeat the address.
    if (!res.ok) console.error("Bird refused the quote email", res.status);
    await res.body?.cancel();
  } catch (e) {
    console.error("Bird could not be reached", (e as Error)?.name);
  }

  const log = admin.from("agent_quote_emails");
  const { error: logError } = accepted
    ? await log.update({ sent_at: new Date().toISOString() }).eq("id", claim.email_id)
    : refused
      ? await log.delete().eq("id", claim.email_id)
      : { error: null };
  if (logError) console.error("agent_quote_emails", logError.message);

  return json(accepted ? { emailed: true } : { emailed: false, reason: "failed" });
});

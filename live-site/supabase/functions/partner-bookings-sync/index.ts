// Fills in the state of bookings members made through TravelogueX's Travelpayouts partner links.
//
// Every signed-in partner click carries an anonymous sub_id (log_partner_click). This function
// reads Travelpayouts' booking report and copies each booking's state (processing / paid /
// canceled), date and price onto the matching click, so My bookings can show it.
//
// Setting: the TRAVELPAYOUTS_API_TOKEN secret (Travelpayouts > Profile > API token). Without it
// the function does nothing and answers { configured: false }, and the site shows clicks only.
//
// Who can start it: a signed-in member (My bookings), or the hourly database job
// (run_partner_sync), which sends the x-sync-secret header; it must match the Vault secret named
// partner_sync_secret (checked with check_partner_sync_secret).
//
// Any signed-in member's visit to My bookings may call it; Travelpayouts is asked at most once
// every 15 minutes for the whole site (claim_partner_sync), and all members' clicks are updated.
//
// Creator payouts: bookings whose sub_id belongs to a creator are also passed to
// sync_creator_partner_actions (the creator ledger), and new Travelpayouts payouts to TravelogueX are
// stored with the bookings they cover (sync_partner_payment). Nothing here creates money for a
// creator: an admin confirms each payout's rand amount in Admin before any commission exists.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import {
  TP_FIELDS_URL,
  TP_STATS_URL,
  TP_PAYMENTS_URL,
  TP_PAYMENT_ACTIONS_URL,
  chooseFields,
  fieldNames,
  paymentActionsFrom,
  paymentsFrom,
  toCreatorAction,
  type CreatorActionRow,
  latestPerSubId,
  resultRows,
  statsQuery,
  toActionUpdate,
  type ActionUpdate,
} from "../_shared/travelpayoutsStats.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Clicks older than this are no longer checked. */
const LOOKBACK_DAYS = 120;
const PAGE_SIZE = 1000;
const MAX_PAGES = 10;
/** Creator bookings are re-read for at least this long, so late confirmations and cancellations land. */
const CREATOR_MIN_LOOKBACK_DAYS = 45;
/** New Travelpayouts payouts looked at per run. */
const MAX_NEW_PAYMENTS = 6;

const dayString = (msAgo: number) => new Date(Date.now() - msAgo).toISOString().slice(0, 10);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const admin = createClient(url, serviceKey);

  // Started by the hourly database job (a secret kept in Supabase Vault) or by a signed-in member.
  const givenSecret = req.headers.get("x-sync-secret") ?? "";
  let fromSchedule = false;
  if (givenSecret.length >= 32) {
    const { data: ok } = await admin.rpc("check_partner_sync_secret", { _given: givenSecret });
    fromSchedule = ok === true;
  }
  if (!fromSchedule) {
    const authHeader = req.headers.get("Authorization") ?? "";
    const asUser = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: who } = await asUser.auth.getUser();
    if (!who?.user) return json({ error: "Sign in first" }, 401);
  }
  const trigger = fromSchedule ? String((await req.json().catch(() => ({})))?.trigger ?? "schedule").slice(0, 20) : "member";

  const token = (Deno.env.get("TRAVELPAYOUTS_API_TOKEN") ?? "").trim();
  if (!token) {
    await admin.from("partner_sync_state")
      .update({ last_error: "The Travelpayouts API token (TRAVELPAYOUTS_API_TOKEN) is not set", last_trigger: trigger }).eq("id", 1);
    return json({ configured: false });
  }
  const { data: claimed, error: claimErr } = await admin.rpc("claim_partner_sync");
  if (claimErr) return json({ configured: true, error: "Could not start the sync" }, 500);
  if (!claimed) return json({ configured: true, skipped: true });

  try {
    // Oldest click still worth checking: has a code, not settled (paid or canceled), recent enough.
    const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();
    const { data: oldest } = await admin
      .from("partner_clicks")
      .select("created_at")
      .not("sub_id", "is", null)
      .or("tp_state.is.null,tp_state.eq.processing")
      .gte("created_at", cutoff)
      .order("created_at", { ascending: true })
      .limit(1);
    const candidates: string[] = [];
    if (oldest && oldest.length) candidates.push(String(oldest[0].created_at).slice(0, 10));

    // Creator bookings not settled yet, and a rolling window while anyone is in the partner programme.
    const { data: openAction } = await admin
      .from("partner_actions")
      .select("booked_on")
      .is("commission_id", null)
      .or("state.is.null,state.eq.processing")
      .gte("booked_on", cutoff.slice(0, 10))
      .order("booked_on", { ascending: true })
      .limit(1);
    if (openAction && openAction.length && openAction[0].booked_on) candidates.push(String(openAction[0].booked_on));
    const { count: creators } = await admin.from("creator_profiles").select("member_id", { count: "exact", head: true });
    if ((creators ?? 0) > 0) candidates.push(dayString(CREATOR_MIN_LOOKBACK_DAYS * 86_400_000));

    if (candidates.length === 0) {
      await admin.from("partner_sync_state").update({ last_ok_at: new Date().toISOString(), last_error: "", last_matched: 0 }).eq("id", 1);
      return json({ configured: true, matched: 0 });
    }
    const since = candidates.sort()[0];

    const headers = { "X-Access-Token": token, "Content-Type": "application/json" };

    // Ask only for fields this account has (the field list differs between accounts).
    let available: string[] | null = null;
    const fieldsRes = await fetch(TP_FIELDS_URL, { headers });
    if (fieldsRes.ok) available = fieldNames(await fieldsRes.json());
    const fields = chooseFields(available);
    if (!fields.includes("sub_id")) throw new Error("Travelpayouts did not offer the sub_id field");

    const updates: ActionUpdate[] = [];
    const creatorRows: CreatorActionRow[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await fetch(TP_STATS_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(statsQuery(fields, since, page * PAGE_SIZE, PAGE_SIZE)),
      });
      if (!res.ok) {
        // Keep Travelpayouts' own explanation (it never holds the token), so Admin shows why.
        const why = (await res.text().catch(() => "")).replace(/\s+/g, " ").trim().slice(0, 200);
        throw new Error(`Travelpayouts answered ${res.status}${why ? ": " + why : ""}`);
      }
      const rows = resultRows(await res.json());
      for (const row of rows) {
        const u = toActionUpdate(row);
        if (u) updates.push(u);
        const c = toCreatorAction(row);
        if (c) creatorRows.push(c);
      }
      if (rows.length < PAGE_SIZE) break;
    }

    const bySub = latestPerSubId(updates);
    let matched = 0;
    for (const u of bySub.values()) {
      const { data, error } = await admin
        .from("partner_clicks")
        .update({
          tp_action_id: u.actionId,
          tp_state: u.state,
          tp_price_eur: u.priceEur,
          tp_booked_on: u.bookedOn,
          tp_updated_at: u.updatedAt ?? new Date().toISOString(),
        })
        .eq("sub_id", u.subId)
        .select("id");
      if (!error && data && data.length) matched += data.length;
    }

    // Creator ledger. A failure here is noted but doesn't undo the member updates above.
    let creatorNote = "";
    for (let i = 0; i < creatorRows.length; i += 500) {
      const { error } = await admin.rpc("sync_creator_partner_actions", { _rows: creatorRows.slice(i, i + 500) });
      if (error) { creatorNote = "creator bookings not saved: " + error.message; break; }
    }

    // Travelpayouts payouts to TravelogueX and the bookings each covers (finance API).
    if (!creatorNote) {
      try {
        creatorNote = await syncPayments(admin, headers);
      } catch (e) {
        creatorNote = "payouts not read: " + (e instanceof Error ? e.message : String(e));
      }
    }

    await admin.from("partner_sync_state")
      .update({
        last_ok_at: new Date().toISOString(), last_error: creatorNote.slice(0, 300), last_matched: matched,
        last_creator_bookings: creatorRows.length, last_trigger: trigger,
      })
      .eq("id", 1);
    return json({ configured: true, matched, creator_bookings: creatorRows.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("partner_sync_state").update({ last_error: message.slice(0, 300) }).eq("id", 1);
    return json({ configured: true, error: "Travelpayouts could not be read just now" }, 502);
  }
});

// deno-lint-ignore no-explicit-any
async function syncPayments(admin: any, headers: Record<string, string>): Promise<string> {
  const res = await fetch(TP_PAYMENTS_URL, { headers });
  if (!res.ok) return `payouts not read (Travelpayouts answered ${res.status})`;
  const payments = paymentsFrom(await res.json());
  const { data: known } = await admin.rpc("known_partner_payment_uuids");
  const seen = new Set<string>((known ?? []) as string[]);
  const fresh = payments.filter((p) => !seen.has(p.payment_uuid)).slice(0, MAX_NEW_PAYMENTS);
  for (const p of fresh) {
    const actions: { action_id: string; amount: number | null }[] = [];
    for (let offset = 0; offset < 3000; offset += 300) {
      const url = `${TP_PAYMENT_ACTIONS_URL}?payment_uuid=${encodeURIComponent(p.payment_uuid)}&limit=300&offset=${offset}`;
      const r = await fetch(url, { headers });
      if (!r.ok) return `payout ${p.payment_uuid} not read (Travelpayouts answered ${r.status})`;
      const page = paymentActionsFrom(await r.json());
      actions.push(...page);
      if (page.length < 300) break;
    }
    const { error } = await admin.rpc("sync_partner_payment", { _payment: p, _actions: actions });
    if (error) return "payout not saved: " + error.message;
  }
  return "";
}

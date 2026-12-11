// Optional payout adapter: pays an approved creator payout run through Paystack Transfers.
//
// Off unless BOTH are set: the creator_payout_provider setting is "paystack" (Admin > Creator payouts)
// and the PAYSTACK_SECRET_KEY function secret exists. Only an admin can call it, and it only touches
// items of a run an admin already approved (provider_payout_items). It never approves anything.
//
// Actions (POST JSON):
//   { action: "check_account", member_id }  -> asks Paystack whether the ID number matches the bank
//                                              account (R3 per check) and marks the details checked.
//   { action: "send", run_id }              -> sends each approved item once (the item id is the
//                                              Paystack reference, so a retry can't pay twice).
// If the Paystack account requires an OTP for transfers, each transfer waits in the Paystack
// dashboard for you to finish it there. Results arrive at creator-payouts-paystack-webhook.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import { PAYSTACK_API, isPaystackReference, matchBankCode, toCents, type PaystackBank } from "../_shared/paystackPayouts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const asUser = createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: who } = await asUser.auth.getUser();
  if (!who?.user) return json({ error: "Sign in first" }, 401);

  const admin = createClient(url, serviceKey);
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: who.user.id, _role: "admin" });
  if (!isAdmin) return json({ error: "Admins only" }, 403);

  const { data: setting } = await admin.from("withdrawal_settings").select("setting_value").eq("setting_key", "creator_payout_provider").maybeSingle();
  const provider = typeof setting?.setting_value === "string" ? setting.setting_value : "manual";
  const secret = (Deno.env.get("PAYSTACK_SECRET_KEY") ?? "").trim();
  if (provider !== "paystack" || !secret) return json({ configured: false, error: "Paystack payouts are switched off" }, 400);

  const ps = async (path: string, init?: RequestInit) => {
    const r = await fetch(PAYSTACK_API + path, {
      ...init,
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const body = await r.json().catch(() => ({}));
    return { ok: r.ok && body?.status !== false, body };
  };
  const banksFor = async (forChecks: boolean): Promise<PaystackBank[]> => {
    const q = `/bank?country=south%20africa&currency=ZAR&perPage=100${forChecks ? "&enabled_for_verification=true" : ""}`;
    const { ok, body } = await ps(q);
    return ok && Array.isArray(body?.data) ? body.data.map((b: { name: string; code: string }) => ({ name: b.name, code: String(b.code) })) : [];
  };

  let input: { action?: string; run_id?: string; member_id?: string };
  try { input = await req.json(); } catch { return json({ error: "Send JSON" }, 400); }

  if (input.action === "check_account" && input.member_id) {
    const { data: rows } = await admin.rpc("provider_details_for_check", { _member: input.member_id });
    const d = rows?.[0];
    if (!d) return json({ error: "No bank details saved" }, 404);
    const code = matchBankCode(await banksFor(true), d.branch_code, d.bank_name);
    if (!code) return json({ verified: false, reason: "Paystack can't check this bank. Check it by hand." });
    const { ok, body } = await ps("/bank/validate", {
      method: "POST",
      body: JSON.stringify({
        bank_code: code, country_code: "ZA", account_number: d.account_number, account_name: d.account_holder,
        account_type: "personal", document_type: d.id_type === "passport" ? "passportNumber" : "identityNumber",
        document_number: d.id_number,
      }),
    });
    const verified = ok && body?.data?.verified === true;
    if (verified) await admin.rpc("provider_mark_details_verified", { _member: input.member_id, _actor: who.user.id });
    return json({ verified, reason: verified ? "" : String(body?.data?.verificationMessage ?? body?.message ?? "Not verified").slice(0, 200) });
  }

  if (input.action === "send" && input.run_id) {
    const { data: items, error } = await admin.rpc("provider_payout_items", { _run: input.run_id });
    if (error) return json({ error: "Could not read the run" }, 500);
    const banks = await banksFor(false);
    const results: { item: string; status: string }[] = [];
    for (const it of items ?? []) {
      if (!isPaystackReference(it.item_id)) { results.push({ item: it.item_id, status: "bad reference" }); continue; }
      let recipient = it.recipient_code as string | null;
      if (!recipient) {
        const code = matchBankCode(banks, it.branch_code, it.bank_name);
        if (!code) {
          await admin.rpc("provider_note_item", { _item: it.item_id, _provider_status: "bank not found at Paystack" });
          results.push({ item: it.item_id, status: "bank not found: pay this one by EFT" });
          continue;
        }
        const r = await ps("/transferrecipient", {
          method: "POST",
          body: JSON.stringify({ type: "basa", name: it.account_holder, account_number: it.account_number, bank_code: code, currency: "ZAR" }),
        });
        recipient = r.ok ? String(r.body?.data?.recipient_code ?? "") : "";
        if (!recipient) {
          await admin.rpc("provider_note_item", { _item: it.item_id, _provider_status: "recipient refused" });
          results.push({ item: it.item_id, status: "recipient refused: " + String(r.body?.message ?? "").slice(0, 120) });
          continue;
        }
        await admin.rpc("provider_set_recipient", { _member: it.member_id, _code: recipient });
      }
      const t = await ps("/transfer", {
        method: "POST",
        body: JSON.stringify({
          source: "balance", amount: toCents(Number(it.amount)), currency: "ZAR", recipient,
          reference: it.item_id, reason: "TravelogueX creator payout",
        }),
      });
      const status = String(t.body?.data?.status ?? (t.ok ? "pending" : "refused"));
      if (t.ok) {
        await admin.rpc("provider_mark_item_sending", { _item: it.item_id, _reference: it.item_id, _provider_status: status });
      } else {
        await admin.rpc("provider_note_item", { _item: it.item_id, _provider_status: "transfer refused" });
      }
      results.push({ item: it.item_id, status: t.ok ? status : "refused: " + String(t.body?.message ?? "").slice(0, 120) });
    }
    return json({ configured: true, results });
  }

  return json({ error: "Unknown action" }, 400);
});

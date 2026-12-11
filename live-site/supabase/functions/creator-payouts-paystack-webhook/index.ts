// Paystack calls this when a creator payout transfer succeeds, fails or is reversed.
// The signature is checked with PAYSTACK_SECRET_KEY, and the transfer is looked up again at Paystack
// before the payout item is settled, so a forged or replayed call can't mark anything paid.
// Set its URL as the webhook in the Paystack dashboard. Deploy with JWT checking off (Paystack sends none).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import { PAYSTACK_API, paystackSignature, sameString, transferOutcome } from "../_shared/paystackPayouts.ts";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const secret = (Deno.env.get("PAYSTACK_SECRET_KEY") ?? "").trim();
  if (!secret) return new Response("Not configured", { status: 503 });

  const raw = await req.text();
  const given = req.headers.get("x-paystack-signature") ?? "";
  if (!sameString(await paystackSignature(secret, raw), given)) return new Response("Bad signature", { status: 401 });

  let event: { event?: string; data?: { reference?: string } };
  try { event = JSON.parse(raw); } catch { return new Response("Bad body", { status: 400 }); }
  const reference = String(event.data?.reference ?? "");
  if (!/^[0-9a-f-]{36}$/.test(reference) || !transferOutcome(String(event.event ?? ""))) return new Response("ignored");

  // Ask Paystack directly rather than trusting the event body.
  const v = await fetch(`${PAYSTACK_API}/transfer/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const body = await v.json().catch(() => ({}));
  const outcome = transferOutcome("", String(body?.data?.status ?? ""));
  if (!outcome) return new Response("pending");

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await admin.rpc("settle_payout_item", {
    _item: reference,
    _paid: outcome === "paid",
    _reference: String(body?.data?.transfer_code ?? reference),
    _reason: outcome === "paid" ? "" : String(body?.data?.reason ?? body?.data?.failures ?? "Paystack transfer failed").slice(0, 200),
  });
  return new Response(error ? "error" : "ok", { status: error ? 500 : 200 });
});

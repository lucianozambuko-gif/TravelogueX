/**
 * Consultancy sessions paid through PayFast: the ITN marks a session paid
 * only when PayFast settled at least its price, for every currency.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handlePayfastItn, md5 } from "./index.ts";

const PASSPHRASE = "test-passphrase";
const SESSION_ID = "d0000000-0000-0000-0000-000000000001";

function stub(session: Record<string, unknown>, intent: Record<string, unknown> | null) {
  const updates: unknown[] = [];
  const client = {
    from(table: string) {
      const chain: any = {
        select() { return chain; },
        eq() { return chain; },
        is() { return chain; },
        limit() { return chain; },
        maybeSingle() {
          if (table === "consultancy_sessions") return Promise.resolve({ data: session, error: null });
          if (table === "payment_intents") return Promise.resolve({ data: intent, error: null });
          return Promise.resolve({ data: null, error: null });
        },
        then(resolve: any) { resolve({ data: [], error: null }); },
        update(patch: unknown) {
          updates.push(patch);
          const u: any = { eq() { return u; }, is() { return u; }, select() { return Promise.resolve({ data: [{ id: SESSION_ID }], error: null }); } };
          return u;
        },
      };
      return chain;
    },
  };
  return { client, updates };
}

function request(amount: number) {
  const data: Record<string, string> = {
    m_payment_id: "PAY-CONS-1",
    pf_payment_id: "pf-PAY-CONS-1",
    payment_status: "COMPLETE",
    item_name: "Consultancy Session",
    amount_gross: amount.toFixed(2),
    amount_fee: "0.00",
    amount_net: amount.toFixed(2),
    custom_str1: "consultancy_session",
    custom_str2: "user-client",
    custom_str3: "member-consultant",
    custom_str4: JSON.stringify({ kind: "consultancy", id: SESSION_ID }),
  };
  const sig = Object.keys(data)
    .filter((k) => data[k] !== "")
    .map((k) => `${k}=${encodeURIComponent(data[k]).replace(/%20/g, "+")}`)
    .join("&");
  data.signature = md5(`${sig}&passphrase=${encodeURIComponent(PASSPHRASE).replace(/%20/g, "+")}`);
  return new Request("https://example.test/payfast-itn", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(data).toString(),
  });
}

const eurSession = { id: SESSION_ID, status: "pending", rate: 10, currency: "EUR", payment_id: null, paid_at: null };

Deno.test("ITN consultancy: R1 for a EUR session is refused", async () => {
  const s = stub(eurSession, { expected_amount: 205 });
  const res = await handlePayfastItn(request(1), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 400);
  assertEquals(s.updates.length, 0);
});

Deno.test("ITN consultancy: the saved price marks the session paid", async () => {
  const s = stub(eurSession, { expected_amount: 205 });
  const res = await handlePayfastItn(request(205), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 200);
  assertEquals(s.updates.length, 1);
});

Deno.test("ITN consultancy: older payment without a saved price uses the floor", async () => {
  const low = stub(eurSession, null);
  assertEquals((await handlePayfastItn(request(100), { supabaseClient: low.client, passphraseOverride: PASSPHRASE })).status, 400);
  const ok = stub(eurSession, null);
  assertEquals((await handlePayfastItn(request(190), { supabaseClient: ok.client, passphraseOverride: PASSPHRASE })).status, 200);
  assertEquals(ok.updates.length, 1);
});

Deno.test("ITN consultancy: ZAR session still needs the full rate", async () => {
  const zar = { ...eurSession, rate: 300, currency: "ZAR" };
  const s = stub(zar, null);
  assertEquals((await handlePayfastItn(request(299), { supabaseClient: s.client, passphraseOverride: PASSPHRASE })).status, 400);
  const t = stub(zar, null);
  assertEquals((await handlePayfastItn(request(300), { supabaseClient: t.client, passphraseOverride: PASSPHRASE })).status, 200);
});

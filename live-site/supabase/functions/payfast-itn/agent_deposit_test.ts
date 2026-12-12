/**
 * PayFast ITN handling for agent quote deposits: the handler passes the
 * quote id, payment id and settled amount to mark_agent_quote_paid and
 * answers PayFast from the database's verdict, writing nothing itself.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handlePayfastItn, md5 } from "./index.ts";

const PASSPHRASE = "test-passphrase";
const QUOTE_ID = "c0000000-0000-0000-0000-000000000001";

function stub(verdict: string | null, error: unknown = null) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const writes: string[] = [];
  const client = {
    from(table: string) {
      const chain: any = {
        select() { return chain; },
        eq() { return chain; },
        is() { return chain; },
        limit() { return chain; },
        maybeSingle() { return Promise.resolve({ data: null, error: null }); },
        then(resolve: any) { resolve({ data: [], error: null }); },
        insert() { writes.push(`insert:${table}`); return Promise.resolve({ data: null, error: null }); },
        update() { writes.push(`update:${table}`); return chain; },
      };
      return chain;
    },
    rpc(fn: string, args: Record<string, unknown>) {
      calls.push({ fn, args });
      return Promise.resolve({ data: verdict, error });
    },
  };
  return { client, calls, writes };
}

function payload(amount: number, custom4: string, status = "COMPLETE") {
  const data: Record<string, string> = {
    m_payment_id: "PAY-DEP-1",
    pf_payment_id: "pf-PAY-DEP-1",
    payment_status: status,
    item_name: "Deposit: Cape Town week (Ann)",
    amount_gross: amount.toFixed(2),
    amount_fee: "0.00",
    amount_net: amount.toFixed(2),
    custom_str1: "agent_deposit",
    custom_str2: "user-traveller",
    custom_str3: "member-traveller",
    custom_str4: custom4,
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

const quotePayload = JSON.stringify({ kind: "agent_quote", id: QUOTE_ID });

Deno.test("ITN deposit: paid deposit goes to the database once with the settled amount", async () => {
  const s = stub("paid");
  const res = await handlePayfastItn(payload(6000, quotePayload), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 200);
  assertEquals(s.calls, [{ fn: "mark_agent_quote_paid", args: { _quote: QUOTE_ID, _payment_id: "PAY-DEP-1", _amount: 6000 } }]);
  assertEquals(s.writes, []);
});

Deno.test("ITN deposit: repeat delivery is acknowledged", async () => {
  const s = stub("already_paid");
  const res = await handlePayfastItn(payload(6000, quotePayload), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 200);
});

Deno.test("ITN deposit: underpayment is refused", async () => {
  const s = stub("underpaid");
  const res = await handlePayfastItn(payload(1, quotePayload), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 400);
  assertEquals(await res.text(), "Amount mismatch");
});

Deno.test("ITN deposit: database error asks PayFast to retry", async () => {
  const s = stub(null, { message: "boom" });
  const res = await handlePayfastItn(payload(6000, quotePayload), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 500);
});

Deno.test("ITN deposit: missing quote id touches nothing", async () => {
  const s = stub("paid");
  const res = await handlePayfastItn(payload(6000, ""), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 200);
  assertEquals(s.calls.length, 0);
});

Deno.test("ITN deposit: payment not complete touches nothing", async () => {
  const s = stub("paid");
  const res = await handlePayfastItn(payload(6000, quotePayload, "CANCELLED"), { supabaseClient: s.client, passphraseOverride: PASSPHRASE });
  assertEquals(res.status, 200);
  assertEquals(s.calls.length, 0);
});

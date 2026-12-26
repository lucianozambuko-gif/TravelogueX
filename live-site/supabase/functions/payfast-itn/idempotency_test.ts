/**
 * End-to-end idempotency test for the PayFast ITN handler.
 *
 * Verifies that when PayFast retries the same successful webhook event
 * (which happens whenever the receiver returned anything other than
 * `200 OK` quickly enough), the handler:
 *   1. Activates the correct user / member exactly once.
 *   2. Writes exactly one row per entitlement (subscription + each
 *      priority slot) on the first delivery.
 *   3. Performs zero additional writes on subsequent deliveries.
 *
 * The handler is exercised through its real `handlePayfastItn` entry
 * point with a properly-signed payload and a stub Supabase client that
 * records every `from(...).insert(...)` and `from(...).select(...)`
 * call so we can assert exact behaviour.
 */

import {
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handlePayfastItn, md5 } from "./index.ts";

const PASSPHRASE = "test-passphrase";

// ── Stub Supabase client ──────────────────────────────────────────────
interface InsertRecord { table: string; row: any }
interface SelectRecord { table: string; filters: Record<string, unknown> }

interface StubState {
  /** Rows that "exist" in each table — keyed by table name. */
  rows: Record<string, any[]>;
  inserts: InsertRecord[];
  selects: SelectRecord[];
}

/** Active package prices in EUR, as in subscription_packages. */
const PACKAGE_ROWS = [
  { package_type: "premium", price: 5, is_active: true },
  { package_type: "priority", price: 35, is_active: true },
  { package_type: "bundle", price: 38, is_active: true },
  { package_type: "business", price: 120, is_active: true },
];

function newState(extra: Record<string, any[]> = {}): StubState {
  return { rows: { subscription_packages: [...PACKAGE_ROWS], ...extra }, inserts: [], selects: [] };
}

function makeStubSupabase(state: StubState) {
  const buildSelectChain = (table: string) => {
    const filters: Record<string, unknown> = {};
    const chain: any = {
      eq(col: string, val: unknown) {
        filters[col] = val;
        return chain;
      },
      is(col: string, val: unknown) {
        filters[col] = val;
        return chain;
      },
      gte() { return chain; },
      order() { return chain; },
      limit() { return chain; },
      maybeSingle() {
        const data = (state.rows[table] || []).find((r) =>
          Object.entries(filters).every(([k, v]) => r[k] === v)
        ) ?? null;
        return Promise.resolve({ data, error: null });
      },
      then(resolve: any) {
        // When awaited directly (no .maybeSingle / .single), return all
        // matching rows like Supabase does.
        state.selects.push({ table, filters: { ...filters } });
        const data = (state.rows[table] || []).filter((r) =>
          Object.entries(filters).every(([k, v]) => r[k] === v)
        );
        resolve({ data, error: null });
      },
    };
    return chain;
  };

  return {
    from(table: string) {
      return {
        select(_cols?: string) {
          return buildSelectChain(table);
        },
        insert(row: any) {
          state.inserts.push({ table, row });
          state.rows[table] = state.rows[table] ?? [];
          state.rows[table].push(row);
          const result: any = Promise.resolve({ data: null, error: null });
          // insert(...).select(...).maybeSingle(), as the plan insert uses.
          const saved = Promise.resolve({ data: { id: `row-${state.inserts.length}`, ...row }, error: null });
          result.select = () => ({ single: () => saved, maybeSingle: () => saved });
          return result;
        },
        update(_patch: any) {
          // Not exercised by subscription/bundle paths in this test.
          return {
            eq() { return this; },
            is() { return this; },
            select() { return Promise.resolve({ data: [], error: null }); },
          };
        },
      };
    },
  };
}

// ── ITN payload builder ───────────────────────────────────────────────
function buildItnPayload(opts: {
  paymentType: "subscription" | "priority" | "bundle" | "business" | "ad";
  paymentId: string;
  userId: string;
  memberId: string;
  amount: number;
  slots?: Array<{ countries: string[]; classifications: string[] }>;
}): string {
  const data: Record<string, string> = {
    m_payment_id: opts.paymentId,
    pf_payment_id: `pf-${opts.paymentId}`,
    payment_status: "COMPLETE",
    item_name: "Test Package",
    amount_gross: opts.amount.toFixed(2),
    amount_fee: "0.00",
    amount_net: opts.amount.toFixed(2),
    custom_str1: opts.paymentType,
    custom_str2: opts.userId,
    custom_str3: opts.memberId,
    custom_str4: opts.slots ? JSON.stringify(opts.slots) : "",
  };
  // Compute signature using the same canonicalisation the handler uses.
  const sigString = Object.keys(data)
    .filter((k) => data[k] !== "")
    .map((k) => `${k}=${encodeURIComponent(data[k]).replace(/%20/g, "+")}`)
    .join("&");
  const sigInput =
    `${sigString}&passphrase=${encodeURIComponent(PASSPHRASE).replace(/%20/g, "+")}`;
  data.signature = md5(sigInput);
  return new URLSearchParams(data).toString();
}

function buildRequest(body: string): Request {
  return new Request("https://example.test/payfast-itn", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
}

// ── Tests ─────────────────────────────────────────────────────────────

Deno.test("ITN: subscription is activated exactly once on first delivery", async () => {
  const state = newState();
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "subscription",
    paymentId: "PAY-SUB-001",
    userId: "user-aaa",
    memberId: "member-aaa",
    amount: 95.00,
  });

  const res = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(res.status, 200);
  await res.text();

  const subInserts = state.inserts.filter((i) => i.table === "member_subscriptions");
  assertEquals(subInserts.length, 1, "expected exactly one subscription insert");
  assertEquals(subInserts[0].row.user_id, "user-aaa");
  assertEquals(subInserts[0].row.member_id, "member-aaa");
  assertEquals(subInserts[0].row.payment_id, "PAY-SUB-001");
  assertEquals(subInserts[0].row.status, "active");
});

Deno.test("ITN: duplicate subscription delivery is a no-op (no double activation)", async () => {
  const state = newState();
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "subscription",
    paymentId: "PAY-SUB-002",
    userId: "user-bbb",
    memberId: "member-bbb",
    amount: 95.00,
  });

  // First delivery — activates the subscription.
  const r1 = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  await r1.text();

  // PayFast retries — same payload, same payment_id. Must be ignored.
  const r2 = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(r2.status, 200, "duplicate ITN should still be acknowledged with 200");
  await r2.text();

  // Third retry just to be thorough.
  const r3 = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  await r3.text();

  const subInserts = state.inserts.filter((i) => i.table === "member_subscriptions");
  assertEquals(
    subInserts.length,
    1,
    `expected exactly 1 subscription row after 3 ITN deliveries, got ${subInserts.length}`,
  );
  assertEquals(subInserts[0].row.user_id, "user-bbb");
  assertEquals(subInserts[0].row.payment_id, "PAY-SUB-002");
});

Deno.test("ITN: bundle delivery activates one subscription + N priority rows exactly once", async () => {
  const state = newState();
  const supabaseClient = makeStubSupabase(state);

  const slots = [
    { countries: ["Peru"], classifications: ["adventure"] },
    { countries: ["Italy"], classifications: ["culture"] },
  ];

  const body = buildItnPayload({
    paymentType: "bundle",
    paymentId: "PAY-BUNDLE-001",
    userId: "user-ccc",
    memberId: "member-ccc",
    // Bundle (38 EUR) + 1 extra slot (35 EUR) at ~20 ZAR/EUR.
    amount: 1460.00,
    slots,
  });

  // Three identical retries — only the first should write rows.
  for (let i = 0; i < 3; i++) {
    const res = await handlePayfastItn(buildRequest(body), {
      supabaseClient,
      passphraseOverride: PASSPHRASE,
    });
    assertEquals(res.status, 200);
    await res.text();
  }

  const subInserts = state.inserts.filter((i) => i.table === "member_subscriptions");
  const priInserts = state.inserts.filter((i) => i.table === "priority_subscriptions");

  assertEquals(subInserts.length, 1, "subscription should be inserted exactly once");
  assertEquals(priInserts.length, slots.length, `priority slots should be inserted exactly ${slots.length} times`);

  // Correctness of attribution.
  assertEquals(subInserts[0].row.user_id, "user-ccc");
  assertEquals(subInserts[0].row.member_id, "member-ccc");
  for (const ins of priInserts) {
    assertEquals(ins.row.member_id, "member-ccc");
    assertEquals(ins.row.payment_id, "PAY-BUNDLE-001");
  }
  // Ensure both slot rows carry distinct selections — i.e. we didn't
  // collapse the slots into a single row by mistake.
  assertNotEquals(priInserts[0].row.countries[0], priInserts[1].row.countries[0]);
});

Deno.test("ITN: malformed signature is rejected and writes nothing", async () => {
  const state = newState();
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "subscription",
    paymentId: "PAY-SUB-BAD",
    userId: "user-ddd",
    memberId: "member-ddd",
    amount: 95.00,
  });
  // Tamper with the signature.
  const tampered = body.replace(/signature=[a-f0-9]+/, "signature=deadbeef");

  const res = await handlePayfastItn(buildRequest(tampered), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(res.status, 400);
  await res.text();
  assertEquals(state.inserts.length, 0, "no rows should be written for an invalid signature");
});

// ── Price checks ──────────────────────────────────────────────────────

Deno.test("ITN: underpaid plan (R1 for Business) is refused and writes nothing", async () => {
  const state = newState();
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "business",
    paymentId: "PAY-BIZ-CHEAP",
    userId: "user-eee",
    memberId: "member-eee",
    amount: 1.00,
  });

  const res = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(res.status, 400);
  await res.text();
  assertEquals(state.inserts.length, 0, "an underpaid plan must not be activated");
});

Deno.test("ITN: payment below the saved expected amount is refused", async () => {
  const state = newState({
    payment_intents: [{ payment_id: "PAY-SUB-INTENT", expected_amount: 94.84, slots: null }],
  });
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "subscription",
    paymentId: "PAY-SUB-INTENT",
    userId: "user-fff",
    memberId: "member-fff",
    amount: 80.00,
  });

  const res = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(res.status, 400);
  await res.text();
  assertEquals(state.inserts.length, 0);
});

Deno.test("ITN: payment matching the saved expected amount activates the plan and its slots", async () => {
  const slots = [
    { countries: ["Kenya"], classifications: ["safari"] },
    { countries: ["Peru"], classifications: ["adventure"] },
    { countries: ["Japan"], classifications: ["culture"] },
  ];
  const state = newState({
    payment_intents: [{ payment_id: "PAY-BIZ-OK", expected_amount: 2276.22, slots }],
  });
  const supabaseClient = makeStubSupabase(state);

  const body = buildItnPayload({
    paymentType: "business",
    paymentId: "PAY-BIZ-OK",
    userId: "user-ggg",
    memberId: "member-ggg",
    amount: 2276.22,
  });

  const res = await handlePayfastItn(buildRequest(body), {
    supabaseClient,
    passphraseOverride: PASSPHRASE,
  });
  assertEquals(res.status, 200);
  await res.text();
  assertEquals(state.inserts.filter((i) => i.table === "member_subscriptions").length, 1);
  assertEquals(state.inserts.filter((i) => i.table === "priority_subscriptions").length, 3);
});

// ── Ads ───────────────────────────────────────────────────────────────

Deno.test("ITN: an ad payment is settled by the database and never touches plans", async () => {
  for (const [outcome, status] of [["paid", 200], ["already", 200], ["held", 200], ["underpaid", 400], ["unknown", 400]] as const) {
    const state = newState();
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const supabaseClient = {
      ...makeStubSupabase(state),
      rpc: (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        return Promise.resolve({ data: outcome, error: null });
      },
    };
    const body = buildItnPayload({ paymentType: "ad", paymentId: "PAY-AD-1", userId: "u", memberId: "m", amount: 299 });
    const res = await handlePayfastItn(buildRequest(body), { supabaseClient, passphraseOverride: PASSPHRASE });
    await res.text();
    assertEquals(res.status, status);
    assertEquals(calls, [{ fn: "settle_ad_order", args: { _payment: "PAY-AD-1", _amount: 299, _reference: "pf-PAY-AD-1" } }]);
    assertEquals(state.inserts.length, 0);
  }
});

Deno.test("ITN: without a passphrase every payment message is refused", async () => {
  const state = newState();
  const body = buildItnPayload({ paymentType: "business", paymentId: "PAY-FAKE", userId: "u", memberId: "m", amount: 299 });
  const res = await handlePayfastItn(buildRequest(body), { supabaseClient: makeStubSupabase(state), passphraseOverride: "" });
  await res.text();
  assertEquals(res.status, 503);
  assertEquals(state.inserts.length, 0);
});

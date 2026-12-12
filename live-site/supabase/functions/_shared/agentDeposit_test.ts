import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  agentQuotePayload,
  depositItemName,
  itnResponseFor,
  parseAgentQuotePayload,
} from "./agentDeposit.ts";

const ID = "c0000000-0000-0000-0000-000000000001";

Deno.test("quote payload round-trips and fits custom_str4", () => {
  const raw = agentQuotePayload(ID);
  assertEquals(parseAgentQuotePayload(raw), ID);
  assertEquals(raw.length <= 255, true);
});

Deno.test("other payloads are not quotes", () => {
  assertEquals(parseAgentQuotePayload(""), null);
  assertEquals(parseAgentQuotePayload(null), null);
  assertEquals(parseAgentQuotePayload('{"kind":"consultancy","id":"' + ID + '"}'), null);
  assertEquals(parseAgentQuotePayload('{"kind":"agent_quote","id":"not-a-uuid"}'), null);
  assertEquals(parseAgentQuotePayload('[{"countries":["ZA"]}]'), null);
});

Deno.test("item name stays within 100 characters", () => {
  assertEquals(depositItemName("Cape Town week", "Ann"), "Deposit: Cape Town week (Ann)");
  assertEquals(depositItemName("x".repeat(200), "Ann").length, 100);
});

Deno.test("only underpayment is refused", () => {
  assertEquals(itnResponseFor("paid").status, 200);
  assertEquals(itnResponseFor("already_paid").status, 200);
  assertEquals(itnResponseFor("not_open").status, 200);
  assertEquals(itnResponseFor("not_found").status, 200);
  assertEquals(itnResponseFor("underpaid"), { status: 400, body: "Amount mismatch" });
  assertEquals(itnResponseFor(undefined).status, 500);
});

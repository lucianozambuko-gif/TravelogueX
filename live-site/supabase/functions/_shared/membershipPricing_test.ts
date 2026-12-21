import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  agentMonthlyPrice,
  countSlots,
  expectedEurTotal,
  isPaidInFull,
  priceInZar,
  pricesFromRows,
} from "./membershipPricing.ts";

const prices = pricesFromRows([
  { package_type: "premium", price: "5.00" },
  { package_type: "priority", price: 35 },
  { package_type: "bundle", price: 38 },
  { package_type: "business", price: 120 },
  { package_type: "unknown", price: 999 },
]);

Deno.test("plan prices include their slots and charge only for extra ones", () => {
  assertEquals(expectedEurTotal("subscription", 0, prices), 5);
  assertEquals(expectedEurTotal("subscription", 4, prices), 5);
  assertEquals(expectedEurTotal("bundle", 1, prices), 38);
  assertEquals(expectedEurTotal("bundle", 3, prices), 38 + 2 * 35);
  assertEquals(expectedEurTotal("business", 3, prices), 120);
  assertEquals(expectedEurTotal("business", 4, prices), 155);
  assertEquals(expectedEurTotal("priority", 2, prices), 70);
});

Deno.test("priority purchase with no slots, or a missing price, has no price", () => {
  assertEquals(expectedEurTotal("priority", 0, prices), null);
  assertEquals(expectedEurTotal("business", 3, {}), null);
  assertEquals(expectedEurTotal("bundle", 2, { bundle: 38 }), null);
});

Deno.test("paid in full allows one cent of rounding, no more", () => {
  assertEquals(isPaidInFull(94.83, 94.84), true);
  assertEquals(isPaidInFull(94.82, 94.84), false);
  assertEquals(isPaidInFull(Number.NaN, 94.84), false);
});

Deno.test("slot counting accepts arrays and JSON strings", () => {
  assertEquals(countSlots([{}, {}]), 2);
  assertEquals(countSlots('[{"countries":[]}]'), 1);
  assertEquals(countSlots('{"kind":"consultancy"}'), 0);
  assertEquals(countSlots(null), 0);
});

Deno.test("the monthly Travel Agent plan is priced from its own row", () => {
  assertEquals(expectedEurTotal("agent", 0, prices), null);
  assertEquals(agentMonthlyPrice([{ package_type: "agent", price: 0, currency: "ZAR", is_active: false }]), null);
  assertEquals(agentMonthlyPrice([{ package_type: "agent", price: 199, currency: "ZAR", is_active: false }]), null);
  assertEquals(agentMonthlyPrice([{ package_type: "agent", price: 0, currency: "ZAR", is_active: true }]), null);
  assertEquals(agentMonthlyPrice([{ package_type: "agent", price: 10, currency: "USD", is_active: true }]), null);
  const zar = agentMonthlyPrice([{ package_type: "agent", price: "199.00", currency: "zar", is_active: true }]);
  assertEquals(zar, { amount: 199, currency: "ZAR" });
  assertEquals(priceInZar(zar!, 20), 199);
  const eur = agentMonthlyPrice([{ package_type: "agent", price: 10, currency: "EUR", is_active: true }]);
  assertEquals(priceInZar(eur!, 19.456), 194.56);
});

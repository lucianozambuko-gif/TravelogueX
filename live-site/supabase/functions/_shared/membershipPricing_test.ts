import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  agentMonthlyPrice,
  countSlots,
  expectedEurTotal,
  expectedZarTotal,
  isPaidInFull,
  needsEurRate,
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

// Rand prices chosen by the owner on 22 Dec 2026.
const randRows = [
  { package_type: "premium", price: "99", currency: "ZAR", is_active: true },
  { package_type: "bundle", price: "79", currency: "ZAR", is_active: true },
  { package_type: "business", price: "299", currency: "ZAR", is_active: true },
  { package_type: "priority", price: "49", currency: "ZAR", is_active: true },
  { package_type: "agent", price: "199", currency: "ZAR", is_active: true },
];

Deno.test("rand plans are charged as priced, with no exchange rate", () => {
  assertEquals(needsEurRate(randRows), false);
  assertEquals(expectedZarTotal("subscription", 0, randRows, 20), 99);
  assertEquals(expectedZarTotal("bundle", 1, randRows, 20), 79);
  assertEquals(expectedZarTotal("bundle", 2, randRows, 20), 79 + 49);
  assertEquals(expectedZarTotal("business", 3, randRows, 20), 299);
  assertEquals(expectedZarTotal("business", 5, randRows, 20), 299 + 2 * 49);
  assertEquals(expectedZarTotal("priority", 3, randRows, 20), 3 * 49);
  assertEquals(expectedZarTotal("agent", 0, randRows, 20), 199);
});

Deno.test("expectedZarTotal converts only the parts priced in EUR", () => {
  const mixed = [
    { package_type: "bundle", price: "10", currency: "EUR", is_active: true },
    { package_type: "priority", price: "49", currency: "ZAR", is_active: true },
  ];
  assertEquals(needsEurRate(mixed), true);
  assertEquals(expectedZarTotal("bundle", 2, mixed, 20), 200 + 49);
  assertEquals(expectedZarTotal("priority", 0, randRows, 20), null);
  assertEquals(expectedZarTotal("business", 3, [], 20), null);
});

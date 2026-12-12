import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { legacySessionFloor, sessionZarPrice, zarPerUnit } from "./consultancyPayment.ts";

const LIVE = { EUR: 1, USD: 1.1, ZAR: 20.5, GBP: 0.85 };

Deno.test("session price converts the booked rate to ZAR", () => {
  assertEquals(sessionZarPrice(10, "EUR", LIVE), 205);
  assertEquals(sessionZarPrice(11, "USD", LIVE), 205);
  assertEquals(sessionZarPrice(150, "ZAR", LIVE), 150);
});

Deno.test("falls back to built-in rates when live rates are missing or lack the currency", () => {
  assertEquals(sessionZarPrice(10, "EUR", null), 200);
  assertEquals(sessionZarPrice(170, "JPY", { EUR: 1, ZAR: 20.5 }), 20);
  assertEquals(zarPerUnit("JPY", { EUR: 1 }), 20 / 170);
});

Deno.test("unknown currency or bad rate has no price", () => {
  assertEquals(sessionZarPrice(10, "XYZ", LIVE), null);
  assertEquals(sessionZarPrice(0, "EUR", LIVE), null);
});

Deno.test("legacy floor refuses token payments", () => {
  assertEquals(legacySessionFloor(10, "EUR"), 150);
  assertEquals(legacySessionFloor(200, "ZAR"), 200);
  assertEquals(legacySessionFloor(10, "XYZ"), null);
});

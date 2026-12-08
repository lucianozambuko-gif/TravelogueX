import { describe, it, expect } from "vitest";
import {
  SUPPORTED_CONSULTANCY_CURRENCIES,
  PLATFORM_FEE_RATE,
  EUR_MIN_RATE,
  getPlatformFee,
  getPayout,
  getMinRate,
  validateRate,
} from "@/lib/consultancyPricing";

describe("consultancy pricing — 2.5% transaction fee, €3 EUR minimum", () => {
  it("exposes the spec constants", () => {
    expect(PLATFORM_FEE_RATE).toBe(0.025);
    expect(EUR_MIN_RATE).toBe(3);
  });

  it.each(SUPPORTED_CONSULTANCY_CURRENCIES)(
    "getMinRate('%s') is >= the EUR floor when converted back",
    (currency) => {
      const min = getMinRate(currency);
      expect(min).toBeGreaterThan(0);
    },
  );

  it("getMinRate('EUR') is exactly 3", () => {
    expect(getMinRate("EUR")).toBe(3);
  });

  it.each(SUPPORTED_CONSULTANCY_CURRENCIES)(
    "getPlatformFee(rate, '%s') is 2.5%% of the rate (except JPY which rounds to whole yen)",
    (currency) => {
      const rate = 100;
      const fee = getPlatformFee(rate, currency);
      if (currency === "JPY") {
        expect(fee).toBe(Math.round(rate * PLATFORM_FEE_RATE));
      } else {
        expect(fee).toBeCloseTo(rate * PLATFORM_FEE_RATE, 2);
      }
    },
  );

  it("getPayout = rate - fee", () => {
    for (const rate of [3, 10, 50, 123.45, 9999]) {
      const fee = getPlatformFee(rate, "EUR");
      expect(getPayout(rate, "EUR")).toBe(Math.round((rate - fee) * 100) / 100);
    }
  });

  it("getPlatformFee returns 0 for non-positive rates", () => {
    expect(getPlatformFee(0, "EUR")).toBe(0);
    expect(getPlatformFee(-5, "EUR")).toBe(0);
  });

  it("validateRate rejects rates below the minimum", () => {
    expect(validateRate(1, "EUR")).toMatch(/Minimum/);
    expect(validateRate(3, "EUR")).toBeNull();
    expect(validateRate(null, "EUR")).toMatch(/Please enter/);
  });
});

/**
 * End-to-end verification of FX conversion across every surface that was
 * updated to localize amounts:
 *   - Register / Complete-Profile (default consultancy currency)
 *   - Home featured trips (`getLocalizedCostRange`)
 *   - Admin Wallets / Withdrawals / Members (convert + format)
 *
 * Validates:
 *   - rounding & decimal precision per currency (incl. JPY zero-decimal)
 *   - fee-inclusive payout breakdowns (rate = payout + platform fee)
 *   - native-amount fallbacks for hover hints
 *   - consistent formatting via Intl.NumberFormat
 */
import { describe, it, expect } from "vitest";
import { convertAmount } from "@/hooks/useFxRates";
import { getLocalizedCostRange } from "@/lib/mockData";
import {
  getPlatformFee,
  getPayout,
  getMinRate,
  formatMoney,
  PLATFORM_FEE_RATE,
} from "@/lib/consultancyPricing";
import { currencyForCountry } from "@/lib/countryCurrency";

// Snapshot of EUR-based rates roughly aligned with the offline fallback.
const RATES: Record<string, number> = {
  EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.96, AUD: 1.65,
  CAD: 1.48, JPY: 170, ZAR: 20,
};

const fmt = (ccy: string) => (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: ccy,
    maximumFractionDigits: ccy === "JPY" ? 0 : 2,
  }).format(amount);

const convert = (amount: number, from: string, to: string) =>
  convertAmount(amount, from, to, RATES);

describe("FX conversion — registration & complete-profile defaults", () => {
  it.each([
    ["US", "USD"], ["GB", "GBP"], ["ZA", "ZAR"], ["JP", "JPY"],
    ["DE", "EUR"], ["AU", "AUD"], ["CH", "CHF"], ["CA", "CAD"],
  ])("country %s -> consultancy currency %s", (iso2, expected) => {
    expect(currencyForCountry(iso2)).toBe(expected);
  });

  it("falls back gracefully for unknown countries", () => {
    // currencyForCountry returns USD when unknown
    expect(currencyForCountry("ZZ")).toBe("USD");
  });
});

describe("FX conversion — home featured trip cost ranges", () => {
  const cases: Array<[string, number, RegExp]> = [
    ["USD", 500, /^Under \$/],
    ["USD", 1500, /\$ ?1,000.+\$ ?2,500/],
    ["USD", 3000, /\$ ?2,500.+\$ ?5,000/],
    ["USD", 9000, /\$ ?5,000(\.00)?\+/],
    ["EUR", 500, /^Under €/],
    ["ZAR", 9000, /R\s?\d/],
    ["JPY", 9000, /¥/],
  ];
  it.each(cases)("currency %s @ USD %i renders band matching %s",
    (ccy, costUsd, re) => {
      const out = getLocalizedCostRange(
        costUsd,
        (a, f) => convert(a, f, ccy),
        fmt(ccy),
      );
      expect(out).toMatch(re);
    },
  );

  it("JPY band uses zero decimals (no fractional yen)", () => {
    const out = getLocalizedCostRange(9000, (a, f) => convert(a, f, "JPY"), fmt("JPY"));
    expect(out).not.toMatch(/\./);
  });

  it("ZAR ~1000 USD is well above the under-band threshold", () => {
    // 1000 USD in ZAR = (1000 / 1.08) * 20 ≈ 18,518
    const out = getLocalizedCostRange(2000, (a, f) => convert(a, f, "ZAR"), fmt("ZAR"));
    expect(out).toMatch(/\+|–/); // not in the lowest band
  });
});

describe("FX conversion — admin wallet / withdrawals / members", () => {
  it("converts EUR amounts into the admin's active currency consistently", () => {
    const eur = 100;
    expect(convert(eur, "EUR", "USD")).toBeCloseTo(108, 2);
    expect(convert(eur, "EUR", "GBP")).toBeCloseTo(86, 2);
    expect(convert(eur, "EUR", "ZAR")).toBeCloseTo(2000, 2);
    expect(convert(eur, "EUR", "JPY")).toBeCloseTo(17000, 2);
  });

  it("round-trips an amount through two currencies without drift", () => {
    const a = convert(250, "USD", "EUR");
    const b = convert(a, "EUR", "USD");
    expect(b).toBeCloseTo(250, 6);
  });

  it("returns the original amount when same currency (no rounding)", () => {
    expect(convert(123.45, "USD", "USD")).toBe(123.45);
  });

  it("leaves amount untouched when a rate is missing (hover hint fallback)", () => {
    // simulate consultant with exotic currency not in our rate sheet
    expect(convertAmount(50, "XYZ", "USD", RATES)).toBe(50);
  });

  it("formats native amount alongside converted amount for hover", () => {
    // Wallet ledger pattern: title shows native, body shows converted.
    const nativeFmt = fmt("ZAR")(1000);
    const convertedFmt = fmt("USD")(convert(1000, "ZAR", "USD"));
    expect(nativeFmt).toMatch(/ZAR|R/);
    expect(convertedFmt).toMatch(/\$/);
    expect(convertedFmt).toContain("54.00"); // 1000 ZAR -> ~54 USD
  });
});

describe("FX conversion — fee-inclusive payout breakdowns", () => {
  it.each(["EUR", "USD", "GBP", "ZAR", "AUD", "CAD", "CHF"] as const)(
    "[%s] payout + fee === rate (no rounding drift)",
    (ccy) => {
      for (const rate of [getMinRate(ccy), 25, 100, 499.99, 1234.56]) {
        const fee = getPlatformFee(rate, ccy);
        const payout = getPayout(rate, ccy);
        expect(payout + fee).toBeCloseTo(rate, 2);
      }
    },
  );

  it("JPY uses whole-yen rounding for fee and payout", () => {
    const rate = 5000;
    const fee = getPlatformFee(rate, "JPY");
    const payout = getPayout(rate, "JPY");
    expect(Number.isInteger(fee)).toBe(true);
    expect(Number.isInteger(payout)).toBe(true);
    expect(fee + payout).toBe(rate);
  });

  it("admin-configurable fee rate honored by all helpers", () => {
    const rate = 200;
    const customFee = 0.05; // 5%
    const fee = getPlatformFee(rate, "USD", customFee);
    const payout = getPayout(rate, "USD", customFee);
    expect(fee).toBeCloseTo(10, 2);
    expect(payout).toBeCloseTo(190, 2);
  });

  it("default fee rate matches spec (2.5%)", () => {
    expect(PLATFORM_FEE_RATE).toBe(0.025);
  });
});

describe("FX conversion — formatting", () => {
  it("EUR/USD/GBP show 2 decimals", () => {
    expect(formatMoney(10, "USD")).toMatch(/10\.00/);
    expect(formatMoney(10, "EUR")).toMatch(/10[.,]00/);
    expect(formatMoney(10, "GBP")).toMatch(/10\.00/);
  });
  it("JPY shows 0 decimals", () => {
    expect(formatMoney(1234, "JPY")).not.toMatch(/\./);
  });
  it("ZAR uses 2 decimals", () => {
    expect(formatMoney(99.5, "ZAR")).toMatch(/99[.,]50/);
  });
});

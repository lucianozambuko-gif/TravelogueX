import { describe, expect, it } from "vitest";
import {
  CONSULTANCY_CURRENCY_LABELS,
  SUPPORTED_CONSULTANCY_CURRENCIES,
  toConsultancyCurrency,
} from "@/lib/consultancyPricing";

describe("consultancy currency picker", () => {
  it("offers ZAR with a label", () => {
    expect(SUPPORTED_CONSULTANCY_CURRENCIES).toContain("ZAR");
    expect(CONSULTANCY_CURRENCY_LABELS.ZAR).toBe("ZAR (R)");
  });

  it("keeps a supported site currency", () => {
    expect(toConsultancyCurrency("ZAR")).toBe("ZAR");
  });

  it("falls back when the site currency is not supported, so the picker is never blank", () => {
    expect(toConsultancyCurrency("INR")).toBe("EUR");
    expect(toConsultancyCurrency(undefined, "USD")).toBe("USD");
  });
});

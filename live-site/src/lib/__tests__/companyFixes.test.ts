import { describe, it, expect } from "vitest";
import { formatListingPrice, formatListingPriceForVisitor } from "@/lib/companyListings";
import { getPlan } from "@/lib/plans";
import { BUSINESS_PLAN_FEATURES } from "@/components/dashboard/TravellerPlanFeatures";

const fmtUsd = (n: number) => `$${n}`;

describe("Listing prices for visitors", () => {
  it("adds the visitor's currency after the company's own price", () => {
    const out = formatListingPriceForVisitor(1850, "ZAR", "per person", "USD", (a) => a / 18.5, fmtUsd);
    expect(out).toBe(`${formatListingPrice(1850, "ZAR", "per person")} (about $100)`);
  });

  it("rounds large converted amounts to the nearest 10", () => {
    const out = formatListingPriceForVisitor(20000, "ZAR", null, "USD", (a) => a / 18.5, fmtUsd);
    expect(out.endsWith("(about $1080)")).toBe(true);
  });

  it("keeps the plain price when the currency already matches, or the price is free", () => {
    expect(formatListingPriceForVisitor(500, "ZAR", null, "ZAR", () => 1, fmtUsd)).toBe(formatListingPrice(500, "ZAR", null));
    expect(formatListingPriceForVisitor(0, "ZAR", null, "USD", () => 1, fmtUsd)).toBe(formatListingPrice(0, "ZAR", null));
  });

  it("keeps the plain price when conversion fails", () => {
    expect(formatListingPriceForVisitor(500, "ZAR", null, "USD", () => NaN, fmtUsd)).toBe(formatListingPrice(500, "ZAR", null));
  });
});

describe("Business plan promises only what Tourism Companies can use", () => {
  const features = getPlan("business").features.join(" ").toLowerCase();

  it("does not sell listings, which are free for Tourism Companies", () => {
    expect(features).not.toMatch(/\d+ listings|unlimited listings|company listings/);
    expect(BUSINESS_PLAN_FEATURES.map((f) => f.title.toLowerCase()).join(" ")).not.toContain("listings ");
  });

  it("says agent quote tools are for travel agents only", () => {
    expect(features).toContain("travel agents keep");
  });

  it("names the company page where the badge shows", () => {
    expect(features).toContain("company page");
  });
});

import { describe, expect, it } from "vitest";
import { items, filterItems, emptyFilters, partnerPlans } from "@/companion/components/food/catalog";

describe("Food discovery filters", () => {
  it("restricts results to the selected country", () => {
    const results = filterItems(items, { ...emptyFilters, country: "Mexico" });
    expect(results.map((i) => i.id)).toEqual(["maize", "community"]);
  });
  it("combines destination and category rather than ignoring either", () => {
    expect(
      filterItems(items, { ...emptyFilters, country: "Italy", category: "Cooking classes" }).map(
        (i) => i.id,
      ),
    ).toEqual(["pasta"]);
    expect(
      filterItems(items, { ...emptyFilters, country: "Mexico", category: "Cooking classes" }),
    ).toEqual([]);
  });
  it("includes sponsored entries only when they match the filters", () => {
    expect(filterItems(items, { ...emptyFilters, query: "Douro" }).map((i) => i.id)).toEqual([
      "wine",
    ]);
  });
});
describe("Proposed commercial options", () => {
  it("keeps basic business listing free", () => {
    expect(partnerPlans.find((p) => p.name === "Basic business listing")?.price).toBe(0);
  });
});

import { describe, it, expect } from "vitest";
import { formatTripCost, normaliseCostCurrency, roundTripCost } from "@/lib/tripCost";
import { earnsTrophy, rankAuthors, rankTrips, summariseRatings } from "@/lib/leaderboard";

const rates: Record<string, number> = { EUR: 1, USD: 1.08, ZAR: 20 };
const toZar = (a: number, from: string) => (a / rates[from]) * rates.ZAR;
const fmt = (n: number) => `ZAR ${n.toLocaleString("en-US")}`;

describe("trip cost shows the same figure everywhere", () => {
  it("converts from the currency the author typed", () => {
    expect(formatTripCost(8000, "USD", toZar, fmt)).toBe("ZAR 148,100");
    expect(formatTripCost(8000, "ZAR", toZar, fmt)).toBe("ZAR 8,000");
  });
  it("treats older trips with no currency as USD", () => {
    expect(formatTripCost(8000, null, toZar, fmt)).toBe("ZAR 148,100");
    expect(normaliseCostCurrency("bad1")).toBe("USD");
    expect(normaliseCostCurrency("zar")).toBe("ZAR");
  });
  it("shows nothing when no cost was given", () => {
    expect(formatTripCost(0, "USD", toZar, fmt)).toBe("");
  });
  it("rounds to readable figures", () => {
    expect(roundTripCost(1234.4)).toBe(1230);
    expect(roundTripCost(148148)).toBe(148100);
  });
});

describe("leaderboard ranks by ratings, not load order", () => {
  const ratings = summariseRatings<string>([
    { key: "a", rating: 5 }, { key: "a", rating: 3 }, { key: "b", rating: 4 }, { key: null, rating: 5 },
  ]);
  it("averages ratings per trip", () => {
    expect(ratings.get("a")).toEqual({ avg: 4, count: 2 });
  });
  it("puts rated trips first, then newest", () => {
    const ranked = rankTrips(
      [{ id: "c", createdAt: "2026-12-10" }, { id: "a", createdAt: "2026-01-01" }, { id: "b", createdAt: "2026-02-01" }, { id: "d", createdAt: "2026-12-11" }],
      ratings,
    );
    expect(ranked.map((t) => t.id)).toEqual(["a", "b", "d", "c"]);
  });
  it("leaves out authors with no public trips", () => {
    const ranked = rankAuthors([{ id: "m1" }, { id: "m2" }, { id: "demo" }], new Map([["m1", 1], ["m2", 3]]), new Map());
    expect(ranked.map((a) => a.id)).toEqual(["m2", "m1"]);
  });
  it("only gives trophies to rated trips in the top three", () => {
    expect(earnsTrophy(1, undefined)).toBe(false);
    expect(earnsTrophy(2, { avg: 4, count: 1 })).toBe(true);
    expect(earnsTrophy(4, { avg: 5, count: 9 })).toBe(false);
  });
});

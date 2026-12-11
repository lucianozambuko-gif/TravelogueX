import { describe, it, expect } from "vitest";
import { tripStatsByMember, withTripStats } from "@/lib/memberStats";
import { formatDay } from "@/lib/formatDay";
import { shouldLoadTravelpayouts } from "@/lib/travelpayouts";
import { getLocalizedCostRange } from "@/lib/mockData";

describe("member trip stats", () => {
  const stats = tripStatsByMember([
    { member_id: "a", countries: ["Zimbabwe"] },
    { member_id: "a", countries: ["Zimbabwe", "Zambia"] },
    { member_id: null, countries: ["Kenya"] },
  ]);

  it("counts each member's published trips and their countries", () => {
    expect(stats.get("a")).toEqual({ count: 2, countries: ["Zimbabwe", "Zambia"] });
    expect(stats.size).toBe(1);
  });

  it("adds trip countries to the ones the member listed and fixes a stale count", () => {
    const m = withTripStats({ id: "a", trip_count: 0, countries_visited: ["Zambia", "Botswana"] }, stats.get("a"));
    expect(m.trip_count).toBe(2);
    expect(m.countries_visited).toEqual(["Zambia", "Botswana", "Zimbabwe"]);
  });

  it("leaves a member with no trips as they are", () => {
    const m = withTripStats({ id: "b", trip_count: 0, countries_visited: [] }, undefined);
    expect(m).toEqual({ id: "b", trip_count: 0, countries_visited: [] });
  });
});

describe("formatDay", () => {
  it("writes the day first with a short month", () => {
    expect(formatDay("2026-12-09T01:14:47Z")).toBe("9 Dec 2026");
  });
  it("returns an empty string for a bad date", () => {
    expect(formatDay("not a date")).toBe("");
  });
});

describe("Travelpayouts script pages", () => {
  it("stays off account pages", () => {
    for (const p of ["/dashboard", "/admin", "/messages", "/login", "/subscription", "/ai-trip/1", "/ai-trip-builder", "/trip/new"]) {
      expect(shouldLoadTravelpayouts(p)).toBe(false);
    }
  });
  it("loads on public pages", () => {
    for (const p of ["/", "/accommodation", "/search", "/trip/abc", "/go/klook"]) {
      expect(shouldLoadTravelpayouts(p)).toBe(true);
    }
  });
});

describe("localized cost band", () => {
  it("rounds the band edges", () => {
    const toZar = (n: number) => n * 17.5527;
    const fmt = (n: number) => `ZAR ${n}`;
    expect(getLocalizedCostRange(8000, toZar, fmt)).toBe("ZAR 87800+");
  });
});

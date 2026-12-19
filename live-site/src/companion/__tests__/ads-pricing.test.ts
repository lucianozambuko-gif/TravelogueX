import { describe, expect, it } from "vitest";
import { priceCents, effectiveStatus } from "@/companion/lib/ads";

const pkg = { monthly_cents: 2900, annual_cents: 29000, weekly_cents: 900, cpc_cents: 35 };

describe("ad pricing", () => {
  it("monthly and annual use the package prices", () => {
    expect(priceCents(pkg, "monthly")).toBe(2900);
    expect(priceCents(pkg, "annual")).toBe(29000);
  });
  it("one-off campaigns charge per week, capped 1–52", () => {
    expect(priceCents(pkg, "campaign", 3)).toBe(2700);
    expect(priceCents(pkg, "campaign", 80)).toBe(900 * 52);
  });
  it("pay per click charges per prepaid click", () => {
    expect(priceCents(pkg, "cpc", 4, 200)).toBe(7000);
  });
});

describe("€15 minimum", () => {
  const stamp = { monthly_cents: 1500, annual_cents: 15000, weekly_cents: 600, cpc_cents: 15 };
  it("cheapest monthly ad is €15", () => expect(priceCents(stamp, "monthly")).toBe(1500));
  it("a one-week campaign is raised to €15", () =>
    expect(priceCents(stamp, "campaign", 1)).toBe(1500));
  it("100 prepaid clicks cost at least €15", () =>
    expect(priceCents(stamp, "cpc", 4, 100)).toBe(1500));
  it("longer campaigns charge per week", () => expect(priceCents(stamp, "campaign", 4)).toBe(2400));
});

describe("campaign visibility", () => {
  const now = new Date("2026-06-01");
  it("an active campaign past its end date is expired", () => {
    expect(
      effectiveStatus(
        {
          status: "active",
          ends_at: "2026-05-31",
          billing_model: "monthly",
          clicks_used: 0,
          click_budget: 0,
        },
        now,
      ),
    ).toBe("expired");
  });
  it("a pay-per-click campaign with no clicks left stops", () => {
    expect(
      effectiveStatus(
        {
          status: "active",
          ends_at: "2027-01-01",
          billing_model: "cpc",
          clicks_used: 100,
          click_budget: 100,
        },
        now,
      ),
    ).toBe("budget_used");
  });
});

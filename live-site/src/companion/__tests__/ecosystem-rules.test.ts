import { describe, expect, it } from "vitest";
import {
  agreementSchema,
  defaultPlans,
  eventSchema,
  passportBadges,
} from "@/companion/lib/partnerships/ecosystem";

describe("Ecosystem rules", () => {
  it("keeps the proposed global annual Plus and Supporter prices in euros", () => {
    expect(defaultPlans.find((plan) => plan.code === "individual-plus")?.price_cents).toBe(1900);
    expect(defaultPlans.find((plan) => plan.code === "cbt-supporter")?.price_cents).toBe(2900);
    expect(defaultPlans.every((plan) => plan.currency === "EUR" && plan.interval === "year")).toBe(
      true,
    );
  });
  it("awards no digital passport badges before real participation", () => {
    const badges = passportBadges({
      saved: 0,
      followed: 0,
      learning: 0,
      events: 0,
      contributions: 0,
      partnerships: 0,
    });
    expect(badges.every((badge) => !badge.earned)).toBe(true);
    expect(
      passportBadges({
        saved: 1,
        followed: 0,
        learning: 0,
        events: 0,
        contributions: 0,
        partnerships: 0,
      }).find((badge) => badge.slug === "explorer")?.earned,
    ).toBe(true);
  });
  it("requires a place for in-person events but not online events", () => {
    const base = {
      title: "Global learning event",
      description: "A detailed description of this learning event.",
      event_type: "Webinar",
      starts_at: "2027-01-10T10:00:00.000Z",
      ends_at: "",
      external_url: "",
    };
    expect(
      eventSchema.safeParse({ ...base, online: true, country: "", location: "" }).success,
    ).toBe(true);
    expect(
      eventSchema.safeParse({ ...base, online: false, country: "", location: "" }).success,
    ).toBe(false);
  });
  it("does not allow an agreement to end before it starts", () => {
    const base = {
      id: crypto.randomUUID(),
      responsibilities: "Each party has documented responsibilities.",
      financial_arrangements: "No commission applies.",
      starts_on: "2027-02-01",
      ends_on: "2027-01-01",
    };
    expect(agreementSchema.safeParse(base).success).toBe(false);
    expect(agreementSchema.safeParse({ ...base, ends_on: "2027-03-01" }).success).toBe(true);
  });
});

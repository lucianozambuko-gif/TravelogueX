import { describe, expect, it } from "vitest";
import { commercialEnquirySchema, revenueChannels } from "@/companion/lib/partnerships/revenue";

describe("owner income channels", () => {
  it("provides at least three distinct revenue channels", () => {
    expect(new Set(revenueChannels.map((channel) => channel.kind)).size).toBeGreaterThanOrEqual(3);
  });
  it.each([
    "premium_listing",
    "featured_opportunity",
    "event_promotion",
    "sponsorship",
    "training",
  ])("accepts a private %s enquiry", (kind) => {
    expect(
      commercialEnquirySchema.safeParse({
        kind,
        contact_name: "Test member",
        contact_email: "member@example.org",
        organisation: "",
        details: "A tailored programme for our tourism team.",
      }).success,
    ).toBe(true);
  });
  it("rejects an unknown commercial service", () => {
    expect(commercialEnquirySchema.shape.kind.safeParse("paid-verification").success).toBe(false);
  });
});
import { canRequestPaidService, payingAudiences } from "@/companion/lib/partnerships/revenue";

describe("CBT enterprises never pay", () => {
  it("blocks paid-service enquiries from CBT accounts only", () => {
    expect(canRequestPaidService("cbt")).toBe(false);
    expect(canRequestPaidService("company")).toBe(true);
    expect(canRequestPaidService("individual")).toBe(true);
  });
  it("never counts CBT enterprises as a paying audience", () => {
    expect(payingAudiences).not.toContain("cbt");
  });
});

describe("owner earnings come from private companies", () => {
  it("has up to six channels, mostly paid by companies", () => {
    expect(revenueChannels.length).toBeGreaterThanOrEqual(3);
    expect(revenueChannels.length).toBeLessThanOrEqual(6);
    expect(
      revenueChannels.filter((channel) => channel.payers.toLowerCase().includes("compan")).length,
    ).toBeGreaterThanOrEqual(4);
  });
  it("offers premium company listings and no second membership plan", () => {
    const kinds = revenueChannels.map((channel) => channel.kind);
    expect(kinds).not.toContain("membership");
    expect(kinds).toContain("premium_listing");
  });
});

describe("workshops are secondary", () => {
  it("keeps workshops out of the main earning channels", async () => {
    const { mainRevenueChannels, secondaryRevenueChannels } =
      await import("@/companion/lib/partnerships/revenue");
    expect(mainRevenueChannels.map((channel) => channel.kind)).not.toContain("training");
    expect(secondaryRevenueChannels.map((channel) => channel.kind)).toEqual(["training"]);
  });
  it("lists workshops last and only in the secondary enquiry group", async () => {
    const { mainEnquiryChannels, secondaryEnquiryChannels, enquiryChannels } =
      await import("@/companion/lib/partnerships/revenue");
    expect(mainEnquiryChannels.map((channel) => channel.kind)).not.toContain("training");
    expect(secondaryEnquiryChannels.map((channel) => channel.kind)).toEqual(["training"]);
    expect(enquiryChannels[enquiryChannels.length - 1]?.kind).toBe("training");
  });
  it("shows a paid placement only while its date is current", async () => {
    const { isCurrentPlacement } = await import("@/companion/lib/partnerships/revenue");
    expect(isCurrentPlacement("2026-12-31", "2026-11-14")).toBe(true);
    expect(isCurrentPlacement("2026-11-13", "2026-11-14")).toBe(false);
    expect(isCurrentPlacement(null, "2026-11-14")).toBe(false);
  });
});

describe("who pays", () => {
  it("never asks CBT enterprises to pay", async () => {
    const { revenueChannels } = await import("@/companion/lib/partnerships/revenue");
    expect(revenueChannels.every((channel) => !/cbt/i.test(channel.payers))).toBe(true);
  });
});

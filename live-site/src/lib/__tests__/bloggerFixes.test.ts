import { describe, it, expect } from "vitest";
import { portalActions } from "@/lib/portalView";
import { CREATOR_PLAN_FEATURES, TRAVELLER_PLAN_FEATURES } from "@/components/dashboard/TravellerPlanFeatures";
import { ALL_SECTIONS } from "@/components/dashboard/DashboardSidebar";

const sections = new Set(ALL_SECTIONS.map((s) => s.id as string));

describe("Travel Blogger overview", () => {
  it("shows what joining unlocks before the blogger has joined", () => {
    const titles = portalActions("travel_blogger", { creatorJoined: false }).map((a) => a.title);
    expect(titles).toContain("Join the partner programme");
    expect(titles).not.toContain("Creator Studio");
  });
  it("shows Creator Studio once joined, and while loading", () => {
    expect(portalActions("travel_blogger", { creatorJoined: true }).map((a) => a.title)).toContain("Creator Studio");
    expect(portalActions("travel_blogger").map((a) => a.title)).toContain("Creator Studio");
  });
  it("sends 'Your platforms' to Creator Studio, where platforms are added", () => {
    const platforms = portalActions("travel_blogger").find((a) => a.title === "Your platforms");
    expect(platforms?.section).toBe("creator");
  });
  it("leaves other portals alone", () => {
    expect(portalActions("traveler", { creatorJoined: false })).toEqual(portalActions("traveler"));
  });
});

describe("plan feature cards link somewhere real", () => {
  it.each([...TRAVELLER_PLAN_FEATURES, ...CREATOR_PLAN_FEATURES])("$title", (f) => {
    const section = f.to.match(/section=([a-z]+)/)?.[1];
    if (section) expect(sections.has(section)).toBe(true);
    else expect(f.to.startsWith("/")).toBe(true);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CREATOR_TIERS, computeTier, creatorLinks, formatFollowers, normaliseCode, partnerHref, readReferral, rememberReferral, socialAccountUrl,
} from "@/lib/creatorProgram";
import { AFFILIATES } from "@/lib/affiliates";
import { PORTALS } from "@/lib/portals";
import { PROFILE_CATEGORIES } from "@/lib/profileCategories";

describe("portals", () => {
  it("has exactly one portal per profile category", () => {
    expect(PORTALS.map((p) => p.id).sort()).toEqual(PROFILE_CATEGORIES.map((c) => c.value).sort());
    expect(PORTALS).toHaveLength(4);
  });
});

describe("creator tiers (must match creator_tier_info in SQL)", () => {
  it("starts everyone at Starter 30%", () => {
    expect(computeTier(0, 0, false)).toMatchObject({ tier: { name: "Starter" }, sharePct: 30 });
  });
  it("adds the co-branding bonus", () => {
    expect(computeTier(0, 0, true).sharePct).toBe(35);
  });
  it("needs both reach and income for a tier", () => {
    // Big audience, no income: stays Starter.
    expect(computeTier(1_000_000, 0, false).tier.name).toBe("Starter");
    // Lots of income, tiny audience: stays Starter.
    expect(computeTier(100, 100_000, false).tier.name).toBe("Starter");
    // 80K reach + R10,000 income: Pro (50K + R5,000).
    expect(computeTier(80_000, 10_000, true)).toMatchObject({ tier: { name: "Pro" }, sharePct: 55 });
    // Elite needs 250K and R20,000.
    expect(computeTier(250_000, 20_000, false)).toMatchObject({ tier: { name: "Elite" }, sharePct: 60 });
    expect(computeTier(250_000, 19_999, false).tier.name).toBe("Pro");
  });
  it("tiers rise in order", () => {
    for (let i = 1; i < CREATOR_TIERS.length; i++) {
      expect(CREATOR_TIERS[i].minReach).toBeGreaterThan(CREATOR_TIERS[i - 1].minReach);
      expect(CREATOR_TIERS[i].minRevenue90d).toBeGreaterThan(CREATOR_TIERS[i - 1].minRevenue90d);
      expect(CREATOR_TIERS[i].basePct).toBeGreaterThan(CREATOR_TIERS[i - 1].basePct);
    }
  });
});

describe("referral codes", () => {
  beforeEach(() => localStorage.clear());

  it("accepts only safe codes", () => {
    expect(normaliseCode(" AnaTravels ")).toBe("anatravels");
    expect(normaliseCode("a")).toBeNull();
    expect(normaliseCode("bad code!")).toBeNull();
    expect(normaliseCode(null)).toBeNull();
  });

  it("remembers the first code for 30 days", () => {
    rememberReferral("first_one");
    rememberReferral("second");
    expect(readReferral()).toBe("first_one");
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 31 * 86_400_000);
    expect(readReferral()).toBeNull();
    vi.useRealTimers();
  });

  it("routes booking buttons through /go only for referred visitors", () => {
    expect(partnerHref(AFFILIATES.klook, null)).toBe(AFFILIATES.klook.url);
    expect(partnerHref(AFFILIATES.klook, "ana")).toBe("/go/klook?ref=ana");
  });

  it("builds shareable links", () => {
    const l = creatorLinks("ana", "https://traveloguex.com");
    expect(l.home).toBe("https://traveloguex.com/?ref=ana");
    expect(l.partner("kiwi")).toBe("https://traveloguex.com/go/kiwi?ref=ana");
  });
});

it("formats follower counts", () => {
  expect(formatFollowers(950)).toBe("950");
  expect(formatFollowers(1_500)).toBe("1.5K");
  expect(formatFollowers(5_000)).toBe("5K");
  expect(formatFollowers(80_000)).toBe("80K");
  expect(formatFollowers(2_300_000)).toBe("2.3M");
});

describe("socialAccountUrl", () => {
  it("uses the saved link when there is one", () => {
    expect(socialAccountUrl({ platform: "instagram", handle: "@me", url: "https://instagram.com/other" }))
      .toBe("https://instagram.com/other");
  });
  it("builds the link from the platform and handle", () => {
    expect(socialAccountUrl({ platform: "tiktok", handle: "@wanderer", url: "" })).toBe("https://tiktok.com/@wanderer");
    expect(socialAccountUrl({ platform: "youtube", handle: "MyChannel", url: "" })).toBe("https://youtube.com/@MyChannel");
  });
  it("gives no link for a blog without a URL, or a handle with spaces", () => {
    expect(socialAccountUrl({ platform: "blog", handle: "My blog", url: "" })).toBeNull();
    expect(socialAccountUrl({ platform: "facebook", handle: "Mekong Ecotours", url: "" })).toBeNull();
  });
  it("never links to a non-web URL", () => {
    expect(socialAccountUrl({ platform: "x", handle: "me", url: "javascript:alert(1)" })).toBe("https://x.com/me");
  });
});

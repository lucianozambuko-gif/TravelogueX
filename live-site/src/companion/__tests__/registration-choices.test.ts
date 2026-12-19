import { describe, expect, it } from "vitest";
import {
  interestOptions,
  maxOtherInterests,
  mergeInterests,
  travelStyles,
} from "@/companion/lib/partnerships/platform";

describe("registration choices", () => {
  it("offers at least 45 travel or participation styles", () => {
    expect(travelStyles.length).toBeGreaterThanOrEqual(45);
    expect(new Set(travelStyles).size).toBe(travelStyles.length);
  });

  it("accepts up to 10 of a member's own interests alongside listed ones", () => {
    const others = Array.from({ length: 10 }, (_, i) => `Own interest ${i + 1}`);
    const merged = mergeInterests([interestOptions[0]!], others);
    expect(maxOtherInterests).toBe(10);
    expect(merged).toHaveLength(11);
  });

  it("rejects an 11th other interest", () => {
    const others = Array.from({ length: 11 }, (_, i) => `Own interest ${i + 1}`);
    expect(() => mergeInterests([], others)).toThrow("Add up to 10 other interests");
  });

  it("ignores blank and duplicate other interests", () => {
    expect(mergeInterests([], ["  Drumming ", "Drumming", ""])).toEqual(["Drumming"]);
  });
});

describe("Other option on every registration choice", () => {
  it("lets a single-answer field hold up to 10 of the member's own entries", async () => {
    const { resolveSingleChoice, splitChoice } = await import("@/companion/lib/partnerships/platform");
    const own = Array.from({ length: 10 }, (_, i) => `Own style ${i + 1}`);
    const value = resolveSingleChoice("Other", own, "travel style");
    expect(splitChoice(value)).toEqual(own);
    expect(() => resolveSingleChoice("Other", [...own, "Eleventh"], "travel style")).toThrow(
      "Add up to 10 other travel style",
    );
  });

  it("requires at least one own entry when Other is chosen", async () => {
    const { resolveSingleChoice } = await import("@/companion/lib/partnerships/platform");
    expect(() => resolveSingleChoice("Other", ["  "], "category")).toThrow("Add your own category");
    expect(resolveSingleChoice("Birdwatching", [], "travel style")).toBe("Birdwatching");
  });

  it("merges own entries into tick-box lists such as languages and services", async () => {
    const { mergeChoices } = await import("@/companion/lib/partnerships/platform");
    expect(mergeChoices(["English", "Other"], ["isiXhosa", "Setswana"], "languages")).toEqual([
      "English",
      "isiXhosa",
      "Setswana",
    ]);
  });
});

describe("comprehensive filter lists", () => {
  it("gives every directory filter a comprehensive list even with no profiles", async () => {
    const p = await import("@/companion/lib/partnerships/platform");
    for (const list of [
      p.cbtCategories,
      p.companyCategories,
      p.interestOptions,
      p.languageOptions,
      p.cbtServiceOptions,
      p.companyServiceOptions,
      p.marketOptions,
    ]) {
      expect(list.length).toBeGreaterThanOrEqual(30);
      expect(new Set(list).size).toBe(list.length);
    }
  });
  it("offers at least 30 event types and 10 contribution types", async () => {
    const { eventTypes, postKinds } = await import("@/companion/lib/partnerships/ecosystem");
    expect(eventTypes.length).toBeGreaterThanOrEqual(30);
    expect(postKinds.length).toBeGreaterThanOrEqual(10);
  });
  it("includes all 11 South African official spoken languages and SA Sign Language", async () => {
    const { languageOptions } = await import("@/companion/lib/partnerships/platform");
    for (const language of [
      "English",
      "Afrikaans",
      "isiZulu",
      "isiXhosa",
      "isiNdebele",
      "Sepedi",
      "Sesotho",
      "Setswana",
      "siSwati",
      "Tshivenda",
      "Xitsonga",
      "South African Sign Language",
    ]) {
      expect(languageOptions).toContain(language);
    }
  });
});

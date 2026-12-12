import { describe, it, expect } from "vitest";
import {
  EMPTY_DRAFT,
  listingErrorMessage,
  normaliseWebsite,
  statusInfo,
  toListingRow,
  validateListing,
} from "@/lib/companyListings";
import { regionForCountryName } from "@/lib/countryRegions";
import { COUNTRIES_LIST } from "@/lib/countries";

const good = {
  ...EMPTY_DRAFT,
  name: "Okavango Village Walks",
  category: "tour",
  country: "Botswana",
  city: "Maun",
  description: "Guided walks through our village with local guides who share history, crafts and food.",
  email: "hello@example.org",
};

describe("company listing form", () => {
  it("accepts a complete listing", () => {
    expect(validateListing(good)).toEqual({});
  });

  it("asks for a longer description and a way to reach the company", () => {
    const e = validateListing({ ...good, description: "Short", email: "", phone: "" });
    expect(e.description).toMatch(/at least 60/);
    expect(e.email).toMatch(/email or a phone/);
  });

  it("accepts a phone number instead of an email", () => {
    expect(validateListing({ ...good, email: "", phone: "+267 71 000 000" })).toEqual({});
  });

  it("rejects a broken email and an unknown type", () => {
    const e = validateListing({ ...good, email: "hello@", category: "casino" });
    expect(e.email).toBeTruthy();
    expect(e.category).toBeTruthy();
  });

  it("adds https:// to a bare web address and checks it", () => {
    expect(normaliseWebsite("example.org")).toBe("https://example.org");
    expect(normaliseWebsite(" http://x.org ")).toBe("http://x.org");
    expect(normaliseWebsite("")).toBe("");
    expect(validateListing({ ...good, website: "not a site" }).website).toBeTruthy();
  });

  it("sends trimmed values and nulls for empty optional fields, never status or tier", () => {
    const row = toListingRow({ ...good, name: "  Okavango  ", website: "example.org" });
    expect(row.name).toBe("Okavango");
    expect(row.website).toBe("https://example.org");
    expect(row.phone).toBeNull();
    expect(row).not.toHaveProperty("status");
    expect(row).not.toHaveProperty("tier");
  });

  it("labels every status and explains database errors", () => {
    expect(statusInfo("pending").label).toBe("Waiting for review");
    expect(statusInfo("published").label).toBe("Live");
    expect(statusInfo("changes_requested").label).toBe("Needs changes");
    expect(listingErrorMessage('violates check constraint "cbt_listings_fields_check"')).toMatch(/too long/);
    expect(listingErrorMessage("Please describe your project in at least 60 characters.")).toMatch(/60/);
  });
});

describe("country regions", () => {
  it("places every country in the dropdown in a region", () => {
    const missing = COUNTRIES_LIST.filter((c) => !regionForCountryName(c));
    expect(missing).toEqual([]);
  });

  it("knows southern Africa", () => {
    expect(regionForCountryName("Zimbabwe")).toBe("Africa");
    expect(regionForCountryName(" botswana ")).toBe("Africa");
  });
});

import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { exampleHostLink, exampleHostPage, exampleListing, exampleListings, exampleListingsByHost, isExampleId } from "@/lib/exampleListings";
import { MIN_DESCRIPTION, inCommunityDirectory } from "@/lib/companyListings";
import { countryName } from "@/lib/listingCountry";

describe("example community tourism listings", () => {
  const all = exampleListings();

  it("are all marked as examples and can't be contacted or booked", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const l of all) {
      expect(l.isExample).toBe(true);
      expect(isExampleId(l.id)).toBe(true);
      expect(l.acceptsEnquiries).toBe(false);
      expect([l.email, l.email2, l.phone, l.website, l.address]).toEqual([null, null, null, null, null]);
      expect(l.tier).toBe("free");
    }
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
  });

  it("have a photo, a known country and a full description", () => {
    for (const l of all) {
      expect(existsSync(`public${l.image}`)).toBe(true);
      expect(countryName(l.country)).toBe(l.country);
      expect(l.description.length).toBeGreaterThanOrEqual(MIN_DESCRIPTION);
      expect(inCommunityDirectory(l.category)).toBe(true);
    }
  });

  it("each belong to an example host with no contact details", () => {
    for (const l of all) {
      const link = exampleHostLink(l.ownerId);
      const page = exampleHostPage(link?.slug);
      expect(page?.name).toBe(link?.name);
      expect([page?.website, page?.public_email, page?.public_phone]).toEqual([null, null, null]);
      expect(exampleListingsByHost(l.ownerId!)).toContain(l);
    }
  });

  it("never match a real listing or company", () => {
    expect(isExampleId("7be64d4c-582e-4744-b007-523b6ce3d57b")).toBe(false);
    expect(exampleListing("7be64d4c-582e-4744-b007-523b6ce3d57b")).toBeNull();
    expect(exampleHostPage("example-tours")).toBeNull();
  });
});

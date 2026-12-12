import { describe, it, expect } from "vitest";
import {
  EMPTY_COMPANY_PAGE,
  companyPageErrorMessage,
  companyPagePath,
  companyPageState,
  isValidSlug,
  slugify,
  toCompanyPageRow,
  validateCompanyPage,
} from "@/lib/companyPages";

const good = {
  ...EMPTY_COMPANY_PAGE,
  name: "Kgalagadi Walks",
  slug: "kgalagadi-walks",
  tagline: "Community-run walks in the Kalahari",
};

describe("company page address", () => {
  it("turns a name into a web-safe address", () => {
    expect(slugify("Kgalagadi Walks & Stays")).toBe("kgalagadi-walks-and-stays");
    expect(slugify("  Ñandú Café — Tours!  ")).toBe("nandu-cafe-tours");
    expect(slugify("---")).toBe("");
  });

  it("keeps addresses to 60 characters with no dash at the end", () => {
    const s = slugify("a".repeat(59) + " b");
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith("-")).toBe(false);
  });

  it("matches the database rule", () => {
    expect(isValidSlug("kgalagadi-walks")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("-abc")).toBe(false);
    expect(isValidSlug("abc-")).toBe(false);
    expect(isValidSlug("ab--cd")).toBe(false);
    expect(isValidSlug("Abc")).toBe(false);
    expect(companyPagePath("kgalagadi-walks")).toBe("/company/kgalagadi-walks");
  });
});

describe("company page form", () => {
  it("accepts a page with only a name and address", () => {
    expect(validateCompanyPage(good)).toEqual({});
  });

  it("flags a missing name, a bad address and a bad email", () => {
    const e = validateCompanyPage({ ...good, name: " ", slug: "a", publicEmail: "nope" });
    expect(e.name).toBeTruthy();
    expect(e.slug).toBeTruthy();
    expect(e.publicEmail).toBeTruthy();
  });

  it("flags a web address with no domain", () => {
    expect(validateCompanyPage({ ...good, website: "localhost" }).website).toBeTruthy();
    expect(validateCompanyPage({ ...good, website: "example.org" }).website).toBeUndefined();
  });

  it("keeps empty contact fields private", () => {
    const row = toCompanyPageRow({ ...good, slug: " Kgalagadi-Walks ", website: "example.org", publicEmail: " " });
    expect(row.slug).toBe("kgalagadi-walks");
    expect(row.website).toBe("https://example.org");
    expect(row.public_email).toBeNull();
    expect(row.public_phone).toBeNull();
    expect(row.logo_url).toBeNull();
  });

  it("explains a taken address", () => {
    expect(companyPageErrorMessage('duplicate key value violates unique constraint "company_pages_slug_key"')).toMatch(
      /already uses/,
    );
  });
});

describe("company page state", () => {
  it("is live only when on, not hidden, and with an approved listing", () => {
    expect(companyPageState({ is_public: true, admin_hidden: false, live_listings: 1 }).live).toBe(true);
    expect(companyPageState({ is_public: true, admin_hidden: false, live_listings: 0 }).label).toMatch(/live listing/);
    expect(companyPageState({ is_public: false, admin_hidden: false, live_listings: 3 }).label).toBe("Off");
    expect(companyPageState({ is_public: true, admin_hidden: true, live_listings: 3 }).live).toBe(false);
  });
});

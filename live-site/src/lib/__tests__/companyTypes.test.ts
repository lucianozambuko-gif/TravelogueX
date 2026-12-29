import { describe, expect, it } from "vitest";
import {
  COMPANY_TYPES,
  COMPANY_TYPES_FOR_COMPANIES,
  companyTypeColumns,
  companyTypeError,
  companyTypeLabel,
  matchesPortalFilter,
  portalLabelFor,
} from "@/lib/companyTypes";
import { LISTING_CATEGORIES, STAY_CATEGORIES, defaultPriceUnit, isStayCategory } from "@/lib/companyListings";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(resolve(__dirname, "../../../supabase/migrations/20261229100000_company_types.sql"), "utf8");

describe("company types (portals 4 and 5)", () => {
  it("covers every kind of tourism company on the owner's list, a to j, plus community-based tourism", () => {
    expect(COMPANY_TYPES_FOR_COMPANIES.map((t) => t.id)).toEqual([
      "accommodation", "transportation", "food_beverage",
      "agency_general_intl", "agency_general_local", "agency_food", "agency_community",
      "attractions", "tour_guiding", "other",
    ]);
    expect(COMPANY_TYPES.map((t) => t.id)).toContain("community_based");
  });

  it("matches the database's list", () => {
    for (const t of COMPANY_TYPES) expect(migration).toContain(`'${t.id}'`);
  });

  it("asks companies for a kind, and for words when it's Other", () => {
    expect(companyTypeError("traveler", { type: "", other: "" })).toBe("");
    expect(companyTypeError("tourism_company", { type: "", other: "" })).not.toBe("");
    expect(companyTypeError("tourism_company", { type: "other", other: "  " })).not.toBe("");
    expect(companyTypeError("tourism_company", { type: "other", other: "Travel insurance" })).toBe("");
    expect(companyTypeError("tourism_company", { type: "transportation", other: "" })).toBe("");
  });

  it("writes nothing for other portals and drops the words unless it's Other", () => {
    expect(companyTypeColumns("travel_agent", { type: "transportation", other: "" })).toEqual({ company_type: null, company_type_other: null });
    expect(companyTypeColumns("tourism_company", { type: "transportation", other: "x" })).toEqual({ company_type: "transportation", company_type_other: null });
    expect(companyTypeColumns("tourism_company", { type: "other", other: " Spa " })).toEqual({ company_type: "other", company_type_other: "Spa" });
  });

  it("labels portal 5 as its own portal and Other with the member's words", () => {
    expect(portalLabelFor("tourism_company", "community_based")).toBe("Community-Based Tourism");
    expect(portalLabelFor("tourism_company", "transportation")).toBeNull();
    expect(companyTypeLabel("other", "Travel insurance")).toBe("Travel insurance");
    expect(companyTypeLabel("transportation", null)).toBe("Transport");
    expect(companyTypeLabel("nonsense", null)).toBe("");
  });

  it("filters the directory by portal and kind of business", () => {
    const hotel = { profileCategory: "tourism_company", companyType: "accommodation" };
    const village = { profileCategory: "tourism_company", companyType: "community_based" };
    const agent = { profileCategory: "travel_agent", companyType: null };
    expect(matchesPortalFilter(hotel, "all")).toBe(true);
    expect(matchesPortalFilter(hotel, "tourism_company", "accommodation")).toBe(true);
    expect(matchesPortalFilter(hotel, "tourism_company", "transportation")).toBe(false);
    expect(matchesPortalFilter(village, "tourism_company")).toBe(false);
    expect(matchesPortalFilter(village, "community_tourism")).toBe(true);
    expect(matchesPortalFilter(agent, "travel_agent")).toBe(true);
    expect(matchesPortalFilter(agent, "community_tourism")).toBe(false);
  });
});

describe("listing types", () => {
  it("has stays, transport and attractions, all allowed by the database", () => {
    for (const c of LISTING_CATEGORIES) expect(migration).toContain(`'${c.id}'`);
    for (const id of ["hotel", "resort", "hostel", "campsite"]) expect(isStayCategory(id)).toBe(true);
    for (const id of ["car_rental", "boat_ferry", "flight", "attraction"]) expect(isStayCategory(id)).toBe(false);
    expect(STAY_CATEGORIES).toContain("homestay");
    expect(defaultPriceUnit("car_rental")).toBe("day");
    expect(defaultPriceUnit("hotel")).toBe("night");
  });

  it("keeps stays the same in the database's listing_is_stay", () => {
    const body = migration.slice(migration.indexOf("listing_is_stay"));
    for (const id of STAY_CATEGORIES) expect(body).toContain(`'${id}'`);
  });
});

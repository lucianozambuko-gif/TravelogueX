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

import { fieldsFor, cleanDetails, validateDetails, detailLines } from "@/lib/listingDetails";
import { directoryFor, inCommunityDirectory } from "@/lib/companyListings";

const detailsMigration = readFileSync(resolve(__dirname, "../../../supabase/migrations/20261229110000_listing_details.sql"), "utf8");

describe("fields for each kind of listing", () => {
  it("asks transport for a route, stays for rooms and check-in, attractions for opening hours", () => {
    expect(fieldsFor("bus_coach").map((f) => f.key)).toEqual(expect.arrayContaining(["route_from", "route_to", "schedule"]));
    expect(fieldsFor("hotel").map((f) => f.key)).toEqual(expect.arrayContaining(["room_types", "check_in", "check_out", "amenities", "star_rating"]));
    // A campsite lists its own facilities in place of the hotel amenities.
    const camp = fieldsFor("campsite").filter((f) => f.key === "amenities");
    expect(camp).toHaveLength(1);
    expect(camp[0].options).toContain("Hot showers");
    expect(fieldsFor("attraction").map((f) => f.key)).toContain("opening_hours");
    expect(fieldsFor("restaurant").map((f) => f.key)).toContain("reservations");
    expect(fieldsFor("car_rental").map((f) => f.key)).toContain("transmission");
    expect(fieldsFor("other")).toEqual([]);
  });

  it("keeps only this kind's fields, with choices from their lists", () => {
    const clean = cleanDetails("hotel", {
      check_in: "14:00",
      check_out: "25:99",
      star_rating: "9 stars",
      amenities: ["Wi-Fi", "Helipad", "Wi-Fi"],
      route_from: "Nowhere",
      room_types: "  ",
    });
    expect(clean).toEqual({ check_in: "14:00", amenities: ["Wi-Fi"] });
  });

  it("checks numbers and lengths", () => {
    expect(validateDetails("transfer", { seats: "7" })).toEqual({});
    expect(validateDetails("transfer", { seats: "seven" })).toHaveProperty("seats");
    expect(validateDetails("transfer", { vehicle: "x".repeat(200) })).toHaveProperty("vehicle");
  });

  it("turns details into lines for the listing page", () => {
    const lines = detailLines("bus_coach", { route_from: "Johannesburg", route_to: "Durban", seats: "60" });
    expect(lines).toEqual([
      { label: "From", value: "Johannesburg", list: false },
      { label: "To", value: "Durban", list: false },
      { label: "Seats", value: "60 seats", list: false },
    ]);
  });

  it("counts details as content the team checks", () => {
    expect(detailsMigration).toMatch(/OR NEW\.details IS DISTINCT FROM OLD\.details/);
    expect(detailsMigration).toMatch(/GRANT SELECT \(details\) ON public\.cbt_listings TO anon/);
  });
});

describe("where each kind of listing shows", () => {
  it("sends transport and attractions to their own pages, and keeps community projects in the directory", () => {
    expect(directoryFor("ferry_unknown").path).toBe("/community-tourism");
    expect(directoryFor("boat_ferry").path).toBe("/transport");
    expect(directoryFor("museum_heritage").path).toBe("/things-to-do");
    expect(directoryFor("hotel").path).toBe("/accommodation");
    expect(inCommunityDirectory("homestay")).toBe(true);
    expect(inCommunityDirectory("cultural")).toBe(true);
    expect(inCommunityDirectory("community_food")).toBe(true);
    expect(inCommunityDirectory("hotel")).toBe(false);
    expect(inCommunityDirectory("car_rental")).toBe(false);
    expect(inCommunityDirectory("attraction")).toBe(false);
    expect(inCommunityDirectory("restaurant")).toBe(false);
  });
});

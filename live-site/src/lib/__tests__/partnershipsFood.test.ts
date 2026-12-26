import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ALL_SECTIONS } from "@/components/dashboard/DashboardSidebar";
import { safeNext } from "@/companion/lib/partnerships/member-gate";
import { toListing, type ListingRow } from "@/hooks/useCbtListings";
import {
  DIETARY_OPTIONS, EMPTY_DRAFT, FOOD_CATEGORIES, categoryLabel, directoryFor, inCommunityDirectory, toListingRow, validateListing,
} from "@/lib/companyListings";
import { LISTING_PUBLIC_COLUMNS } from "@/lib/dbColumns";
import { filterFood, foodCountries, foodListings } from "@/lib/foodTourism";
import { PORTAL_ACTIONS, PORTAL_IDS, hiddenSectionsFor } from "@/lib/portalView";
import { cleanLinks } from "../../../supabase/functions/_shared/helpGuide";

const read = (path: string) => readFileSync(path, "utf8");
const row = (over: Partial<ListingRow>): ListingRow => ({
  id: "1", name: "Bo-Kaap Kitchen", country: "South Africa", city: "Cape Town", description: "Family curries",
  email: null, email2: null, phone: null, address: null, image: null, tier: "free", created_at: "2026-12-01T00:00:00Z",
  category: "restaurant", cuisine: "Cape Malay", dietary: ["halal"], ...over,
});

describe("food listings", () => {
  const all = [
    row({}),
    row({ id: "2", name: "Hanoi Street Walk", country: "Vietnam", city: "Hanoi", category: "food_tour", cuisine: "Street food", dietary: ["vegan"], tier: "featured" }),
    row({ id: "3", name: "Village kitchen", country: "South Africa", category: "community_food", cuisine: "", dietary: [], tier: "premium" }),
    row({ id: "4", name: "Forest homestay", category: "homestay", cuisine: "", dietary: [] }),
  ].map(toListing);

  it("shows each type on the right page", () => {
    expect(foodListings(all).map((l) => l.id)).toEqual(["3", "2", "1"]);
    expect(foodListings(all, "eat").map((l) => l.id)).toEqual(["1"]);
    expect(directoryFor("winery").path).toBe("/restaurants");
    expect(directoryFor("cooking_class").path).toBe("/food-experiences");
    expect(directoryFor("homestay").path).toBe("/accommodation");
    expect(directoryFor("cultural").path).toBe("/community-tourism");
    expect(inCommunityDirectory("restaurant")).toBe(false);
    expect(inCommunityDirectory("community_food")).toBe(true);
    expect(categoryLabel("cooking_class")).toBe("Cooking class");
  });

  it("filters by words, type, country and diet", () => {
    const food = foodListings(all);
    expect(filterFood(food, { q: "malay" }).map((l) => l.id)).toEqual(["1"]);
    expect(filterFood(food, { dietary: "vegan" }).map((l) => l.id)).toEqual(["2"]);
    expect(filterFood(food, { country: "South Africa", type: "community_food" }).map((l) => l.id)).toEqual(["3"]);
    expect(foodCountries(food)[0]).toEqual({ name: "South Africa", count: 2 });
  });

  it("saves cuisine and diets for food listings only", () => {
    const draft = { ...EMPTY_DRAFT, category: "restaurant", cuisine: " Cape Malay ", dietary: ["halal"] };
    expect(toListingRow(draft)).toMatchObject({ cuisine: "Cape Malay", dietary: ["halal"] });
    expect(toListingRow({ ...draft, category: "homestay" })).toMatchObject({ cuisine: "", dietary: [] });
    expect(validateListing(draft).category).toBeUndefined();
    expect(validateListing({ ...draft, cuisine: "x".repeat(81) }).cuisine).toBeTruthy();
  });

  it("matches the types and diets the database accepts", () => {
    const sql = read("supabase/migrations/20261226131000_food_tourism.sql");
    for (const c of FOOD_CATEGORIES) expect(sql).toContain(`'${c.id}'`);
    for (const d of DIETARY_OPTIONS) expect(sql).toContain(`'${d.id}'`);
    expect(LISTING_PUBLIC_COLUMNS).toContain("cuisine, dietary");
  });
});

describe("partnerships and food are linked", () => {
  it("is in every portal's dashboard", () => {
    expect(ALL_SECTIONS.map((s) => s.id)).toContain("partnerships");
    for (const p of PORTAL_IDS) {
      expect(hiddenSectionsFor(p, 0)).not.toContain("partnerships");
      expect(PORTAL_ACTIONS[p].some((a) => a.section === "partnerships" || a.to === "/food-tourism")).toBe(true);
    }
  });

  it("has a route and a menu link for each food page and for partnerships", () => {
    const app = read("src/App.tsx");
    for (const path of ["/food-tourism", "/restaurants", "/food-experiences", "/food-partners"]) expect(app).toContain(`path="${path}"`);
    const header = read("src/components/SiteHeader.tsx");
    for (const path of ["/food-tourism", "/partnerships", "/food-partners", "/advertise", "/portals"]) expect(header).toContain(`href: "${path}"`);
    expect(cleanLinks(["/food-tourism", "/partnerships", "/dashboard?section=partnerships"])).toHaveLength(3);
  });

  it("only returns to partnerships pages after joining", () => {
    expect(safeNext("/partnerships/opportunities")).toBe("/partnerships/opportunities");
    for (const bad of ["https://evil.example", "//evil.example", "/partnerships/../admin", undefined]) {
      expect(safeNext(bad)).toBeUndefined();
    }
  });
});

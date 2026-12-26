// Food tourism pages: which listings show where, and the filters over them.
import type { CBTListing } from "@/hooks/useCbtListings";
import { tierRank } from "@/hooks/useCbtListings";
import { categoryLabel, dietaryLabel, foodGroup, isFoodCategory } from "@/lib/companyListings";
import { countryName } from "@/lib/listingCountry";

export interface FoodFilters {
  q: string;
  type: string;
  country: string;
  dietary: string;
}

/** Top picks first, then featured, then the newest. */
const byTierThenNewest = (a: CBTListing, b: CBTListing) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt;

/** Food listings: places to eat ("eat"), things to do ("do"), or both. */
export function foodListings(all: CBTListing[], group?: "eat" | "do"): CBTListing[] {
  return all
    .filter((l) => (group ? foodGroup(l.category) === group : isFoodCategory(l.category)))
    .sort(byTierThenNewest);
}

export function filterFood(items: CBTListing[], f: Partial<FoodFilters>): CBTListing[] {
  const query = (f.q ?? "").trim().toLowerCase();
  return items.filter((l) => {
    if (f.type && l.category !== f.type) return false;
    if (f.country && countryName(l.country) !== f.country) return false;
    if (f.dietary && !l.dietary.includes(f.dietary)) return false;
    if (!query) return true;
    const hay = [l.name, l.description, l.city, countryName(l.country), l.cuisine, categoryLabel(l.category), ...l.dietary.map(dietaryLabel)];
    return hay.join(" ").toLowerCase().includes(query);
  });
}

/** Countries with at least one food listing, the busiest first. */
export function foodCountries(items: CBTListing[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of items) {
    const name = countryName(l.country);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

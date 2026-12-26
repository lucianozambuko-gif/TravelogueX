import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  countries,
  countryCodeForName,
  matchesLocation,
  searchCities,
} from "@/companion/lib/partnerships/locations";

describe("Worldwide location data and filters", () => {
  it("provides a country list and a city/town file for every country and territory", () => {
    expect(countries).toHaveLength(250);
    for (const country of countries) {
      const rows = JSON.parse(
        readFileSync(resolve(process.cwd(), `public/locations/${country.code}.json`), "utf8"),
      ) as unknown;
      expect(Array.isArray(rows), country.name).toBe(true);
      expect(
        (rows as string[]).every((name) => typeof name === "string" && name.trim().length > 0),
        country.name,
      ).toBe(true);
      expect(new Set(rows as string[]).size, country.name).toBe((rows as string[]).length);
    }
  });

  it("includes major cities and smaller South African towns", () => {
    const places = JSON.parse(
      readFileSync(resolve(process.cwd(), "public/locations/ZA.json"), "utf8"),
    ) as string[];
    for (const place of ["Cape Town", "Johannesburg", "Durban", "Prince Albert", "Soweto"]) {
      expect(places).toContain(place);
    }
  });

  it("finds places throughout a full national list, not only the first suggestions", () => {
    const places = ["Cape Town", "Prince Albert", "Prince Alfred Hamlet", "Pretoria"];
    expect(searchCities(places, "prince", 2)).toEqual(["Prince Albert", "Prince Alfred Hamlet"]);
    expect(searchCities(places, "town")).toContain("Cape Town");
  });

  it("connects country and city/town filtering", () => {
    expect(countryCodeForName("South Africa")).toBe("ZA");
    expect(matchesLocation("South Africa", "Cape Town", "South Africa", "cape")).toBe(true);
    expect(matchesLocation("South Africa", "Cape Town", "South Africa", "Durban")).toBe(false);
    expect(matchesLocation("Kenya", "Nairobi", "South Africa", "")).toBe(false);
  });
});

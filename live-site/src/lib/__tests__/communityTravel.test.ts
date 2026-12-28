import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { airlineName, describeFare, isRealListingId, matchPlace, pickFares } from "@/lib/communityTravel";
import type { FlightPrice, PlaceOption } from "@/lib/partnerSearch";

const place = (code: string, name: string): PlaceOption => ({ code, name, type: "city" });
const fare = (airline: string, price: number, departureAt: string, extra: Partial<FlightPrice> = {}): FlightPrice => ({
  price, currency: "ZAR", airline, departureAt, returnAt: "", transfers: 0, returnTransfers: null, durationMinutes: 70,
  durationTo: 70, durationBack: 0, flightNumber: "1", origin: "JNB", destination: "DUR", url: "https://www.aviasales.com/search/x", ...extra,
});

describe("matchPlace", () => {
  it("ignores the search's guesses in other countries", () => {
    expect(matchPlace([place("FKB", "Karlsruhe, Germany"), place("SKO", "Sokoto, Nigeria")], "Sa Dec", "Vietnam")).toBeNull();
  });
  it("ignores another town in the right country", () => {
    expect(matchPlace([place("DAD", "Da Nang, Vietnam")], "Sa Dec", "Vietnam")).toBeNull();
  });
  it("matches country codes, accents and other spellings of a country", () => {
    expect(matchPlace([place("DUR", "Durban, South Africa")], "Durban", "ZA")?.code).toBe("DUR");
    expect(matchPlace([place("KRK", "Krakow, Poland")], "Kraków", "Poland")?.code).toBe("KRK");
    expect(matchPlace([place("IST", "Istanbul, Turkiye")], "Istanbul", "Turkey")?.code).toBe("IST");
    expect(matchPlace([place("NYC", "New York, United States")], "New York City", "United States")?.code).toBe("NYC");
  });
  it("finds nothing for an empty town", () => {
    expect(matchPlace([place("DUR", "Durban, South Africa")], "", "ZA")).toBeNull();
  });
});

describe("pickFares", () => {
  it("keeps each airline's cheapest fare, nearest the chosen day on a tie, cheapest first", () => {
    const got = pickFares(
      [fare("SA", 1500, "2027-01-27"), fare("FA", 900, "2027-01-03"), fare("FA", 900, "2027-01-26"), fare("FA", 950, "2027-01-27")],
      "2027-01-27",
    );
    expect(got.map((p) => [p.airline, p.price, p.departureAt])).toEqual([["FA", 900, "2027-01-26"], ["SA", 1500, "2027-01-27"]]);
  });
});

describe("fare wording", () => {
  it("says the route, stops, time and day", () => {
    expect(describeFare(fare("FA", 900, "2027-02-03T06:05:00+02:00"), "Johannesburg, South Africa", "Durban, South Africa")).toMatch(
      /^One-way flight from Johannesburg to Durban, direct, 1h 10m\. Leaves Wed,? 3 Feb\.$/,
    );
    expect(describeFare(fare("CX", 900, "", { transfers: 2, durationTo: null, durationMinutes: null }), "A", "B")).toBe(
      "One-way flight from A to B, 2 stops.",
    );
  });
  it("names airlines, with the code for unknown ones", () => {
    expect(airlineName("FA")).toBe("FlySafair");
    expect(airlineName("Z9")).toBe("Airline Z9");
  });
});

it("leaves travel cards off made-up example listings", () => {
  expect(isRealListingId("example-shoreline-walk")).toBe(false);
  expect(isRealListingId("0b9f8b1e-6d2c-4b8e-9a53-2f1f0c1f7a11")).toBe(true);
});

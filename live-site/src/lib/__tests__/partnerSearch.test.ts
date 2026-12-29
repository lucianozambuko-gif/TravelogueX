import { describe, expect, it } from "vitest";
import {
  CLICK_PARTNER,
  FALLBACK_SHORT_LINKS,
  aviasalesPath,
  cleanSearchInput,
  convertedLinks,
  fallbackLink,
  flightPricesFrom,
  isSafePartnerUrl,
  joinedBrands,
  linksRequestBody,
  partnerLinks,
  pickConverted,
  placeCodeFrom,
  placeTerms,
  placesFrom,
  pricesQuery,
  searchCandidates,
  searchOptions,
  type SearchInput,
} from "../../../supabase/functions/_shared/partnerSearch";
import { airlineLogoUrl, fareLinkWithSubId, formatDuration, linkFromAnswer, linksFromAnswer } from "@/lib/partnerSearch";
import { TRACKED_PARTNERS } from "@/lib/bookings";

const base = (over: Partial<SearchInput> = {}): SearchInput => ({
  ...cleanSearchInput({ kind: "stays", destination: "Lisbon", checkin: "2026-12-30", checkout: "2027-01-02", adults: 2 })!,
  ...over,
});

describe("cleanSearchInput", () => {
  it("rejects unknown kinds", () => {
    expect(cleanSearchInput({ kind: "cruises" })).toBeNull();
    expect(cleanSearchInput(null)).toBeNull();
  });

  it("clamps numbers, drops bad dates and odd currencies, strips markup", () => {
    const i = cleanSearchInput({
      kind: "stays",
      destination: "  Cape <b>Town</b>\n ",
      checkin: "2026-02-30",
      checkout: "nope",
      adults: 99,
      children: 2,
      childrenAges: [40, -3],
      rooms: 0,
      currency: "btc",
    })!;
    expect(i.destination).toBe("Cape b Town /b");
    expect(i.checkin).toBe("");
    expect(i.checkout).toBe("");
    expect(i.adults).toBe(9);
    expect(i.childrenAges).toEqual([17, 0]);
    expect(i.rooms).toBe(1);
    expect(i.currency).toBe("USD");
  });

  it("drops a return date that isn't after the departure", () => {
    const i = cleanSearchInput({ kind: "flights", checkin: "2026-12-30", checkout: "2026-12-29" })!;
    expect(i.checkout).toBe("");
  });

  it("keeps only real IATA codes", () => {
    const i = cleanSearchInput({ kind: "flights", originCode: "jnb", destinationCode: "CPT1" })!;
    expect(i.originCode).toBe("JNB");
    expect(i.destinationCode).toBeUndefined();
  });
});

describe("searchCandidates", () => {
  it("puts the stay search on every hotel partner, Booking.com first", () => {
    const c = searchCandidates(base({ children: 1, childrenAges: [7], currency: "ZAR" }));
    expect(c[0].brand).toBe("booking");
    const booking = new URL(c[0].url);
    expect(booking.searchParams.get("ss")).toBe("Lisbon");
    expect(booking.searchParams.get("checkin")).toBe("2026-12-30");
    expect(booking.searchParams.getAll("age")).toEqual(["7"]);
    expect(booking.searchParams.get("aid")).toBeNull();
    const expedia = new URL(c.find((x) => x.brand === "expedia")!.url);
    expect(expedia.searchParams.get("destination")).toBe("Lisbon");
    expect(expedia.searchParams.get("children")).toBe("1_7");
    expect(c.length).toBeLessThanOrEqual(10);
    for (const x of c) expect(isSafePartnerUrl(x.url)).toBe(true);
  });

  it("builds the Aviasales search path from codes, dates and travellers", () => {
    expect(aviasalesPath({ originCode: "JNB", destinationCode: "CPT", checkin: "2026-12-30", checkout: "2027-01-02", adults: 2, children: 0 }))
      .toBe("/search/JNB3012CPT02012");
    expect(aviasalesPath({ originCode: "JNB", destinationCode: "LIS", checkin: "2026-12-30", checkout: "", adults: 1, children: 2 }))
      .toBe("/search/JNB3012LIS12");
    expect(aviasalesPath({ originCode: "JNB", checkin: "2026-12-30", checkout: "", adults: 1, children: 0 })).toBeNull();
    const c = searchCandidates(base({ kind: "flights", originCode: "JNB", destinationCode: "CPT" }));
    expect(c.map((x) => x.brand)).toEqual(["aviasales", "tripcom"]);
    expect(c[0].url).toBe("https://www.aviasales.com/search/JNB3012CPT02012");
    expect(new URL(c[1].url).searchParams.get("triptype")).toBe("rt");
  });

  it("searches attractions by destination", () => {
    const c = searchCandidates(base({ kind: "attractions", destination: "Kyoto" }));
    expect(c.map((x) => x.brand)).toEqual(["klook", "tiqets", "getyourguide"]);
    expect(c.every((x) => x.url.includes("Kyoto"))).toBe(true);
  });

  it("offers several car rental partners", () => {
    expect(searchCandidates(base({ kind: "cars" })).length).toBeGreaterThanOrEqual(3);
  });
});

describe("Travelpayouts partner link API", () => {
  const candidates = searchCandidates(base());

  it("sends marker, project and the member's code, never more than 10 links", () => {
    const body = linksRequestBody([...candidates, ...candidates], { marker: "123456", trs: "614158" }, "tx0123456789abcdef");
    expect(body.marker).toBe(123456);
    expect(body.trs).toBe(614158);
    expect(body.shorten).toBe(false);
    expect(body.links).toHaveLength(10);
    expect(body.links[0]).toEqual({ url: candidates[0].url, sub_id: "tx0123456789abcdef" });
    expect(linksRequestBody(candidates, { marker: "1", trs: "2" }, "bad id").links[0]).toEqual({ url: candidates[0].url });
  });

  it("uses the first brand Travelpayouts converted, in TravelogueX's order", () => {
    const answer = {
      result: {
        links: [
          { url: candidates[0].url, code: "failed", message: "trs is not subscribed for brand" },
          { url: candidates[1].url, code: "success", partner_url: "https://tp.media/r?marker=1&trs=2&p=3&u=x" },
          { url: candidates[2].url, code: "success", partner_url: "javascript:alert(1)" },
        ],
      },
      code: "success",
      status: 200,
    };
    const converted = convertedLinks(answer, candidates.length);
    expect(converted.slice(0, 3)).toEqual([null, "https://tp.media/r?marker=1&trs=2&p=3&u=x", null]);
    const picked = pickConverted(candidates, converted)!;
    expect(picked).toMatchObject({ brand: "expedia", tracked: true });
    expect(joinedBrands(candidates, converted)).toEqual(["Expedia"]);
  });

  it("reads nothing from a broken answer", () => {
    expect(convertedLinks(null, 3)).toEqual([null, null, null]);
    expect(convertedLinks({ result: { links: "x" } }, 2)).toEqual([null, null]);
    expect(pickConverted(candidates, convertedLinks(null, candidates.length))).toBeNull();
  });
});

describe("fallbackLink", () => {
  it("falls back to TravelogueX's own tracked Kiwi.com link for flights, with the member's code", () => {
    const l = fallbackLink(base({ kind: "flights" }), "tx0123456789abcdef");
    expect(l.tracked).toBe(true);
    expect(l.url).toBe(`${FALLBACK_SHORT_LINKS.kiwi}?sub_id=tx0123456789abcdef`);
  });

  it("opens the plain partner search for stays, marked as not tracked", () => {
    const l = fallbackLink(base(), null);
    expect(l.brand).toBe("booking");
    expect(l.tracked).toBe(false);
  });
});

describe("flights: places and fares", () => {
  it("picks the first city or airport code", () => {
    expect(placeCodeFrom([{ type: "country", code: "ZA" }, { type: "city", code: "jnb", name: "Johannesburg", country_name: "South Africa" }]))
      .toEqual({ code: "JNB", name: "Johannesburg, South Africa" });
    expect(placeCodeFrom({})).toBeNull();
  });

  it("lists cities and airports for suggestions, without repeats or countries", () => {
    const list = placesFrom([
      { type: "city", code: "JNB", name: "Johannesburg", country_name: "South Africa" },
      { type: "airport", code: "JNB", name: "O. R. Tambo International Airport", city_name: "Johannesburg", country_name: "South Africa" },
      { type: "airport", code: "JNB", name: "dup", country_name: "x" },
      { type: "country", code: "ZA", name: "South Africa" },
      { type: "city", code: "toolong", name: "x" },
    ]);
    expect(list).toEqual([
      { code: "JNB", type: "city", name: "Johannesburg, South Africa" },
      { code: "JNB", type: "airport", name: "O. R. Tambo International Airport, Johannesburg, South Africa" },
    ]);
  });

  it("tries simpler forms of a typed place", () => {
    expect(placeTerms("Paris, France")).toEqual(["Paris, France", "Paris"]);
    expect(placeTerms("Johannesburg (JNB)")).toEqual(["Johannesburg (JNB)", "Johannesburg", "JNB"]);
    expect(placeTerms("x")).toEqual([]);
  });

  it("asks for round-trip fares in the chosen currency", () => {
    const qs = new URLSearchParams(pricesQuery(base({ kind: "flights", originCode: "JNB", destinationCode: "CPT", currency: "ZAR" }))!);
    expect(qs.get("origin")).toBe("JNB");
    expect(qs.get("return_at")).toBe("2027-01-02");
    expect(qs.get("one_way")).toBe("false");
    expect(qs.get("currency")).toBe("zar");
    expect(pricesQuery(base({ kind: "flights" }))).toBeNull();
    const month = new URLSearchParams(pricesQuery(base({ kind: "flights", originCode: "JNB", destinationCode: "CPT" }), true)!);
    expect(month.get("departure_at")).toBe("2026-12");
    expect(month.get("return_at")).toBe("2027-01");
  });

  it("keeps only usable fares and builds their Aviasales links", () => {
    const fares = flightPricesFrom(
      {
        success: true,
        currency: "zar",
        data: [
          { price: 2450, airline: "FA", departure_at: "2026-12-30T06:00:00+02:00", return_at: "2027-01-02T18:00:00+02:00", transfers: 0, return_transfers: 0, duration: 250, link: "/search/JNB3012CPT02011?t=abc" },
          { price: 0, link: "/search/x" },
          { price: 900, link: "https://evil.example/" },
        ],
      },
      "USD",
    );
    expect(fares).toHaveLength(1);
    expect(fares[0]).toMatchObject({ price: 2450, currency: "ZAR", airline: "FA", transfers: 0, durationMinutes: 250 });
    expect(fares[0].url).toBe("https://www.aviasales.com/search/JNB3012CPT02011?t=abc");
    expect(flightPricesFrom({ success: false, data: [] }, "USD")).toEqual([]);
  });
});

describe("the list of stay sites", () => {
  const options = searchOptions(base());

  it("offers every stay candidate in the same order, plus Klook", () => {
    expect(options.slice(0, -1)).toEqual(searchCandidates(base()));
    expect(options[options.length - 1].brand).toBe("klook");
    expect(options.length).toBeLessThanOrEqual(10);
  });

  it("puts the sites that earn a commission first and keeps the rest", () => {
    const converted = options.map((o) => (o.brand === "klook" ? "https://tp.media/r?p=4110" : null));
    const links = partnerLinks(options, converted);
    expect(links).toHaveLength(options.length);
    expect(links[0]).toEqual({ url: "https://tp.media/r?p=4110", brand: "klook", name: "Klook", tracked: true });
    expect(links[1]).toMatchObject({ brand: "booking", tracked: false });
  });

  it("lists every site even when the function gives no list, and drops unsafe links", () => {
    const fields = { kind: "stays" as const, destination: "Lisbon" };
    expect(linksFromAnswer(null, fields)).toHaveLength(options.length);
    expect(linksFromAnswer({ link: {} }, fields)).toHaveLength(options.length);
    const good = { url: "https://tp.media/r?x=1", brand: "agoda", name: "Agoda", tracked: true };
    expect(linksFromAnswer({ links: [good, { url: "javascript:alert(1)", name: "x" }, null] }, fields)).toEqual([good]);
  });
});

describe("website side", () => {
  it("uses the function's link only when it is a safe https link", () => {
    const fields = { kind: "stays" as const, destination: "Lisbon" };
    expect(linkFromAnswer({ link: { url: "https://tp.media/r?x=1", brand: "agoda", name: "Agoda", tracked: true } }, fields, null))
      .toMatchObject({ url: "https://tp.media/r?x=1", tracked: true });
    const fallback = linkFromAnswer({ link: { url: "javascript:alert(1)", name: "x" } }, fields, null);
    expect(fallback.url.startsWith("https://www.booking.com/")).toBe(true);
    expect(linkFromAnswer(null, { kind: "flights" }, null).brand).toBe("kiwi");
  });

  it("adds the member's code to Travelpayouts fare links only", () => {
    expect(fareLinkWithSubId("https://tp.media/r?marker=1", "tx0123456789abcdef")).toContain("sub_id=tx0123456789abcdef");
    expect(fareLinkWithSubId("https://www.aviasales.com/search/x", "tx0123456789abcdef")).toBe("https://www.aviasales.com/search/x");
  });

  it("formats durations and airline logos", () => {
    expect(formatDuration(125)).toBe("2h 05m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(null)).toBe("");
    expect(airlineLogoUrl("FA")).toBe("https://pics.avs.io/64/64/FA.png");
    expect(airlineLogoUrl("<x>")).toBe("");
  });

  it("names every search kind in My bookings", () => {
    for (const partner of Object.values(CLICK_PARTNER)) expect(TRACKED_PARTNERS[partner]).toBeDefined();
  });
});

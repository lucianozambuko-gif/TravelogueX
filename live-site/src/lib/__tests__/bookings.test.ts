import { describe, expect, it } from "vitest";
import { AFFILIATES } from "@/lib/affiliates";
import { partnerHref } from "@/lib/creatorProgram";
import {
  bookingFilePath,
  bookingFileProblem,
  clickStatus,
  isBookingComUrl,
  sortBookings,
  withSubId,
} from "@/lib/bookings";
import {
  chooseFields,
  fieldNames,
  latestPerSubId,
  normaliseState,
  resultRows,
  statsQuery,
  toActionUpdate,
} from "../../../supabase/functions/_shared/travelpayoutsStats";

const SUB = "tx0123456789abcdef";
const TRIP = "3f2b9c3e-1d2a-4c5b-9e8f-0a1b2c3d4e5f";

describe("partner links", () => {
  it("adds the anonymous code to a Travelpayouts short link", () => {
    expect(withSubId("https://kiwi.tpo.lu/aW6tdvrI", SUB)).toBe(`https://kiwi.tpo.lu/aW6tdvrI?sub_id=${SUB}`);
    expect(withSubId("https://x.tp.st/a?erid=1", SUB)).toBe(`https://x.tp.st/a?erid=1&sub_id=${SUB}`);
  });

  it("leaves the link alone without a valid code", () => {
    expect(withSubId("https://kiwi.tpo.lu/aW6tdvrI", null)).toBe("https://kiwi.tpo.lu/aW6tdvrI");
    expect(withSubId("https://kiwi.tpo.lu/aW6tdvrI", "luciano@example.com")).toBe("https://kiwi.tpo.lu/aW6tdvrI");
  });

  it("sends signed-in members through /go so the click is logged", () => {
    expect(partnerHref(AFFILIATES.kiwi, null)).toBe(AFFILIATES.kiwi.url);
    expect(partnerHref(AFFILIATES.kiwi, null, { signedIn: true })).toBe("/go/kiwi");
    expect(partnerHref(AFFILIATES.kiwi, null, { signedIn: true, aiTripId: TRIP })).toBe(`/go/kiwi?trip=${TRIP}`);
    expect(partnerHref(AFFILIATES.kiwi, "ana", { signedIn: true })).toBe("/go/kiwi?ref=ana");
    // A trip id only goes on signed-in links, and only when it looks like one.
    expect(partnerHref(AFFILIATES.kiwi, "ana", { aiTripId: TRIP })).toBe("/go/kiwi?ref=ana");
    expect(partnerHref(AFFILIATES.kiwi, null, { signedIn: true, aiTripId: "x&y" })).toBe("/go/kiwi");
  });

  it("recognises Booking.com stay links only on booking.com", () => {
    expect(isBookingComUrl("https://www.booking.com/searchresults.html?ss=Lisbon")).toBe(true);
    expect(isBookingComUrl("https://booking.com.evil.example/")).toBe(false);
    expect(isBookingComUrl("http://www.booking.com/")).toBe(false);
    expect(isBookingComUrl(undefined)).toBe(false);
  });

  it("says what a tracked click means", () => {
    expect(clickStatus({ partner: "kiwi", sub_id: SUB, tp_state: null }).label).toBe("You opened Kiwi.com to book");
    expect(clickStatus({ partner: "kiwi", sub_id: SUB, tp_state: "paid" }).label).toBe("Booking confirmed");
    expect(clickStatus({ partner: "klook", sub_id: SUB, tp_state: "canceled" }).tone).toBe("bad");
  });
});

describe("ticket files", () => {
  it("accepts PDFs and photos up to 10 MB", () => {
    expect(bookingFileProblem({ type: "application/pdf", size: 200_000 })).toBeNull();
    expect(bookingFileProblem({ type: "image/jpeg", size: 10 * 1024 * 1024 })).toBeNull();
    expect(bookingFileProblem({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 })).toMatch(/10 MB/);
    expect(bookingFileProblem({ type: "text/html", size: 10 })).toMatch(/PDF/);
  });

  it("stores files in the member's own folder under a random name", () => {
    expect(bookingFilePath("user-1", "application/pdf", "abc")).toBe("user-1/abc.pdf");
    expect(bookingFilePath("user-1", "image/webp", "abc")).toBe("user-1/abc.webp");
  });
});

describe("sorting bookings", () => {
  const b = (id: string, start: string | null, end: string | null = null) =>
    ({ id, start_date: start, end_date: end, created_at: `2026-12-0${id.length}T00:00:00Z` });

  it("puts upcoming first, soonest first, and past last, newest first", () => {
    const { upcoming, past } = sortBookings(
      [b("a", "2027-02-01"), b("bb", "2026-12-20", "2027-01-05"), b("ccc", null), b("dddd", "2026-11-01"), b("eeeee", "2026-12-01")],
      "2026-12-11",
    );
    expect(upcoming.map((x) => x.id)).toEqual(["bb", "a", "ccc"]);
    expect(past.map((x) => x.id)).toEqual(["eeeee", "dddd"]);
  });
});

describe("Travelpayouts booking report", () => {
  it("maps states and ignores unknown ones", () => {
    expect(normaliseState("paid")).toBe("paid");
    expect(normaliseState("Cancelled")).toBe("canceled");
    expect(normaliseState("weird")).toBeNull();
  });

  it("keeps only rows from TravelogueX member codes", () => {
    expect(toActionUpdate({ sub_id: "blog", state: "paid" })).toBeNull();
    expect(toActionUpdate({ sub_id: SUB, action_id: 77, state: "processing", price_eur: "120.456", date: "2026-12-12 10:00:00", updated_at: "2026-12-12T10:05:00Z" }))
      .toEqual({ subId: SUB, actionId: "77", state: "processing", priceEur: 120.46, bookedOn: "2026-12-12", updatedAt: "2026-12-12T10:05:00.000Z" });
    expect(toActionUpdate({ sub_id: SUB, state: "paid", price_usd: 50 })?.priceEur).toBeNull();
  });

  it("keeps one booking per click, preferring a live one", () => {
    const rows = [
      { sub_id: SUB, state: "canceled", updated_at: "2026-12-14T00:00:00Z" },
      { sub_id: SUB, state: "paid", updated_at: "2026-12-12T00:00:00Z" },
    ].map((r) => toActionUpdate(r)!);
    expect(latestPerSubId(rows).get(SUB)?.state).toBe("paid");
  });

  it("reads rows and field lists in the shapes the API may use", () => {
    expect(resultRows({ results: [{ sub_id: SUB }] })).toHaveLength(1);
    expect(resultRows({ data: { results: [{ a: 1 }, { b: 2 }] } })).toHaveLength(2);
    expect(resultRows([{ a: 1 }])).toHaveLength(1);
    expect(fieldNames({ fields: [{ name: "sub_id" }, "state"] })).toEqual(["sub_id", "state"]);
  });

  it("asks only for fields the account offers, with a date filter", () => {
    expect(chooseFields(["sub_id", "state", "date", "price_usd"])).toEqual(["sub_id", "state", "date"]);
    expect(chooseFields(null)).toContain("price_eur");
    expect(statsQuery(["sub_id"], "2026-12-01", 1000).filters).toEqual([{ field: "date", op: "ge", value: "2026-12-01" }]);
    expect(statsQuery(["sub_id"], "2026-12-01").sort).toEqual([{ field: "date", order: "asc" }]);
  });
});

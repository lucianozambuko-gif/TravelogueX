import { describe, expect, it } from "vitest";
import { addDays, canBookFlight, canRespond, draftToRow, isExpired, statusInfo, validateQuote, type QuoteDraft, draftFromQuote } from "@/lib/agentQuotes";
import { linkHost, outPath, validateAgentLink } from "@/lib/agentLinks";

const today = "2026-12-12";
const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({
  title: "Cape Town week",
  details: "Hotel and tours",
  travelStart: "2027-01-10",
  travelEnd: "2027-01-17",
  travellers: "2",
  totalPrice: "20000",
  validUntil: "2026-12-26",
  linkIds: [],
  flightUrl: "",
  ...over,
});

describe("agent quotes (quotes only, no deposits)", () => {
  it("accepts a sensible quote", () => {
    expect(validateQuote(draft(), today)).toBeNull();
  });

  it("rejects bad amounts, dates and too many links", () => {
    expect(validateQuote(draft({ totalPrice: "" }), today)).toMatch(/total price/);
    expect(validateQuote(draft({ totalPrice: "6000000" }), today)).toMatch(/5,000,000/);
    expect(validateQuote(draft({ travelEnd: "2027-01-01" }), today)).toMatch(/end before/);
    expect(validateQuote(draft({ validUntil: "2026-12-11" }), today)).toMatch(/past/);
    expect(validateQuote(draft({ validUntil: addDays(today, 91) }), today)).toMatch(/90 days/);
    expect(validateQuote(draft({ validUntil: addDays(today, 90) }), today)).toBeNull();
    expect(validateQuote(draft({ travellers: "1.5" }), today)).toMatch(/whole number/);
    expect(validateQuote(draft({ title: "ab" }), today)).toMatch(/title/);
    expect(validateQuote(draft({ linkIds: Array.from({ length: 11 }, (_, i) => String(i)) }), today)).toMatch(/10 booking links/);
  });

  it("adds days across month ends", () => {
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
  });

  it("can be answered until the end of its last day", () => {
    expect(isExpired({ status: "sent", valid_until: today }, today)).toBe(false);
    expect(isExpired({ status: "sent", valid_until: "2026-12-11" }, today)).toBe(true);
    expect(canRespond({ status: "sent", valid_until: today }, today)).toBe(true);
    expect(canRespond({ status: "sent", valid_until: "2026-12-11" }, today)).toBe(false);
    expect(canRespond({ status: "accepted", valid_until: today }, today)).toBe(false);
    expect(isExpired({ status: "accepted", valid_until: "2026-01-01" }, today)).toBe(false);
  });

  it("labels statuses for each side", () => {
    expect(statusInfo({ status: "sent", valid_until: today }, "traveller", today).label).toBe("Waiting for your reply");
    expect(statusInfo({ status: "sent", valid_until: today }, "agent", today).label).toBe("Waiting for a reply");
    expect(statusInfo({ status: "sent", valid_until: "2026-12-01" }, "agent", today).label).toBe("Expired");
    expect(statusInfo({ status: "accepted", valid_until: today }, "agent", today)).toEqual({ label: "Accepted", tone: "good" });
    expect(statusInfo({ status: "cancelled", valid_until: today }, "agent", today).label).toBe("Cancelled");
  });

  it("turns a draft into a database row with no deposit", () => {
    const row = draftToRow(draft({ travellers: "", travelStart: "", travelEnd: "", linkIds: ["a"] }));
    expect(row).toMatchObject({
      travellers: null, travel_start: null, travel_end: null, total_price: 20000, link_ids: ["a"],
    });
    expect(row).not.toHaveProperty("deposit_amount");
  });
});

describe("agents' own booking links", () => {
  const ok = { label: "Flights on Kiwi", description: "", url: "https://www.kiwi.com/en/?affilid=abc123" };

  it("accepts a normal https affiliate link", () => {
    expect(validateAgentLink(ok)).toBeNull();
    expect(validateAgentLink({ ...ok, url: "https://booking.com:8443/x#y" })).toBeNull();
  });

  it("refuses anything that isn't a plain https address", () => {
    expect(validateAgentLink({ ...ok, url: "http://kiwi.com" })).toMatch(/https/);
    expect(validateAgentLink({ ...ok, url: "javascript:alert(1)" })).toMatch(/https/);
    expect(validateAgentLink({ ...ok, url: "https://good.com@evil.com/" })).toMatch(/web address/);
    expect(validateAgentLink({ ...ok, url: "https://localhost/x" })).toMatch(/web address/);
    expect(validateAgentLink({ ...ok, url: "https://kiwi.com/a b" })).toMatch(/web address/);
    expect(validateAgentLink({ ...ok, url: "" })).toMatch(/Paste/);
    expect(validateAgentLink({ ...ok, label: "x" })).toMatch(/name/);
  });

  it("shows only the site a link goes to", () => {
    expect(linkHost("https://www.Booking.com/index.html?aid=1")).toBe("booking.com");
    expect(outPath("abc")).toBe("/out/abc");
  });
});

describe("flight booking link on a quote", () => {
  const flight = "https://www.flysafair.co.za/book?from=JNB&to=CPT";

  it("is optional, and saved trimmed or as null", () => {
    expect(validateQuote(draft({ flightUrl: "  " }), today)).toBeNull();
    expect(draftToRow(draft()).flight_url).toBeNull();
    expect(validateQuote(draft({ flightUrl: ` ${flight} ` }), today)).toBeNull();
    expect(draftToRow(draft({ flightUrl: ` ${flight} ` })).flight_url).toBe(flight);
  });

  it("refuses anything that isn't a plain https address", () => {
    for (const bad of ["http://kiwi.com", "javascript:alert(1)", "https://good.com@evil.com/", "https://kiwi.com/a b", `${flight}${"x".repeat(2000)}`]) {
      expect(validateQuote(draft({ flightUrl: bad }), today)).toMatch(/^Flight booking link: /);
    }
  });

  it("can be used while the quote is open or accepted only", () => {
    const q = { flight_url: flight, valid_until: today };
    expect(canBookFlight({ ...q, status: "sent" }, today)).toBe(true);
    expect(canBookFlight({ ...q, status: "accepted", valid_until: "2026-01-01" }, today)).toBe(true);
    expect(canBookFlight({ ...q, status: "sent", valid_until: "2026-12-11" }, today)).toBe(false);
    expect(canBookFlight({ ...q, status: "withdrawn" }, today)).toBe(false);
    expect(canBookFlight({ ...q, status: "sent", flight_url: null }, today)).toBe(false);
  });
});

describe("free Starter tier", () => {
  it("counts the quotes left this month", async () => {
    const { quotesLeft } = await import("@/hooks/useAgentQuotes");
    expect(quotesLeft({ tier: "starter", quotes_used: 1, quote_limit: 3, link_limit: 3 })).toBe(2);
    expect(quotesLeft({ tier: "starter", quotes_used: 5, quote_limit: 3, link_limit: 3 })).toBe(0);
    expect(quotesLeft({ tier: "paid", quotes_used: 40, quote_limit: null, link_limit: 20 })).toBeNull();
  });
});

describe("draftFromQuote", () => {
  const q = {
    title: "T", details: "D", travel_start: "2027-01-01", travel_end: null, travellers: 2,
    total_price: 1500, valid_until: "2026-12-30", link_ids: ["a"],
    flight_url: "https://www.flysafair.co.za/book?x=1",
  };
  it("keeps the expiry when editing, or moves it to today once passed", () => {
    expect(draftFromQuote(q, "edit", "2026-12-17").validUntil).toBe("2026-12-30");
    expect(draftFromQuote({ ...q, valid_until: "2026-12-01" }, "edit", "2026-12-17").validUntil).toBe("2026-12-17");
  });
  it("starts a fresh validity period when copying", () => {
    const d = draftFromQuote(q, "copy", "2026-12-17");
    expect(d.validUntil).toBe("2026-12-31");
    expect(d.totalPrice).toBe("1500");
    expect(d.linkIds).toEqual(["a"]);
    expect(d.flightUrl).toBe("https://www.flysafair.co.za/book?x=1");
  });
});

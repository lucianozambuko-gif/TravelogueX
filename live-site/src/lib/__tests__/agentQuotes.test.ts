import { describe, expect, it } from "vitest";
import { addDays, canPayDeposit, draftToRow, feeFor, isExpired, statusInfo, validateQuote, type QuoteDraft } from "@/lib/agentQuotes";

const today = "2026-12-12";
const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({
  title: "Cape Town week",
  details: "Hotel and tours",
  travelStart: "2027-01-10",
  travelEnd: "2027-01-17",
  travellers: "2",
  totalPrice: "20000",
  deposit: "5000",
  validUntil: "2026-12-26",
  ...over,
});

describe("agent quotes", () => {
  it("accepts a sensible quote", () => {
    expect(validateQuote(draft(), today)).toBeNull();
  });

  it("rejects bad amounts and dates", () => {
    expect(validateQuote(draft({ deposit: "30000" }), today)).toMatch(/more than the total/);
    expect(validateQuote(draft({ deposit: "5" }), today)).toMatch(/at least/);
    expect(validateQuote(draft({ totalPrice: "" }), today)).toMatch(/total price/);
    expect(validateQuote(draft({ travelEnd: "2027-01-01" }), today)).toMatch(/end before/);
    expect(validateQuote(draft({ validUntil: "2026-12-11" }), today)).toMatch(/past/);
    expect(validateQuote(draft({ validUntil: addDays(today, 91) }), today)).toMatch(/90 days/);
    expect(validateQuote(draft({ validUntil: addDays(today, 90) }), today)).toBeNull();
    expect(validateQuote(draft({ travellers: "1.5" }), today)).toMatch(/whole number/);
    expect(validateQuote(draft({ title: "ab" }), today)).toMatch(/title/);
  });

  it("adds days across month ends", () => {
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
  });

  it("is open until the end of its last day", () => {
    expect(isExpired({ status: "sent", valid_until: today }, today)).toBe(false);
    expect(isExpired({ status: "sent", valid_until: "2026-12-11" }, today)).toBe(true);
    expect(canPayDeposit({ status: "sent", valid_until: today }, today)).toBe(true);
    expect(canPayDeposit({ status: "declined", valid_until: today }, today)).toBe(false);
    expect(isExpired({ status: "deposit_paid", valid_until: "2026-01-01" }, today)).toBe(false);
  });

  it("labels statuses for each side", () => {
    expect(statusInfo({ status: "sent", valid_until: today }, "traveller", today).label).toBe("Deposit due");
    expect(statusInfo({ status: "sent", valid_until: today }, "agent", today).label).toBe("Waiting for deposit");
    expect(statusInfo({ status: "sent", valid_until: "2026-12-01" }, "agent", today).label).toBe("Expired");
    expect(statusInfo({ status: "deposit_paid", valid_until: today }, "agent", today).tone).toBe("good");
  });

  it("works out the fee like the database", () => {
    expect(feeFor(3000, 5)).toEqual({ fee: 150, payout: 2850 });
    expect(feeFor(1000, 0)).toEqual({ fee: 0, payout: 1000 });
    expect(feeFor(999.99, 2.5)).toEqual({ fee: 25, payout: 974.99 });
  });

  it("turns a draft into a database row", () => {
    expect(draftToRow(draft({ travellers: "", travelStart: "", travelEnd: "" }))).toMatchObject({
      travellers: null, travel_start: null, travel_end: null, total_price: 20000, deposit_amount: 5000,
    });
  });
});

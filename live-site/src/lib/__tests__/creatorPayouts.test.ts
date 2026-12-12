import { describe, expect, it } from "vitest";
import {
  isValidSaId, isValidTaxNumber, monthLabel, payoutCsv, payoutDetailsProblem, recentMonths, sumZar,
  type PayoutDetailsInput,
} from "@/lib/creatorPayouts";
import {
  chooseFields, paymentActionsFrom, paymentsFrom, toCreatorAction,
} from "../../../supabase/functions/_shared/travelpayoutsStats";
import { isPaystackReference, matchBankCode, paystackSignature, sameString, toCents, transferOutcome } from "../../../supabase/functions/_shared/paystackPayouts";

const good: PayoutDetailsInput = {
  account_holder: "Cara Creator", bank_name: "Capitec", branch_code: "470010", account_number: "1234567890",
  account_type: "savings", id_type: "sa_id", id_number: "8001015009087", tax_number: "",
};

describe("bank details checks", () => {
  it("accepts a valid SA ID and rejects a wrong check digit", () => {
    expect(isValidSaId("8001015009087")).toBe(true);
    expect(isValidSaId("8001015009088")).toBe(false);
    expect(isValidSaId("800101500908")).toBe(false);
  });
  it("checks SARS tax reference numbers", () => {
    expect(isValidTaxNumber("0123456789")).toBe(true);
    expect(isValidTaxNumber("4123456789")).toBe(false);
  });
  it("explains the first problem in the form", () => {
    expect(payoutDetailsProblem(good)).toBeNull();
    expect(payoutDetailsProblem({ ...good, branch_code: "4700" })).toMatch(/6 digits/);
    expect(payoutDetailsProblem({ ...good, id_number: "8001015009088" })).toMatch(/ID number/);
    expect(payoutDetailsProblem({ ...good, id_type: "passport", id_number: "A1234567" })).toBeNull();
    expect(payoutDetailsProblem({ ...good, tax_number: "12" })).toMatch(/10 digits/);
  });
});

describe("bulk EFT file", () => {
  it("writes one row per payment with rand amounts and blocks formulas", () => {
    const csv = payoutCsv([
      { beneficiary: "=HYPERLINK(1)", bank_name: "FNB", branch_code: "250655", account_number: "62000000000", account_type: "cheque", amount: 297, reference: "TravelogueX Dec 26" },
      { beneficiary: "Lee, Sam", bank_name: "ABSA", branch_code: "632005", account_number: "4000000000", account_type: "savings", amount: 200.5, reference: "TravelogueX Dec 26" },
    ]);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("'=HYPERLINK(1)");
    expect(lines[1]).toContain("297.00");
    expect(lines[2]).toContain('"Lee, Sam"');
    expect(lines[2]).toContain("200.50");
  });
  it("adds rand to the cent", () => {
    expect(sumZar([0.1, 0.2, 297])).toBe(297.3);
  });
});

describe("months", () => {
  it("lists recent months newest first", () => {
    expect(recentMonths(3, new Date("2026-01-15T12:00:00Z"))).toEqual(["2026-01", "2025-12", "2025-11"]);
    expect(monthLabel("2026-12")).toBe("December 2026");
  });
});

describe("Travelpayouts rows for the creator ledger", () => {
  it("keeps every booking with an action id and a sub_id that could be ours", () => {
    expect(toCreatorAction({ action_id: 5, sub_id: "CARA", state: "paid", paid_profit_eur: "3.456", date: "2026-11-20" }))
      .toEqual({ action_id: "5", sub_id: "cara", state: "paid", price_eur: null, profit_eur: 3.46, booked_on: "2026-11-20", updated_at: null });
    expect(toCreatorAction({ action_id: "", sub_id: "cara" })).toBeNull();
    expect(toCreatorAction({ action_id: "1", sub_id: "bad sub!" })).toBeNull();
  });
  it("asks for the profit field only when the account offers it", () => {
    expect(chooseFields(null)).not.toContain("paid_profit_eur");
    expect(chooseFields(["action_id", "sub_id", "paid_profit_eur"])).toEqual(["action_id", "sub_id", "paid_profit_eur"]);
  });
  it("reads payouts and the bookings each covers", () => {
    expect(paymentsFrom([{ paid_at: "2021-04-20 13:34:42", payment_uuid: "4af0c247-df4c-4873-a6b6-7bbf91afa3b9", amount: "29.82", currency: "usd" }]))
      .toEqual([{ payment_uuid: "4af0c247-df4c-4873-a6b6-7bbf91afa3b9", paid_at: "2021-04-20", amount: 29.82, currency: "usd" }]);
    expect(paymentActionsFrom({ actions: [{ campaign_id: 100, action_id: "100:10080977893", finished_amount: "0.01" }], currency: "usd" }))
      .toEqual([{ action_id: "100:10080977893", amount: 0.01 }]);
  });
});

describe("Paystack adapter", () => {
  const banks = [{ name: "Capitec Bank", code: "470010" }, { name: "First National Bank", code: "250655" }, { name: "Absa Bank Limited", code: "632005" }];
  it("finds the bank by branch code, then by a single clear name match, else nothing", () => {
    expect(matchBankCode(banks, "470010", "whatever")).toBe("470010");
    expect(matchBankCode(banks, "000000", "ABSA")).toBe("632005");
    expect(matchBankCode(banks, "000000", "Mystery Bank")).toBeNull();
  });
  it("uses cents and item ids as references", () => {
    expect(toCents(297.3)).toBe(29730);
    expect(isPaystackReference("6f1c2a5e-1b2c-4d3e-8f90-123456789abc")).toBe(true);
    expect(isPaystackReference("short")).toBe(false);
  });
  it("signs webhooks with HMAC-SHA512 and maps outcomes", async () => {
    const sig = await paystackSignature("sk_test", '{"a":1}');
    expect(sig).toHaveLength(128);
    expect(sameString(sig, sig)).toBe(true);
    expect(sameString(sig, sig.replace(/.$/, "0") === sig ? sig.replace(/.$/, "1") : sig.replace(/.$/, "0"))).toBe(false);
    expect(transferOutcome("transfer.success")).toBe("paid");
    expect(transferOutcome("transfer.reversed")).toBe("failed");
    expect(transferOutcome("", "pending")).toBeNull();
  });
});

describe("per-booking record", () => {
  it("writes one line per booking with both euro estimates and rand amounts", async () => {
    const { ledgerCsv } = await import("@/lib/creatorPayouts");
    const csv = ledgerCsv([
      { booked_on: "2026-11-01", creator_name: "Cara", referral_code: "cara", partner: "klook", stage_label: "Pending until 05 Jan 2027",
        commission_eur: 20, share_pct: 30, creator_eur_estimate: 6, commission_zar: 400, creator_zar: 120, action_id: "555" },
    ]);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe("2026-11-01,Cara,cara,klook,Pending until 05 Jan 2027,20.00,30,6.00,400.00,120.00,555");
  });
});

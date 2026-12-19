import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPlan } from "@/lib/plans";

/** No payments, deposits or fees between members (18 Dec 2026). */
const read = (file: string) => readFileSync(resolve(__dirname, file), "utf-8");

describe("Travel Agent portal: no deposits or member fees", () => {
  it("the payment function refuses quote deposits and builds no deposit payment", () => {
    const src = read("../../../supabase/functions/payfast-payment/index.ts");
    expect(src).toContain("Quotes are not paid on TravelogueX");
    expect(src).not.toContain("agentQuotePayload");
    expect(src).not.toContain("agent_quote_for_payment");
  });

  it("the empty wallet no longer mentions paid consultations or a fee", () => {
    const src = read("../../components/dashboard/WalletTab.tsx");
    expect(src).not.toMatch(/paid consultation|2\.5%/);
    expect(src).toContain("No fee is taken");
  });

  it("Admin has no consultation fee setting", () => {
    const src = read("../../components/admin/AdminWithdrawalsSection.tsx");
    expect(src).not.toContain("consultation_fee_pct");
  });

  it("the Travel Agent plan lists WhatsApp enquiries", () => {
    expect(getPlan("agent").features.some((f) => f.startsWith("WhatsApp enquiries"))).toBe(true);
  });
});

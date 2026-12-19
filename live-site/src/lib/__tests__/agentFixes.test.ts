import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPlan } from "@/lib/plans";

/** No payments, deposits or fees between members (18 Dec 2026). */
const read = (file: string) => readFileSync(resolve(__dirname, file), "utf-8");

describe("Travel Agent portal: no deposits or member fees", () => {
  it("the payment functions have no deposit path at all", () => {
    for (const f of ["../../../supabase/functions/payfast-payment/index.ts", "../../../supabase/functions/payfast-itn/index.ts"]) {
      const src = read(f);
      expect(src).not.toMatch(/agent_deposit|agentDeposit|agent_quote|mark_agent_quote_paid/);
    }
    expect(read("../../../supabase/functions/payfast-payment/index.ts")).toContain("only takes payment for its own plans");
  });

  it("the site has no deposit statuses, fields or screens", () => {
    for (const f of [
      "../agentQuotes.ts",
      "../../hooks/useAgentQuotes.ts",
      "../../components/dashboard/QuotesTab.tsx",
      "../../components/admin/AdminAgentQuotesSection.tsx",
      "../../components/NotificationBell.tsx",
      "../../hooks/useNotifications.ts",
    ]) {
      expect(read(f)).not.toMatch(/deposit|refunded/i);
    }
  });

  it("the database keeps no deposit option on quotes", () => {
    const sql = read("../../../supabase/migrations/20261217090000_agent_quotes_only.sql");
    expect(sql).toContain("DROP FUNCTION IF EXISTS public.mark_agent_quote_paid");
    expect(sql).toContain("agent_quotes_no_deposit_chk");
    expect(sql).not.toMatch(/'sent', 'accepted', 'declined', 'withdrawn',\s*'deposit_paid'/);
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

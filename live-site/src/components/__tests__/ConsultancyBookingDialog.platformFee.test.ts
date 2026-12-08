import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPlatformFee, getPayout, PLATFORM_FEE_RATE } from "@/lib/consultancyPricing";

/**
 * Regression guard for the Consultant Wallet & Consultation Payment spec
 * (v1):
 *
 *   • Every consultancy session MUST carry a 2.5% transaction fee.
 *   • The fee value persisted on `consultancy_sessions.platform_fee` must
 *     come from `getPlatformFee()` — never a hardcoded literal.
 *   • The payout written to `payout_amount` must equal rate - fee
 *     (i.e. `getPayout()`).
 *
 * If a future edit drops the `platform_fee:` field, hardcodes it to zero,
 * or stops importing `getPlatformFee`, this test fails.
 */
describe("ConsultancyBookingDialog — 2.5% transaction fee persisted", () => {
  const source = readFileSync(
    resolve(__dirname, "../ConsultancyBookingDialog.tsx"),
    "utf-8",
  );

  // Strip line comments so explanatory comments don't trigger string checks.
  const codeOnly = source
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");

  it("imports getPlatformFee from the pricing module", () => {
    expect(codeOnly).toMatch(/getPlatformFee/);
    expect(codeOnly).toMatch(/from\s+["']@\/lib\/consultancyPricing["']/);
  });

  it("computes the fee from the rate (not a hardcoded literal)", () => {
    expect(codeOnly).toMatch(/getPlatformFee\(\s*rate\s*,/);
  });

  it("persists platform_fee on the insert payload", () => {
    expect(codeOnly).toMatch(/platform_fee\s*:\s*platformFee/);
  });

  it("persists the matching payout_amount", () => {
    expect(codeOnly).toMatch(/payout_amount\s*:\s*payout/);
  });

  it("inserts into consultancy_sessions (sanity check)", () => {
    expect(codeOnly).toMatch(/from\(["']consultancy_sessions["']\)/);
    expect(codeOnly).toMatch(/\.insert\(/);
  });

  it("pricing helpers honour the 2.5% spec", () => {
    expect(PLATFORM_FEE_RATE).toBe(0.025);
    expect(getPlatformFee(100, "EUR")).toBe(2.5);
    expect(getPayout(100, "EUR")).toBe(97.5);
  });
});

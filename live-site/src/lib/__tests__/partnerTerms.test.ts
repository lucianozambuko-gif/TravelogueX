import { describe, expect, it } from "vitest";
import {
  COBRAND_TERMS_VERSION, PARTNER_TERMS_VERSION, cobrandTermsSections, hasCurrentConsent, partnerTermsSections,
  termsSummaryLines,
} from "@/lib/partnerTerms";
import { BOOKING_SHARE_PCT, COBRANDING_BONUS_PCT, CREATOR_TIERS, MAX_SHARE_PCT, shareFor } from "@/lib/creatorProgram";

const payout = { minWithdrawal: 50, processingDays: 5, methods: ["eft", "paypal"] };
const undecided = { holdingPeriod: null, payoutSchedule: null, fullTermsUrl: null };

describe("partner terms summary", () => {
  it("covers what joining means, pay, privacy and leaving", () => {
    const titles = partnerTermsSections(payout, undecided).map((s) => s.title);
    expect(titles).toEqual([
      "What you do", "What TravelogueX does", "How your share works", "When and how you get paid",
      "What others can see, and what we keep", "Leaving",
    ]);
  });

  it("uses the same share range as the tiers", () => {
    const text = termsSummaryLines(partnerTermsSections(payout, undecided)).join("\n");
    expect(text).toContain(`${CREATOR_TIERS[0].basePct}% to ${CREATOR_TIERS[3].basePct}%`);
  });

  it("says partners get 80% of booking commission and TravelogueX keeps 20%", () => {
    expect(BOOKING_SHARE_PCT).toBe(80);
    const text = termsSummaryLines(partnerTermsSections(payout, undecided)).join("\n");
    expect(text).toContain("you get 80% of the commission");
    expect(text).toContain("TravelogueX keeps 20%");
  });

  it("does not promise payout timing that isn't decided", () => {
    const text = termsSummaryLines(partnerTermsSections(payout, undecided)).join("\n");
    expect(text).toContain("TravelogueX will confirm how long this takes");
    expect(text).toContain("bank transfer (EFT) or PayPal");
    expect(text).toMatch(/about 5 business days/);
  });

  it("uses decided values once they are filled in", () => {
    const text = termsSummaryLines(
      partnerTermsSections(payout, { holdingPeriod: "one month", payoutSchedule: "once a month", fullTermsUrl: null }),
    ).join("\n");
    expect(text).toContain("one month has passed after the trip date");
    expect(text).toContain("paid out once a month");
    expect(text).not.toContain("will confirm how long");
  });

  it("explains the co-branding bonus in percentage points", () => {
    const text = termsSummaryLines(cobrandTermsSections()).join("\n");
    expect(text).toContain(`${COBRANDING_BONUS_PCT} percentage points`);
    expect(text).toContain("turn co-branding off at any time");
    expect(text).toContain(`never more than ${MAX_SHARE_PCT}%`);
  });

  it("never lets a share go above 60%, co-branding included", () => {
    expect(MAX_SHARE_PCT).toBe(60);
    expect(shareFor(30, true)).toBe(35);
    expect(shareFor(50, true)).toBe(55);
    expect(shareFor(60, true)).toBe(60);
    expect(shareFor(60, false)).toBe(60);
    expect(Math.max(...CREATOR_TIERS.map((t) => shareFor(t.basePct, true)))).toBe(MAX_SHARE_PCT);
  });

  it("labels each recorded line with its section", () => {
    expect(termsSummaryLines([{ title: "A", points: ["one", "two"] }])).toEqual(["A: one", "A: two"]);
  });

  it("asks members who never agreed, or agreed to an older version, to agree again", () => {
    expect(hasCurrentConsent(null)).toBe(false);
    expect(hasCurrentConsent({ terms_version: null })).toBe(false);
    expect(hasCurrentConsent({ terms_version: "2000-01-01" })).toBe(false);
    expect(hasCurrentConsent({ terms_version: PARTNER_TERMS_VERSION })).toBe(true);
  });

  it("uses the payout rules TravelogueX decided", () => {
    const text = termsSummaryLines(partnerTermsSections(payout)).join("\n");
    expect(text).toContain("one month has passed");
    expect(text).toContain("paid out once a month");
    expect(text).not.toContain("will confirm");
  });

  it("keeps versions in step with the migration", () => {
    expect(PARTNER_TERMS_VERSION).toBe("2026-12-28");
    expect(COBRAND_TERMS_VERSION).toBe("2026-12-28");
  });
});

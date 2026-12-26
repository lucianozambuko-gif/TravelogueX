import { describe, expect, it } from "vitest";
import {
  customMechanismsSchema,
  establishedMechanisms,
  maxOtherMechanisms,
  scoreMechanism,
} from "@/companion/lib/partnerships/mechanisms";

const scores = {
  authority: 4,
  transparency: 4,
  benefits: 4,
  inclusion: 4,
  culture: 4,
  environment: 4,
};
const own = (i: number) => ({
  name: `Own mechanism ${i}`,
  explanation: "A member-written explanation of how it works.",
  principles: ["P5"],
  scores,
});

describe("partnership mechanisms", () => {
  it("explains and GCBTAS-scores every listed mechanism", () => {
    expect(establishedMechanisms.length).toBeGreaterThanOrEqual(15);
    for (const item of establishedMechanisms) {
      expect(item.explanation.length).toBeGreaterThan(20);
      expect(scoreMechanism(item.scores).score).toBeGreaterThan(0);
    }
  });

  it("allows up to 10 member-defined mechanisms, each with an explanation", () => {
    expect(maxOtherMechanisms).toBe(10);
    expect(
      customMechanismsSchema.safeParse(Array.from({ length: 10 }, (_, i) => own(i))).success,
    ).toBe(true);
    expect(
      customMechanismsSchema.safeParse(Array.from({ length: 11 }, (_, i) => own(i))).success,
    ).toBe(false);
    expect(customMechanismsSchema.safeParse([{ ...own(1), explanation: "" }]).success).toBe(false);
  });

  it("scores member mechanisms on the same GCBTAS scale and flags weak community authority", () => {
    expect(scoreMechanism(scores).score).toBe(80);
    expect(scoreMechanism({ ...scores, authority: 2 }).authorityFlag).toBe(true);
  });
});

describe("GCBTAS alignment of mechanisms", () => {
  it("links every listed mechanism to named GCBTAS principles or standards", async () => {
    const { gcbtasTitle } = await import("@/companion/lib/partnerships/mechanisms");
    for (const item of establishedMechanisms) {
      expect(item.gcbtas.length).toBeGreaterThanOrEqual(3);
      for (const code of item.gcbtas) expect(gcbtasTitle(code)).not.toBe(code);
    }
  });

  it("requires member-defined mechanisms to name at least one GCBTAS principle", () => {
    expect(customMechanismsSchema.safeParse([{ ...own(1), principles: [] }]).success).toBe(false);
    expect(customMechanismsSchema.safeParse([{ ...own(1), principles: ["P5"] }]).success).toBe(
      true,
    );
  });
});

describe("company recognition through partnership mechanisms", () => {
  const all = (n: number) => ({
    authority: n,
    transparency: n,
    benefits: n,
    inclusion: n,
    culture: n,
    environment: n,
  });
  it("averages practice scores across every mechanism the company uses", async () => {
    const { calculatePartnerMechanismAssessment } = await import("@/companion/lib/partnerships/mechanisms");
    const result = calculatePartnerMechanismAssessment([
      { name: "Market access", scores: all(4) },
      { name: "Supplier partnerships", scores: all(5) },
    ]);
    expect(result.overallPercent).toBe(90);
    expect(result.level).toBe("Leading CBT Partner");
  });
  it("blocks recognition when any mechanism scores community authority below 3", async () => {
    const { calculatePartnerMechanismAssessment } = await import("@/companion/lib/partnerships/mechanisms");
    const result = calculatePartnerMechanismAssessment([
      { name: "Market access", scores: all(5) },
      { name: "Customer referrals", scores: { ...all(5), authority: 2 } },
    ]);
    expect(result.eligible).toBe(false);
    expect(result.authorityGaps).toEqual(["Customer referrals"]);
  });
  it("accepts listed mechanisms and up to 10 explained own mechanisms linked to GCBTAS principles", async () => {
    const { partnerCertificationSchema } = await import("@/companion/lib/partnerships/mechanisms");
    const base = {
      organisation_id: "00000000-0000-4000-8000-000000000000",
      evidence_notes: "Signed agreements and payment records.",
    };
    const own = (i: number) => ({
      custom: true,
      name: `Own ${i}`,
      explanation: "Company-written explanation of the mechanism.",
      principles: ["P5"],
      scores: all(4),
    });
    expect(
      partnerCertificationSchema.safeParse({
        ...base,
        mechanisms: [{ custom: false, name: "Market access", scores: all(4) }, own(1)],
      }).success,
    ).toBe(true);
    expect(
      partnerCertificationSchema.safeParse({
        ...base,
        mechanisms: Array.from({ length: 11 }, (_, i) => own(i)),
      }).success,
    ).toBe(false);
    expect(
      partnerCertificationSchema.safeParse({ ...base, mechanisms: [{ ...own(1), principles: [] }] })
        .success,
    ).toBe(false);
    expect(partnerCertificationSchema.safeParse({ ...base, mechanisms: [] }).success).toBe(false);
  });
});

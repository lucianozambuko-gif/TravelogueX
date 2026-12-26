import { describe, expect, it } from "vitest";
import {
  calculateCbtAssessment,
  calculatePartnerAssessment,
  summarisePartnership,
} from "@/companion/lib/partnerships/assessment";
import {
  classificationStandards,
  corePrinciples,
  ratingDimensions,
} from "@/companion/lib/partnerships/gcbtas";

const scores = (ids: string[], value: number) => Object.fromEntries(ids.map((id) => [id, value]));
const classification = (value: number) =>
  scores(
    classificationStandards.map((item) => item.id),
    value,
  );
const rating = (value: number) =>
  scores(
    ratingDimensions.map((item) => item.id),
    value,
  );
const principles = (value: number) =>
  scores(
    corePrinciples.map((item) => item.code),
    value,
  );

describe("GCBTAS and partnership assessment rules", () => {
  it("calculates the provisional 70:30 formula and Strong CBT level", () => {
    const result = calculateCbtAssessment(classification(4), rating(4), principles(4));
    expect(result).toMatchObject({
      classificationPercent: 80,
      ratingPercent: 80,
      overallPercent: 80,
      level: "Strong CBT",
      eligible: true,
    });
  });
  it("applies different weights to classification and rating", () => {
    const result = calculateCbtAssessment(classification(5), rating(3), principles(4));
    expect(result.classificationPercent).toBe(100);
    expect(result.ratingPercent).toBe(60);
    expect(result.overallPercent).toBe(88);
    expect(result.level).toBe("Advanced CBT");
  });
  it("blocks certification when any critical principle is below 3", () => {
    const result = calculateCbtAssessment(classification(5), rating(5), {
      ...principles(5),
      P1: 2,
    });
    expect(result.overallPercent).toBe(100);
    expect(result.criticalFailures).toEqual(["P1"]);
    expect(result.eligible).toBe(false);
    expect(result.level).toBe("Not eligible");
  });
  it("requires at least 50 percent in each component", () => {
    const result = calculateCbtAssessment(classification(2), rating(5), principles(5));
    expect(result.overallPercent).toBe(58);
    expect(result.eligible).toBe(false);
  });
  it("averages both participants and gives a short reason", () => {
    const first = {
      authority: 5,
      transparency: 5,
      benefits: 5,
      inclusion: 5,
      culture: 5,
      environment: 5,
    };
    const second = {
      authority: 3,
      transparency: 3,
      benefits: 3,
      inclusion: 3,
      culture: 3,
      environment: 3,
    };
    const result = summarisePartnership([
      { assessor_id: "one", scores: first, reason: "Strong documented consent." },
      { assessor_id: "two", scores: second, reason: "Benefits need review." },
    ]);
    expect(result?.score).toBe(80);
    expect(result?.complete).toBe(true);
    expect(result?.reason).toContain("Both participants assessed");
  });
  it("flags low community authority even when the total is high", () => {
    const result = calculatePartnerAssessment({
      authority: 2,
      transparency: 5,
      benefits: 5,
      inclusion: 5,
      culture: 5,
      environment: 5,
    });
    expect(result.overallPercent).toBe(90);
    expect(result.eligible).toBe(false);
  });
});

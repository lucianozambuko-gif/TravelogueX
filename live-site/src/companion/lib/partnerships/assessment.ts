import { z } from "zod";
import {
  certificationLevels,
  classificationStandards,
  corePrinciples,
  ratingDimensions,
} from "@/companion/lib/partnerships/gcbtas";

const score = z.number().int().min(1).max(5);
const scoreMap = z.record(z.string(), score);

export const partnershipDimensions = [
  {
    key: "authority",
    title: "Community authority & consent",
    principles: "P2 · P10 · P25",
    description:
      "The community retains decision-making authority and gives free, prior and informed consent.",
  },
  {
    key: "transparency",
    title: "Transparent terms & accountability",
    principles: "P3 · P7",
    description: "Responsibilities, finances, reporting and changes are clear and accessible.",
  },
  {
    key: "benefits",
    title: "Equitable benefits & local retention",
    principles: "P5 · P18",
    description: "Value and benefits are shared fairly and retained locally.",
  },
  {
    key: "inclusion",
    title: "Inclusive participation & fair employment",
    principles: "P9 · P20",
    description: "Participation, employment and advancement are inclusive and fair.",
  },
  {
    key: "culture",
    title: "Cultural authority & protection",
    principles: "P13 · P14",
    description: "The community controls representation and protects sacred or sensitive culture.",
  },
  {
    key: "environment",
    title: "Environment & long-term wellbeing",
    principles: "P15 · P17 · CS12",
    description: "The partnership protects resources and supports community wellbeing over time.",
  },
] as const;

export type PartnershipScores = Record<(typeof partnershipDimensions)[number]["key"], number>;
export const partnershipScoresSchema = z.object(
  Object.fromEntries(partnershipDimensions.map((item) => [item.key, score])),
);
export const partnershipAssessmentSchema = z.object({
  agreement_id: z.string().uuid(),
  scores: partnershipScoresSchema,
  reason: z.string().trim().min(10, "Explain the assessment in at least 10 characters").max(500),
});
export const certificationInputSchema = z.object({
  organisation_id: z.string().uuid(),
  track: z.enum(["cbt", "partner"]),
  classification_scores: scoreMap,
  rating_scores: scoreMap,
  principle_scores: scoreMap,
  partner_scores: scoreMap,
  evidence_notes: z.string().trim().min(20, "Describe the supporting evidence").max(6000),
});
export const certificationReviewSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["certified", "rejected"]),
  notes: z.string().trim().min(10, "Record evidence-based review notes").max(4000),
  validity_years: z.number().int().min(1).max(3),
});

export function calculateCbtAssessment(
  classification: Record<string, number>,
  rating: Record<string, number>,
  principles: Record<string, number>,
) {
  const average = (ids: string[], scores: Record<string, number>) =>
    (ids.reduce((sum, id) => sum + (scores[id] ?? 0), 0) / ids.length) * 20;
  const classificationPercent =
    Math.round(
      average(
        classificationStandards.map((item) => item.id),
        classification,
      ) * 100,
    ) / 100;
  const ratingPercent =
    Math.round(
      average(
        ratingDimensions.map((item) => item.id),
        rating,
      ) * 100,
    ) / 100;
  const overallPercent =
    Math.round((classificationPercent * 0.7 + ratingPercent * 0.3) * 100) / 100;
  const criticalFailures = corePrinciples
    .filter(
      (principle) => principle.priority === "Critical" && (principles[principle.code] ?? 0) < 3,
    )
    .map((principle) => principle.code);
  const eligible =
    classificationPercent >= 50 &&
    ratingPercent >= 50 &&
    overallPercent >= 50 &&
    criticalFailures.length === 0;
  const level = eligible
    ? (certificationLevels.find((item, index) => {
        const upper = [60, 75, 85, 95, 100][index] ?? 100;
        return overallPercent <= upper;
      })?.level ?? "Not eligible")
    : "Not eligible";
  return {
    classificationPercent,
    ratingPercent,
    overallPercent,
    criticalFailures,
    eligible,
    level,
  };
}

export function calculatePartnerAssessment(scores: Record<string, number>) {
  const values = partnershipDimensions.map((item) => scores[item.key] ?? 0);
  const overallPercent =
    Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 20 * 100) / 100;
  const eligible = overallPercent >= 50 && (scores["authority"] ?? 0) >= 3;
  const level = !eligible
    ? "Not eligible"
    : overallPercent < 75
      ? "Developing CBT Partner"
      : overallPercent < 90
        ? "Strong CBT Partner"
        : "Leading CBT Partner";
  return { overallPercent, eligible, level };
}

export type PartnershipAssessment = {
  assessor_id: string;
  scores: PartnershipScores;
  reason: string;
};
export function summarisePartnership(assessments: PartnershipAssessment[]) {
  if (!assessments.length) return null;
  const dimensions = partnershipDimensions.map((dimension) => ({
    ...dimension,
    value:
      assessments.reduce((sum, assessment) => sum + assessment.scores[dimension.key], 0) /
      assessments.length,
  }));
  const score = Math.round(
    (dimensions.reduce((sum, dimension) => sum + dimension.value, 0) / dimensions.length) * 20,
  );
  const strongest = dimensions.reduce(
    (best, current) => (current.value > best.value ? current : best),
    dimensions[0]!,
  );
  const priority = dimensions.reduce(
    (best, current) => (current.value < best.value ? current : best),
    dimensions[0]!,
  );
  const critical = dimensions.find((dimension) => dimension.key === "authority")!.value < 3;
  const label = critical
    ? "Critical authority issue"
    : score >= 80
      ? "Strong fairness & CBT fit"
      : score >= 60
        ? "Developing fairness & CBT fit"
        : "Priority improvements needed";
  const reason = `${assessments.length === 2 ? "Both participants assessed" : "One participant assessed"}: strongest in ${strongest.title.toLowerCase()}; priority is ${priority.title.toLowerCase()}.${critical ? " Community authority below 3/5 requires attention regardless of the total." : ""}`;
  return { score, label, reason, dimensions, complete: assessments.length === 2 };
}

export const gcbtasSourceNote =
  "Weighting and thresholds are provisional and subject to pilot testing.";

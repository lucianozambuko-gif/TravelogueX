import { z } from "zod";
import { partnershipDimensions, type PartnershipScores } from "@/companion/lib/partnerships/assessment";
import {
  classificationStandards,
  corePrinciples,
  ratingDimensions,
} from "@/companion/lib/partnerships/gcbtas";

/**
 * Partnership mechanisms with plain-language explanations and an indicative
 * GCBTAS evaluation (six partnership dimensions, 1–5). Scores rate the
 * mechanism type's typical fit with CBT goals, not any specific partnership.
 */
export type MechanismEvaluation = {
  name: string;
  /** GCBTAS principle (P), classification standard (CS) and rating dimension (RD) codes the mechanism must satisfy. */
  gcbtas: string[];
  explanation: string;
  scores: PartnershipScores;
  safeguard: string;
};

const s = (
  authority: number,
  transparency: number,
  benefits: number,
  inclusion: number,
  culture: number,
  environment: number,
): PartnershipScores => ({ authority, transparency, benefits, inclusion, culture, environment });

export const establishedMechanisms: MechanismEvaluation[] = [
  {
    name: "Business twinning",
    gcbtas: ["P24", "P22", "P2", "CS06"],
    explanation:
      "A long-term pairing of a CBT enterprise and a company that exchange know-how, visits and peer support as equals.",
    scores: s(4, 4, 3, 4, 4, 3),
    safeguard: "Agree that learning flows both ways and the community sets its own goals.",
  },
  {
    name: "Market access",
    gcbtas: ["P18", "P19", "P2", "RD17", "RD31"],
    explanation:
      "The company brings the CBT enterprise to new customers or channels, such as its sales networks or trade fairs.",
    scores: s(3, 3, 4, 3, 3, 3),
    safeguard: "Keep pricing, volumes and visitor limits under community control.",
  },
  {
    name: "Supplier partnerships",
    gcbtas: ["P5", "P8", "P18", "RD35", "RD48"],
    explanation:
      "The CBT enterprise supplies goods or services (food, crafts, guiding) to the company on agreed terms.",
    scores: s(3, 4, 4, 4, 3, 3),
    safeguard: "Use fair, on-time payment terms and avoid single-buyer dependency.",
  },
  {
    name: "Experience distribution",
    gcbtas: ["P12", "P13", "P19", "RD31", "RD34"],
    explanation:
      "The company lists and sells community-designed experiences through its own products or platforms.",
    scores: s(3, 3, 3, 3, 3, 3),
    safeguard: "Cap commissions, keep cultural content community-approved and nonexclusive.",
  },
  {
    name: "Business development",
    gcbtas: ["P24", "P3", "CS20", "CS21"],
    explanation:
      "Coaching, planning or mentoring that strengthens the CBT enterprise's management, finance or product.",
    scores: s(4, 4, 4, 4, 3, 3),
    safeguard: "Build lasting local capacity rather than ongoing dependence on advisers.",
  },
  {
    name: "Technology access",
    gcbtas: ["P7", "P19", "P2", "RD08"],
    explanation:
      "Sharing booking, payment, marketing or management tools, often at reduced or no cost.",
    scores: s(3, 4, 3, 3, 3, 4),
    safeguard: "Ensure the community owns its data and can leave without losing customers.",
  },
  {
    name: "Visibility partnerships",
    gcbtas: ["P13", "P14", "RD34", "RD39", "CS13"],
    explanation:
      "Joint promotion, storytelling or media coverage that raises the CBT enterprise's profile.",
    scores: s(3, 3, 3, 3, 3, 3),
    safeguard: "Community approves every image and story; no faces without consent.",
  },
  {
    name: "Employment & skills",
    gcbtas: ["P20", "P9", "P24", "CS10", "CS11"],
    explanation:
      "Training, internships or jobs for community members, with clear routes to advancement.",
    scores: s(3, 4, 4, 5, 3, 3),
    safeguard: "Pay fair wages and open senior roles to community members.",
  },
  {
    name: "Shared resources",
    gcbtas: ["P6", "P15", "P16", "CS15"],
    explanation:
      "Sharing vehicles, equipment, venues or staff time to cut costs for both partners.",
    scores: s(4, 4, 4, 3, 3, 4),
    safeguard: "Write down access rules, maintenance and who carries which costs.",
  },
  {
    name: "Investment & development",
    gcbtas: ["P1", "P4", "P10", "CS01", "CS18"],
    explanation:
      "Finance, co-investment or infrastructure support for new or improved community facilities.",
    scores: s(2, 3, 4, 3, 3, 3),
    safeguard: "Protect community ownership and land rights; avoid equity that shifts control.",
  },
  {
    name: "Customer referrals",
    gcbtas: ["P7", "P18", "RD32"],
    explanation:
      "Partners send suitable guests or clients to each other, with or without referral fees.",
    scores: s(4, 3, 3, 3, 3, 3),
    safeguard: "Be open about any referral fees and keep them modest.",
  },
  {
    name: "Joint product development",
    gcbtas: ["P5", "P10", "P12", "P13", "RD29"],
    explanation:
      "Co-designing new tours, stays or products where both partners contribute and share returns.",
    scores: s(4, 4, 4, 4, 4, 4),
    safeguard: "Community keeps final say over content and its intellectual property.",
  },
  {
    name: "Procurement commitments",
    gcbtas: ["P8", "P18", "P19", "RD13", "RD48"],
    explanation:
      "The company commits to buying a share of goods or services from local and community suppliers.",
    scores: s(3, 4, 5, 4, 3, 4),
    safeguard: "Set realistic volumes and payment schedules the community can rely on.",
  },
  {
    name: "Partnership exchange",
    gcbtas: ["P10", "P25", "CS04"],
    explanation:
      "An open offer or need that invites proposals, so partners can shape the right arrangement together.",
    scores: s(4, 3, 3, 3, 3, 3),
    safeguard: "Move to written terms before any commitment or exclusivity.",
  },
  {
    name: "Multi-company collaboration",
    gcbtas: ["P2", "P6", "P11", "CS03", "CS12"],
    explanation:
      "Several companies and CBT enterprises working together on a route, destination or shared programme.",
    scores: s(3, 3, 4, 4, 3, 4),
    safeguard: "Give community partners an equal voice in shared decisions.",
  },
];

export const mechanisms = establishedMechanisms.map((item) => item.name);

/** Conditions every mechanism must meet under GCBTAS, listed or member-defined. */
export const universalMechanismRequirements = [
  "Voluntary and nonexclusive by default; the community can say no or leave (P2, P10).",
  "Free, prior and informed community consent before commitment (P10).",
  "Written, transparent responsibilities and finances (P7, P25, CS04).",
  "Benefits shared fairly and retained locally where possible (P5, P18).",
];

const gcbtasTitles = new Map<string, string>([
  ...corePrinciples.map((item) => [item.code, item.title] as [string, string]),
  ...classificationStandards.map((item) => [item.id, item.title] as [string, string]),
  ...ratingDimensions.map((item) => [item.id, item.title] as [string, string]),
]);
export function gcbtasTitle(code: string) {
  return gcbtasTitles.get(code) ?? code;
}
export const gcbtasPrincipleOptions = corePrinciples.map((item) => ({
  code: item.code,
  title: item.title,
}));
export const maxOtherMechanisms = 10;

/** Score out of 100 and label; community authority below 3/5 is always flagged. */
export function scoreMechanism(scores: PartnershipScores) {
  const values = partnershipDimensions.map((dimension) => scores[dimension.key] ?? 0);
  const score = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 20);
  const authorityFlag = (scores.authority ?? 0) < 3;
  const label = authorityFlag
    ? "Needs community-authority safeguards"
    : score >= 80
      ? "Strong GCBTAS fit"
      : score >= 60
        ? "Good GCBTAS fit"
        : "Weak GCBTAS fit";
  return { score, label, authorityFlag };
}

export function findMechanism(name: string) {
  return establishedMechanisms.find((item) => item.name === name);
}

const dimensionScore = z.coerce.number().int().min(1, "Score every GCBTAS dimension").max(5);
export const customMechanismSchema = z.object({
  name: z.string().trim().min(3, "Name each other mechanism").max(80),
  explanation: z
    .string()
    .trim()
    .min(20, "Explain each other mechanism in at least 20 characters")
    .max(600),
  principles: z
    .array(z.string().regex(/^P([1-9]|1\d|2[0-5])$/))
    .min(1, "Link each other mechanism to at least one GCBTAS principle")
    .max(25),
  scores: z.object(
    Object.fromEntries(
      partnershipDimensions.map((dimension) => [dimension.key, dimensionScore]),
    ) as Record<keyof PartnershipScores, typeof dimensionScore>,
  ),
});
export type CustomMechanism = z.infer<typeof customMechanismSchema>;
export const customMechanismsSchema = z
  .array(customMechanismSchema)
  .min(1, "Add at least one other mechanism")
  .max(maxOtherMechanisms, `Add up to ${maxOtherMechanisms} other mechanisms`)
  .refine(
    (items) => new Set(items.map((item) => item.name.toLowerCase())).size === items.length,
    "Each other mechanism needs a different name",
  )
  .refine(
    (items) => items.every((item) => !findMechanism(item.name)),
    "Choose listed mechanisms from the list instead of re-adding them",
  );

/** Read stored custom mechanisms defensively (public data). */
export function parseStoredMechanisms(value: unknown): CustomMechanism[] {
  const stored = customMechanismSchema.extend({
    principles: z.array(z.string()).max(25).default([]),
  });
  const parsed = z.array(stored).max(maxOtherMechanisms).safeParse(value);
  return parsed.success ? parsed.data : [];
}

/* ---------- Private-company CBT Partner recognition, assessed per partnership mechanism ---------- */

const practiceScores = z.object(
  Object.fromEntries(
    partnershipDimensions.map((dimension) => [
      dimension.key,
      z.number().int().min(1, "Score every GCBTAS dimension").max(5),
    ]),
  ) as Record<keyof PartnershipScores, z.ZodNumber>,
);
export const partnerMechanismSchema = z.discriminatedUnion("custom", [
  z.object({
    custom: z.literal(false),
    name: z.string().refine((name) => Boolean(findMechanism(name)), "Choose a listed mechanism"),
    scores: practiceScores,
  }),
  z.object({
    custom: z.literal(true),
    name: customMechanismSchema.shape.name,
    explanation: customMechanismSchema.shape.explanation,
    principles: customMechanismSchema.shape.principles,
    scores: practiceScores,
  }),
]);
export type PartnerMechanism = z.infer<typeof partnerMechanismSchema>;
export const partnerCertificationSchema = z.object({
  organisation_id: z.string().uuid(),
  mechanisms: z
    .array(partnerMechanismSchema)
    .min(1, "Select at least one partnership mechanism your company practises")
    .max(establishedMechanisms.length + maxOtherMechanisms)
    .refine(
      (items) => items.filter((item) => item.custom).length <= maxOtherMechanisms,
      `Add up to ${maxOtherMechanisms} other mechanisms`,
    )
    .refine(
      (items) => new Set(items.map((item) => item.name.trim().toLowerCase())).size === items.length,
      "Each mechanism needs a different name",
    )
    .refine(
      (items) => items.filter((item) => item.custom).every((item) => !findMechanism(item.name)),
      "Choose listed mechanisms from the list instead of re-adding them",
    ),
  evidence_notes: z.string().trim().min(20, "Describe the supporting evidence").max(6000),
});

/**
 * Company recognition score: the average of the company's practice scores across every mechanism it uses
 * (six GCBTAS dimensions each). Any mechanism with community authority below 3/5 blocks recognition.
 * Mirrors public.submit_partner_mechanism_certification.
 */
export function calculatePartnerMechanismAssessment(
  mechanisms: { name: string; scores: PartnershipScores }[],
) {
  if (!mechanisms.length)
    return {
      overallPercent: 0,
      eligible: false,
      level: "Not eligible",
      authorityGaps: [] as string[],
      perMechanism: [] as { name: string; score: number }[],
    };
  const values = mechanisms.flatMap((item) =>
    partnershipDimensions.map((dimension) => item.scores[dimension.key] ?? 0),
  );
  const overallPercent =
    Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 20 * 100) / 100;
  const authorityGaps = mechanisms
    .filter((item) => (item.scores.authority ?? 0) < 3)
    .map((item) => item.name);
  const eligible = overallPercent >= 50 && authorityGaps.length === 0;
  const level = !eligible
    ? "Not eligible"
    : overallPercent < 75
      ? "Developing CBT Partner"
      : overallPercent < 90
        ? "Strong CBT Partner"
        : "Leading CBT Partner";
  return {
    overallPercent,
    eligible,
    level,
    authorityGaps,
    perMechanism: mechanisms.map((item) => ({
      name: item.name,
      score: scoreMechanism(item.scores).score,
    })),
  };
}

/** Read stored company mechanism assessments defensively. */
export function parseStoredPartnerMechanisms(value: unknown): PartnerMechanism[] {
  const parsed = z.array(partnerMechanismSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

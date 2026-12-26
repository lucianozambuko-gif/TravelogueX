import { z } from "zod";

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} is too long`);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a complete http:// or https:// address");

export const eventTypes = [
  "Festival",
  "Cultural event",
  "Food event",
  "Webinar",
  "Conference",
  "Workshop",
  "Exhibition",
  "Online discussion",
  "Community open day",
  "Market & craft fair",
  "Music & dance performance",
  "Heritage day or commemoration",
  "Harvest or agricultural event",
  "Guided walk or tour",
  "Nature & conservation activity",
  "Birding or wildlife event",
  "Clean-up or restoration day",
  "Sports & outdoor event",
  "Training course",
  "Masterclass",
  "Seminar",
  "Panel discussion",
  "Networking event",
  "Trade show",
  "Buyer–supplier meeting",
  "Partnership forum",
  "Study tour or familiarisation trip",
  "Product launch",
  "Awards ceremony",
  "Research symposium",
  "Policy dialogue",
  "Storytelling evening",
  "Film screening",
  "Language & culture exchange",
  "Youth programme",
  "Women in tourism event",
  "Fundraising for a public cause",
  "Other event",
] as const;

export const postKinds = [
  { value: "story", label: "Story or experience" },
  { value: "discussion", label: "Discussion" },
  { value: "question", label: "Question" },
  { value: "best_practice", label: "Best practice" },
  { value: "lesson_learned", label: "Lesson learned" },
  { value: "case_study", label: "Case study" },
  { value: "partnership_update", label: "Partnership update" },
  { value: "news", label: "News & announcement" },
  { value: "resource", label: "Resource or guide" },
  { value: "research", label: "Research & insight" },
  { value: "policy", label: "Policy & advocacy" },
  { value: "opinion", label: "Opinion" },
] as const;
export const postKindValues = [
  "story",
  "discussion",
  "question",
  "best_practice",
  "lesson_learned",
  "case_study",
  "partnership_update",
  "news",
  "resource",
  "research",
  "policy",
  "opinion",
] as const;

export const postSchema = z.object({
  kind: z.enum(postKindValues),
  title: text("Title", 5, 160),
  body: text("Contribution", 20, 4000),
  country: z.string().trim().max(100),
  location: z.string().trim().max(160).default(""),
  organisation_id: z.string().uuid().optional(),
});
export const commentSchema = z.object({
  post_id: z.string().uuid(),
  body: text("Comment", 2, 1200),
});
export const reactionSchema = z.object({
  post_id: z.string().uuid(),
  reaction: z.enum(["appreciate", "inspired", "useful"]),
});
export const eventSchema = z
  .object({
    title: text("Event title", 5, 160),
    description: text("Event description", 20, 3000),
    event_type: z.enum(eventTypes),
    country: z.string().trim().max(100),
    location: z.string().trim().max(160),
    venue: z.string().trim().max(160).default(""),
    online: z.boolean(),
    starts_at: z.string().datetime(),
    ends_at: z.string().datetime().or(z.literal("")),
    external_url: optionalUrl,
  })
  .superRefine((value, context) => {
    if (!value.online && (!value.country || !value.location)) {
      context.addIssue({
        code: "custom",
        message: "Country and location are required for in-person events",
        path: ["location"],
      });
    }
    if (value.ends_at && Date.parse(value.ends_at) < Date.parse(value.starts_at)) {
      context.addIssue({
        code: "custom",
        message: "The end must be after the start",
        path: ["ends_at"],
      });
    }
  });
export const eventInterestSchema = z.object({
  event_id: z.string().uuid(),
  status: z.enum(["interested", "attended"]),
});
export const followSchema = z.object({ organisation_id: z.string().uuid(), follow: z.boolean() });
export const learningSchema = z.object({ module_slug: z.string().trim().min(2).max(100) });
export const newsletterSchema = z.object({
  frequency: z.enum(["never", "monthly", "weekly"]),
  topics: z.array(z.string().trim().min(1).max(100)).max(20),
});
export const interestResponseSchema = z.object({
  opportunity_id: z.string().uuid(),
  counterpart_id: z.string().uuid(),
  status: z.enum(["accepted", "declined"]),
});
export const agreementSchema = z
  .object({
    id: z.string().uuid(),
    responsibilities: text("Responsibilities", 20, 5000),
    financial_arrangements: text("Financial arrangements", 10, 3000),
    starts_on: z.string().date().or(z.literal("")),
    ends_on: z.string().date().or(z.literal("")),
  })
  .refine((value) => !value.starts_on || !value.ends_on || value.ends_on >= value.starts_on, {
    message: "End date must not be before the start date",
    path: ["ends_on"],
  });
export const agreementIdSchema = z.object({ id: z.string().uuid() });
export const disputeSchema = z.object({
  agreement_id: z.string().uuid(),
  subject: text("Subject", 5, 160),
  description: text("Dispute details", 20, 4000),
});
export const moderationSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected"]),
});
export const verificationSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["registered", "pending", "verified", "rejected"]),
  notes: z.string().trim().max(2000),
});
export const disputeResolutionSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "reviewing", "resolved", "closed"]),
  notes: z.string().trim().max(3000),
});
export const membershipPlanBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens")
    .max(60),
  name: text("Plan name", 2, 100),
  audience: z.enum(["individual", "cbt", "company"]),
  price_cents: z.number().int().min(0).max(1000000),
  features: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
  active: z.boolean(),
});
export const membershipPlanSchema = membershipPlanBaseSchema.refine(
  (plan) => plan.audience !== "cbt" || plan.price_cents === 0,
  {
    message: "CBT enterprise plans must always be free",
    path: ["price_cents"],
  },
);

export const learningModules = [
  {
    slug: "cbt-foundations",
    title: "Community-based tourism foundations",
    category: "CBT essentials",
    minutes: 8,
    summary: "Understand community ownership, participation, decision-making and benefit sharing.",
    lessons: [
      "Community-based tourism is defined by meaningful community control, not by a rural setting or a tourism label alone.",
      "Ask who owns the enterprise, who makes decisions and how benefits reach community members. Different communities use different governance structures.",
      "Responsible discovery means respecting local boundaries and learning from public information without treating communities as products.",
    ],
  },
  {
    slug: "fair-partnerships",
    title: "Designing fair commercial partnerships",
    category: "Partnerships",
    minutes: 10,
    summary:
      "Document responsibilities, transparent finances, nonexclusivity and a practical way to leave.",
    lessons: [
      "A fair agreement records what each party contributes, what each receives and which costs or commissions apply.",
      "Nonexclusivity is the default. Any proposed restriction needs a clear purpose, duration and freely given consent.",
      "Community ownership and autonomy remain with the community. Either party should be able to raise a dispute or terminate an active agreement.",
    ],
  },
  {
    slug: "responsible-discovery",
    title: "Responsible discovery and participation",
    category: "For individual members",
    minutes: 6,
    summary: "Save, follow and participate without confusing engagement with financial impact.",
    lessons: [
      "Saving a profile or following an initiative helps you organise your own discovery; it does not generate income by itself.",
      "Use public contact channels and external organiser links thoughtfully. TravelogueX Partnerships does not sell accommodation, transport or travel bookings.",
      "Event interest and digital badges record your platform participation, not an official travel history or certification.",
    ],
  },
  {
    slug: "evidence-and-verification",
    title: "Evidence, verification and recognition",
    category: "Trust & safety",
    minutes: 7,
    summary:
      "Distinguish registration, declared partnerships and independently reviewed engagement.",
    lessons: [
      "Registration confirms that a member supplied profile information; it is not independent verification, GCBTAS classification or certification.",
      "CBT self-assessment covers 21 Classification Standards, 50 Rating Dimensions and 25 Core Principles. The 70:30 result remains provisional until independent evidence review.",
      "Private companies receive only certification for private tourism companies (adjusted GCBTAS), never CBT status. Active partnership scores combine participant assessments and never equal certification.",
      "Paid membership never buys verification, certification or an impact rating. Claims about real-world outcomes need evidence beyond platform activity.",
    ],
  },
] as const;

export const defaultPlans = [
  {
    code: "cbt-free",
    name: "CBT Enterprise",
    audience: "cbt" as const,
    price_cents: 0,
    currency: "EUR",
    interval: "year",
    features: [
      "Free for CBT enterprises — always",
      "CBT directory listing",
      "Partnership exchange and fair agreements",
      "Direct GCBTAS certification application",
      "Learning, community and events",
    ],
    active: true,
  },
  {
    code: "individual-free",
    name: "Individual Free",
    audience: "individual" as const,
    price_cents: 0,
    currency: "EUR",
    interval: "year",
    features: [
      "Global CBT discovery",
      "Saved profiles and follows",
      "Community, learning and events",
      "Personal digital passport",
    ],
    active: true,
  },
  {
    code: "individual-plus",
    name: "Individual Plus",
    audience: "individual" as const,
    price_cents: 1900,
    currency: "EUR",
    interval: "year",
    features: [
      "All Free benefits",
      "Advanced discovery tools",
      "Selected premium learning",
      "Selected online events",
    ],
    active: true,
  },
  {
    code: "cbt-supporter",
    name: "Network Supporter",
    audience: "individual" as const,
    price_cents: 2900,
    currency: "EUR",
    interval: "year",
    features: [
      "All Plus benefits",
      "Supporter recognition",
      "Digital supporter certificate",
      "Special member updates",
      "Supports the platform — not a donation to CBT projects",
    ],
    active: true,
  },
  {
    code: "company-partner",
    name: "Company Partner",
    audience: "company" as const,
    price_cents: 14900,
    currency: "EUR",
    interval: "year",
    features: [
      "Free company registration and directory listing stay free",
      "Member briefings on CBT partnership practice",
      "Staff learning on fair CBT partnerships",
      "Never buys ranking, verification or certification",
    ],
    active: true,
  },
  {
    code: "company-premium",
    name: "Company Premium Listing",
    audience: "company" as const,
    price_cents: 29900,
    currency: "EUR",
    interval: "year",
    features: [
      "Everything in Company Partner",
      "Clearly labelled premium listing in a separate featured row",
      "Premium badge on your company profile",
      "Never changes ordinary search order, verification or certification",
    ],
    active: true,
  },
];

export type EngagementCounts = {
  saved: number;
  followed: number;
  learning: number;
  events: number;
  contributions: number;
  partnerships: number;
};

export function passportBadges(counts: EngagementCounts) {
  return [
    {
      slug: "explorer",
      name: "CBT Explorer",
      description: "Save your first organisation",
      earned: counts.saved >= 1,
    },
    {
      slug: "connector",
      name: "Community Connector",
      description: "Follow your first initiative",
      earned: counts.followed >= 1,
    },
    {
      slug: "learner",
      name: "CBT Learner",
      description: "Complete a learning module",
      earned: counts.learning >= 1,
    },
    {
      slug: "participant",
      name: "Event Participant",
      description: "Register interest in an event",
      earned: counts.events >= 1,
    },
    {
      slug: "contributor",
      name: "Community Contributor",
      description: "Have a contribution approved",
      earned: counts.contributions >= 1,
    },
    {
      slug: "partner",
      name: "Active Partner",
      description: "Confirm an active partnership agreement",
      earned: counts.partnerships >= 1,
    },
  ];
}

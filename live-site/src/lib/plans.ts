import type { LucideIcon } from "lucide-react";
import { Compass, Megaphone, Briefcase, Building2 } from "lucide-react";
import type { ProfileCategory } from "@/lib/profileCategories";

/**
 * The TravelogueX membership plans, matched to the four portals.
 *
 *  1. Traveler      -> Traveler portal          (package_type "premium", R99 a year)
 *  2. Creator       -> Travel Blogger portal    (package_type "bundle", R79 a month)
 *  3. Business      -> Tourism Companies, and agencies who want marketing help (package_type "business", R299 a month)
 *  4. Travel Agent  -> Travel Agent portal      (package_type "agent", R199 a month)
 *
 * Prices (owner's choice, 22 Dec 2026) live in the `subscription_packages`
 * table (admin-editable, in rand) and are read through useSubscriptionPackages().
 * Extra priority slots ("priority") stay on sale as a monthly add-on for any
 * plan, R49 a month each. No plan renews by itself.
 */
export type PlanId = "traveler" | "creator" | "agent" | "business";
/** Tab value on /subscription (kept stable for old ?plan= deep links). */
export type PlanTab = "subscription" | "both" | "agent" | "business";
export type PlanPackageType = "premium" | "bundle" | "agent" | "business";

export interface MembershipPlan {
  id: PlanId;
  number: 1 | 2 | 3 | 4;
  /** How long one payment lasts. */
  billing: "year" | "month";
  tab: PlanTab;
  packageType: PlanPackageType;
  name: string;
  /** Who it's for, in one line. */
  forWho: string;
  portals: ProfileCategory[];
  summary: string;
  features: string[];
  /** Priority listing slots included in the price. */
  includedSlots: number;
  cta: string;
  icon: LucideIcon;
  badge?: string;
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "traveler",
    number: 1,
    billing: "year",
    tab: "subscription",
    packageType: "premium",
    name: "Traveler",
    forWho: "For travellers and locals",
    portals: ["traveler"],
    summary: "Everything you need to research, plan and take your next trip.",
    features: [
      "Full member profiles and contact details",
      "Complete day-by-day itineraries on every shared trip",
      "Private messaging with trip authors",
      "Read every Travel Story in full, and post your own stories, slide shows, videos and live streams",
      "Create and post in community travel groups",
      "AI Trip Builder: full day-by-day plans",
      "Offer advice on places you know; members pay you directly",
    ],
    includedSlots: 0,
    cta: "Choose Traveler",
    icon: Compass,
  },
  {
    id: "creator",
    number: 2,
    billing: "month",
    tab: "both",
    packageType: "bundle",
    name: "Creator",
    forWho: "For travel bloggers",
    portals: ["travel_blogger"],
    summary: "Grow an audience and earn from the bookings you inspire.",
    features: [
      "Everything in Traveler",
      "1 priority listing slot: your trips at the top of search",
      "Creator Studio: referral code, booking links and live stats",
      "Earn a share of bookings and memberships you bring in",
    ],
    includedSlots: 1,
    cta: "Choose Creator",
    icon: Megaphone,
    badge: "Most popular",
  },
  {
    id: "business",
    number: 3,
    billing: "month",
    tab: "business",
    packageType: "business",
    name: "Business",
    forWho: "For tourism companies, and agencies who want our marketing help",
    portals: ["tourism_company", "travel_agent"],
    summary: "Everything on TravelogueX, plus our team helps market your company.",
    features: [
      "Everything in Creator: full trip plans, messages, groups and Creator Studio",
      "Travel agents keep unlimited quotes and their own booking links",
      "3 priority listing slots (6 countries, 6 trip types)",
      "First place in Featured Trip Authors on the homepage, and a feature on our social media",
      "Verified business badge on your profile, member card and company page",
      "Priority support: your questions go to the top of our queue",
    ],
    includedSlots: 3,
    cta: "Choose Business",
    icon: Building2,
    badge: "Everything included",
  },
  {
    id: "agent",
    number: 4,
    billing: "month",
    tab: "agent",
    packageType: "agent",
    name: "Travel Agent",
    forWho: "For travel agents",
    portals: ["travel_agent"],
    summary: "Show your trips, answer enquiries and send quotes, paid month by month.",
    features: [
      "Everything in Traveler",
      "Unlimited written quotes; you arrange booking and payment with your client directly",
      "Showcase organised trips to travellers searching your countries",
      "Up to 20 of your own affiliate booking links, with click counts",
      "WhatsApp enquiries: a WhatsApp button on your profile and quotes, so travellers can message you directly",
      "Creator Studio, and advice requests that members pay you for directly",
      "Not ready to pay? The free Starter plan keeps your profile, enquiries, 3 quotes a month and 3 booking links",
    ],
    includedSlots: 0,
    cta: "Choose Travel Agent",
    icon: Briefcase,
  },
];

/** Every new member gets this many days of their portal's plan for free. */
export const FREE_TRIAL_DAYS = 7;

export const getPlan = (id: PlanId) => MEMBERSHIP_PLANS.find((p) => p.id === id)!;

/** The plan that best fits a member's portal (profile category). */
export const planForPortal = (portal?: string | null): MembershipPlan => {
  if (portal === "tourism_company") return getPlan("business");
  if (portal === "travel_agent") return getPlan("agent");
  if (portal === "travel_blogger") return getPlan("creator");
  return getPlan("traveler");
};

/** Extra priority slots are bought one month at a time. */
export const SLOT_BILLING: MembershipPlan["billing"] = "month";

/** "/year" or "/month". */
export const perPeriod = (plan: Pick<MembershipPlan, "billing">) => (plan.billing === "month" ? "/month" : "/year");

/**
 * Total price of a plan for a given number of priority slots.
 * Slots above the ones included cost the add-on slot price each.
 */
export const planTotal = (
  plan: MembershipPlan,
  planPrice: number,
  slotPrice: number,
  slotCount: number,
): number => planPrice + Math.max(0, slotCount - plan.includedSlots) * slotPrice;

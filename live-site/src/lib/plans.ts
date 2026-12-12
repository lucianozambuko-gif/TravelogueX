import type { LucideIcon } from "lucide-react";
import { Compass, Megaphone, Building2 } from "lucide-react";
import type { ProfileCategory } from "@/lib/profileCategories";

/**
 * The three TravelogueX membership plans, matched to the four portals.
 *
 *  1. Traveler            -> Traveler portal            (package_type "premium")
 *  2. Creator & Agent     -> Travel Blogger + beginner Travel Agent (package_type "bundle")
 *  3. Business            -> established agents + Tourism Companies (package_type "business")
 *
 * Prices live in the `subscription_packages` table (admin-editable) and are
 * read through useSubscriptionPackages(). Extra priority slots ("priority")
 * stay on sale as an add-on for any plan.
 */
export type PlanId = "traveler" | "creator" | "business";
/** Tab value on /subscription (kept stable for old ?plan= deep links). */
export type PlanTab = "subscription" | "both" | "business";
export type PlanPackageType = "premium" | "bundle" | "business";

export interface MembershipPlan {
  id: PlanId;
  number: 1 | 2 | 3;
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
    tab: "subscription",
    packageType: "premium",
    name: "Traveler",
    forWho: "For travellers and locals",
    portals: ["traveler"],
    summary: "Everything you need to research, plan and take your next trip.",
    features: [
      "Full member profiles and contact details",
      "Complete itineraries, costs and travel maps",
      "Private messaging with trip authors",
      "Create and post in community travel groups",
      "AI Trip Builder: full day-by-day plans",
      "Offer paid consultancy on places you know",
    ],
    includedSlots: 0,
    cta: "Choose Traveler",
    icon: Compass,
  },
  {
    id: "creator",
    number: 2,
    tab: "both",
    packageType: "bundle",
    name: "Creator & Agent",
    forWho: "For travel bloggers and new travel agents",
    portals: ["travel_blogger", "travel_agent"],
    summary: "Grow an audience and find your first clients.",
    features: [
      "Everything in Traveler",
      "1 priority listing slot: your trips at the top of search",
      "Creator Studio: referral code, booking links and live stats",
      "Earn a share of bookings and memberships you bring in",
      "Showcase organised trips, take enquiries, send quotes and collect deposits",
    ],
    includedSlots: 1,
    cta: "Choose Creator & Agent",
    icon: Megaphone,
    badge: "Most popular",
  },
  {
    id: "business",
    number: 3,
    tab: "business",
    packageType: "business",
    name: "Business",
    forWho: "For tourism companies and established agencies",
    portals: ["tourism_company", "travel_agent"],
    summary: "Everything on TravelogueX, plus our team helps market your company.",
    features: [
      "Everything in Creator & Agent",
      "3 priority listing slots (6 countries, 6 trip types)",
      "Company listings in the community tourism directory",
      "Marketing help: homepage and social media features",
      "Verified business badge and priority support",
    ],
    includedSlots: 3,
    cta: "Choose Business",
    icon: Building2,
    badge: "Everything included",
  },
];

/** Every new member gets this many days of their portal's plan for free. */
export const FREE_TRIAL_DAYS = 7;

export const getPlan = (id: PlanId) => MEMBERSHIP_PLANS.find((p) => p.id === id)!;

/** The plan that best fits a member's portal (profile category). */
export const planForPortal = (portal?: string | null): MembershipPlan => {
  if (portal === "tourism_company") return getPlan("business");
  if (portal === "travel_blogger" || portal === "travel_agent") return getPlan("creator");
  return getPlan("traveler");
};

/**
 * Total yearly price of a plan for a given number of priority slots.
 * Slots above the ones included cost the add-on slot price each.
 */
export const planTotal = (
  plan: MembershipPlan,
  planPrice: number,
  slotPrice: number,
  slotCount: number,
): number => planPrice + Math.max(0, slotCount - plan.includedSlots) * slotPrice;

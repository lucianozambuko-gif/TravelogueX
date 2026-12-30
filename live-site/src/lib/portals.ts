import type { LucideIcon } from "lucide-react";
import { Compass, Megaphone, Briefcase, Building2, Users } from "lucide-react";
import type { ProfileCategory } from "@/lib/profileCategories";

/**
 * The five TravelogueX portals. A member's portal is their profile category
 * (members.profile_category), chosen at sign-up and fixed from then on.
 * Portal 5, community-based tourism, is a tourism company account with
 * company_type "community_based" (see companyTypes.ts): COMMUNITY_PORTAL below.
 */
export interface Portal {
  id: ProfileCategory;
  name: string;
  tagline: string;
  who: string;
  gets: string[];
  earns: string[];
  cta: string;
  icon: LucideIcon;
  /** Accent colour for the portal card. */
  color: string;
  image: string;
}

export const PORTALS: Portal[] = [
  {
    id: "traveler",
    name: "Traveler",
    tagline: "Been there, or live there",
    who: "Anyone who has travelled the world, and locals who know their own town best. Your first-hand trips and local tips are what other travellers search for.",
    gets: [
      "Document every trip: route, costs, photos and places",
      "Plan new trips with the AI Trip Builder",
      "Post Travel Stories, videos and live streams about places you know",
      "Ask questions and join community travel groups",
      "Find authentic, community-based experiences",
      "List stays, tours and offers in the community tourism directory, free",
    ],
    earns: [
      "Offer advice to travellers heading where you've been (or where you live); they pay you directly",
      "Climb the leaderboard and build a trusted Shield Score",
    ],
    cta: "Join as a Traveler",
    icon: Compass,
    color: "#5FB0E9",
    image: "/images/streetfood.jpg",
  },
  {
    id: "travel_blogger",
    name: "Travel Blogger",
    tagline: "Influence, inspire, earn",
    who: "Creators and influencers with an audience on Instagram, TikTok, YouTube or a blog. You market real travel experiences and vouch for their quality.",
    gets: [
      "Creator Studio: profile photo, your social platforms and follower counts on your public profile",
      "Your own referral code and ready-made booking links (flights, transfers, tours, tickets, eSIMs)",
      "Post Travel Stories, videos and live streams under your own name, linked to your profile",
      "Host community group chats for your followers",
      "Live stats: clicks, members you've brought in, earnings",
      "List stays, tours and offers in the community tourism directory, free",
    ],
    earns: [
      "80% of the commission TravelogueX earns from bookings through your links; we keep 20%",
      "30% to 60% of TravelogueX plans and priority listings bought by members you bring in (first 12 months)",
      "A bigger share of plans and listings as your verified following grows, as long as the income you bring in keeps pace",
    ],
    cta: "Join as a Travel Blogger",
    icon: Megaphone,
    color: "#FFB501",
    image: "/images/hero-alps.jpg",
  },
  {
    id: "travel_agent",
    name: "Travel Agent",
    tagline: "Arrange travel for others",
    who: "Individual travel agents and consultants who plan and book trips for clients. Agencies and tour operators join as a Tourism Company.",
    gets: [
      "Showcase organised trips to travellers searching your countries",
      "Priority listing to appear at the top of search results",
      "Direct enquiries and private messaging with travellers",
      "Send written quotes; you and your client arrange booking and payment directly",
      "Post Travel Stories, videos and live streams about the places you sell",
      "Advertise your agency on the home page, trip pages and stories",
      "Use your own affiliate booking links on your profile and quotes",
      "List stays, tours and offers in the community tourism directory, free",
      "Start free on Starter (3 quotes a month, 3 booking links), or go unlimited on the monthly Travel Agent plan",
    ],
    earns: [
      "New clients from trip enquiries, with no commission taken on your own deals",
      "Commission from your own affiliate partners when travellers book through your links",
      "Advice requests from travellers, who pay you directly",
    ],
    cta: "Join as a Travel Agent",
    icon: Briefcase,
    color: "#10B981",
    image: "/images/airport.jpg",
  },
  {
    id: "tourism_company",
    name: "Tourism Company",
    tagline: "Local operators and hosts",
    who: "Accommodation, transport, food and drink, travel agencies and tour operators, attractions and entertainment, tour guides and any other tourism business. You pick your kind of business when you join.",
    gets: [
      "A company page with your stays, tours and photos",
      "Priced stays, tours and offers, with the dates you're already full",
      "Enquiries with travellers' dates and group size, answered in Messages",
      "Post Travel Stories, videos and live streams about your region",
      "Advertise on the home page, Community-Based Tourism and stories",
      "Priority listing in your countries and specialisations",
    ],
    earns: [
      "Bookings and enquiries straight from travellers, with no commission taken on your own deals",
      "Paid consultancy for travellers planning your region",
    ],
    cta: "Join as a Tourism Company",
    icon: Building2,
    color: "#F97316",
    image: "/images/forest.jpg",
  },
];

export const getPortal = (id?: string | null) => PORTALS.find((p) => p.id === id) ?? PORTALS[0];

/**
 * Portal 5: community-based tourism projects, businesses and enterprises. They sign up
 * through /register?portal=community_tourism and get every Tourism Company tool.
 */
export const COMMUNITY_PORTAL: Omit<Portal, "id"> & { id: "community_tourism" } = {
  id: "community_tourism",
  name: "Community-Based Tourism",
  tagline: "Run by and for a community",
  who: "Community-based tourism projects, businesses and enterprises: village tours, homestays, crafts, cultural centres and conservation projects owned by local people.",
  gets: [
    "Everything a Tourism Company gets: a company page, priced stays, tours and offers, and enquiries in Messages",
    "Shown as Community-Based Tourism on your profile and in the member directory",
    "Listed in the Community-Based Tourism directory that travellers search",
  ],
  earns: [
    "Bookings and enquiries straight from travellers, with no commission taken on your own deals",
  ],
  cta: "Join as Community-Based Tourism",
  icon: Users,
  color: "#A855F7",
  image: "/images/forest.jpg",
};

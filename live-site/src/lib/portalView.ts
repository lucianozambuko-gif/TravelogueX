import { PORTALS } from "@/lib/portals";

/**
 * Admins can look at the dashboard as any of the four portals. This only
 * changes what the admin's own dashboard shows; it changes nothing in the
 * database, and the server still checks the admin role for every action.
 */
const KEY = "tx-admin-portal-view";

export const PORTAL_IDS = PORTALS.map((p) => p.id as string);

export function isPortalId(v: unknown): v is string {
  return typeof v === "string" && PORTAL_IDS.includes(v);
}

export function readAdminPortalView(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): string | null {
  try {
    const v = storage?.getItem(KEY);
    return isPortalId(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveAdminPortalView(
  portal: string | null,
  storage: Pick<Storage, "setItem" | "removeItem"> | undefined = globalThis.localStorage,
) {
  try {
    if (portal && isPortalId(portal)) storage?.setItem(KEY, portal);
    else storage?.removeItem(KEY);
  } catch {
    /* storage blocked: the choice just won't be remembered */
  }
}

/** The portal a dashboard should show: an admin's chosen view, else the member's own. */
export function effectivePortal(ownCategory: string | null | undefined, isAdmin: boolean, adminView: string | null): string {
  if (isAdmin && isPortalId(adminView)) return adminView;
  return ownCategory || "traveler";
}

/** The plan each portal comes with (same as portal_plan_rank in the database). */
export const PORTAL_PLAN_RANK: Record<string, number> = {
  traveler: 1,
  travel_blogger: 2,
  travel_agent: 2,
  tourism_company: 3,
};

/**
 * Dashboard sections a member doesn't get. Creator tools come with the blogger
 * and agent portals or a rank-2 plan; company tools with the company portal or Plan 3;
 * booking links with the agent portal.
 */
export function hiddenSectionsFor(category: string, planRank: number): string[] {
  const hidden: string[] = [];
  // The wallet holds partner-programme earnings, so it goes with Creator Studio.
  // (Members don't pay each other on TravelogueX, so there's nothing else to hold.)
  if (!(category === "travel_blogger" || category === "travel_agent" || planRank >= 2)) hidden.push("creator", "payouts", "wallet");
  // Every member can list stays, tours and offers (owner's choice, 19 Dec 2026); Business tools stay with Plan 3.
  if (!(category === "tourism_company" || planRank >= 3)) hidden.push("business");
  if (category !== "travel_agent") hidden.push("links");
  return hidden;
}

/** The sections each portal uses most, shown first in the menu under the portal's name. */
export const PORTAL_FEATURED_SECTIONS: Record<string, string[]> = {
  traveler: ["trips", "articles", "bookings", "consultancy"],
  travel_blogger: ["creator", "payouts", "articles", "groups"],
  travel_agent: ["inquiries", "quotes", "links", "listings", "partnerships", "advertising", "consultancy"],
  tourism_company: ["listings", "business", "partnerships", "advertising", "groups"],
};

export type PortalAction = { section?: string; to?: string; icon: string; title: string; text: string; highlight?: boolean };

/** The quick actions on each portal's dashboard home. */
export const PORTAL_ACTIONS: Record<string, PortalAction[]> = {
  traveler: [
    { to: "/trip/new", icon: "plus", title: "Share a trip", text: "Add your route, costs, photos and tips.", highlight: true },
    { to: "/ai-trip-builder", icon: "sparkles", title: "Plan with AI", text: "Get a full travel plan in seconds." },
    { to: "/directory", icon: "search", title: "Find travellers", text: "Meet people who've been where you're going." },
    { section: "articles", icon: "pen", title: "Write an article", text: "Tell others about a place you know." },
    { section: "consultancy", icon: "dollar", title: "Offer advice", text: "Travellers ask you, and pay you directly." },
    { to: "/food-tourism", icon: "utensils", title: "Food tourism", text: "Restaurants, markets and cooking classes to try." },
    { section: "bookings", icon: "ticket", title: "My bookings", text: "Keep your tickets and confirmations together." },
    { section: "groups", icon: "users", title: "Messages & groups", text: "Chat with connections and join travel groups." },
  ],
  travel_blogger: [
    { section: "creator", icon: "megaphone", title: "Creator Studio", text: "Your referral code, booking links and stats.", highlight: true },
    { section: "payouts", icon: "banknote", title: "Partner payouts", text: "What you've earned and when it's paid." },
    { section: "articles", icon: "pen", title: "Travel articles", text: "Publish your writing under your own name." },
    { to: "/messages#groups", icon: "users", title: "Host a group chat", text: "Start a group for your followers." },
    { to: "/trip/new", icon: "plus", title: "Share a trip", text: "Post a trip your audience can follow." },
    { section: "creator", icon: "user", title: "Your platforms", text: "Add your social accounts and follower counts in Creator Studio." },
    { section: "partnerships", icon: "handshake", title: "Partnerships", text: "Meet community enterprises whose story you could tell." },
    { section: "groups", icon: "message", title: "Messages", text: "Answer followers who write to you." },
  ],
  travel_agent: [
    { section: "inquiries", icon: "message", title: "Trip enquiries", text: "Questions from travellers about your trips.", highlight: true },
    { section: "quotes", icon: "receipt", title: "Quotes", text: "Send a written quote. You arrange booking and payment directly." },
    { section: "links", icon: "link", title: "Booking links", text: "Your own affiliate links, on your profile and quotes." },
    { to: "/trip/new", icon: "plus", title: "Share an organised trip", text: "Show a trip you run to travellers searching." },
    { section: "advertising", icon: "ad", title: "Advertise", text: "Show your agency on the home page, trips and articles." },
    { section: "articles", icon: "pen", title: "Write an article", text: "Show clients how well you know a place." },
    { section: "partnerships", icon: "handshake", title: "Partnerships", text: "Find community enterprises to add to your trips." },
    { section: "subscription", icon: "crown", title: "Your monthly plan", text: "Renew each month and add priority listing." },
    { section: "groups", icon: "users", title: "Messages", text: "Every enquiry and answer in one place." },
  ],
  tourism_company: [
    { section: "listings", icon: "store", title: "Stays, tours and food", text: "Your listings, prices, dates and enquiries.", highlight: true },
    { section: "listings", icon: "building", title: "Your company page", text: "A public page with your listings and photos." },
    { section: "business", icon: "badge", title: "Business tools", text: "Verified badge and marketing." },
    { section: "advertising", icon: "ad", title: "Advertise", text: "Put your company on the home page and Community-Based Tourism." },
    { section: "articles", icon: "pen", title: "Write an article", text: "Tell travellers about your region." },
    { section: "groups", icon: "message", title: "Messages", text: "Answer guests who enquire." },
    { section: "partnerships", icon: "handshake", title: "Partnerships", text: "Find community enterprises to work with and record fair agreements." },
    { section: "subscription", icon: "crown", title: "Priority listing", text: "Appear first in your countries." },
    { to: "/trip/new", icon: "plus", title: "Share a trip you run", text: "Show travellers what a trip with you is like." },
  ],
};

export function portalActions(portal: string, opts: { creatorJoined?: boolean } = {}): PortalAction[] {
  const actions = PORTAL_ACTIONS[portal] ?? PORTAL_ACTIONS.traveler;
  // A blogger who hasn't joined the partner programme yet sees what joining unlocks,
  // instead of cards that open onto a join form or an empty payouts page.
  if (portal !== "travel_blogger" || opts.creatorJoined !== false) return actions;
  return actions.map((a) =>
    a.section === "creator" && a.title === "Creator Studio"
      ? { ...a, title: "Join the partner programme", text: "Get your code and booking links, and a share of what your audience books." }
      : a.section === "payouts"
        ? { ...a, text: "Your earnings show here once you've joined the partner programme." }
        : a.section === "creator"
          ? { ...a, text: "Join the partner programme, then add your social accounts and follower counts." }
          : a,
  );
}

/**
 * Travel Blogger partner programme: tiers, referral tracking and partner links.
 *
 * The database is the source of truth for every number (creator_tier_info, see the
 * portals_creator_program migration). The constants here only explain the rules on screen
 * and must match that migration.
 */
import { AFFILIATES, type AffiliatePartner } from "@/lib/affiliates";

export interface CreatorTier {
  level: 1 | 2 | 3 | 4;
  name: string;
  /** Share of plan and priority listing payments. Bookings pay BOOKING_SHARE_PCT at every tier. */
  basePct: number;
  /** Verified followers + 10 x members brought onto TravelogueX. */
  minReach: number;
  /** Gross commission brought in over the last 90 days, in ZAR. */
  minRevenue90d: number;
}

export const CREATOR_TIERS: CreatorTier[] = [
  { level: 1, name: "Starter", basePct: 30, minReach: 0, minRevenue90d: 0 },
  { level: 2, name: "Rising", basePct: 40, minReach: 5_000, minRevenue90d: 1_000 },
  { level: 3, name: "Pro", basePct: 50, minReach: 50_000, minRevenue90d: 5_000 },
  { level: 4, name: "Elite", basePct: 60, minReach: 250_000, minRevenue90d: 20_000 },
];

/**
 * A creator's share of the commission on partner bookings, the same at every tier; TravelogueX keeps the
 * other 20% (decided 28 Dec 2026). Matches creator_booking_share_pct() in SQL.
 */
export const BOOKING_SHARE_PCT = 80;

/** Extra points on the plan and listing share only. */
export const COBRANDING_BONUS_PCT = 5;
/** No creator's plan and listing share goes above this, co-branding included (decided 12 Dec 2026). */
export const MAX_SHARE_PCT = 60;

/** A creator's plan and listing share for a tier, with the co-branding bonus, never above MAX_SHARE_PCT. */
export const shareFor = (basePct: number, cobranding: boolean): number =>
  Math.min(basePct + (cobranding ? COBRANDING_BONUS_PCT : 0), MAX_SHARE_PCT);
export const COMMUNITY_MEMBER_WEIGHT = 10;
export const REFERRAL_WINDOW_DAYS = 30;
export const REFERRAL_EARNING_MONTHS = 12;

export const SOCIAL_PLATFORMS = [
  { id: "instagram", label: "Instagram", color: "#E1306C", prefix: "https://instagram.com/" },
  { id: "tiktok", label: "TikTok", color: "#111111", prefix: "https://tiktok.com/@" },
  { id: "youtube", label: "YouTube", color: "#FF0000", prefix: "https://youtube.com/@" },
  { id: "facebook", label: "Facebook", color: "#1877F2", prefix: "https://facebook.com/" },
  { id: "x", label: "X", color: "#000000", prefix: "https://x.com/" },
  { id: "pinterest", label: "Pinterest", color: "#E60023", prefix: "https://pinterest.com/" },
  { id: "threads", label: "Threads", color: "#333333", prefix: "https://threads.net/@" },
  { id: "linkedin", label: "LinkedIn", color: "#0A66C2", prefix: "https://linkedin.com/in/" },
  { id: "snapchat", label: "Snapchat", color: "#E6C200", prefix: "https://snapchat.com/add/" },
  { id: "blog", label: "Blog / website", color: "#5FB0E9", prefix: "" },
] as const;

export type SocialPlatformId = (typeof SOCIAL_PLATFORMS)[number]["id"];

export const getSocialPlatform = (id: string) =>
  SOCIAL_PLATFORMS.find((p) => p.id === id) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];

/**
 * The tier the database will give: a big following unlocks a higher share only while
 * the income it brings in supports it (tier = min(reach tier, income tier)).
 */
export function computeTier(reach: number, revenue90d: number, cobranding: boolean) {
  const reachTier = [...CREATOR_TIERS].reverse().find((t) => reach >= t.minReach)!.level;
  const revenueTier = [...CREATOR_TIERS].reverse().find((t) => revenue90d >= t.minRevenue90d)!.level;
  const level = Math.min(reachTier, revenueTier) as CreatorTier["level"];
  const tier = CREATOR_TIERS[level - 1];
  return { reachTier, revenueTier, tier, sharePct: tier.basePct + (cobranding ? COBRANDING_BONUS_PCT : 0) };
}

const trim = (s: string) => s.replace(/\.0$/, "");
export const formatFollowers = (n: number) =>
  n >= 1_000_000 ? `${trim((n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1))}M`
  : n >= 1_000 ? `${trim((n / 1_000).toFixed(n >= 10_000 ? 0 : 1))}K`
  : String(n);

// ------------------------------------------------------------------ referral code storage

const REF_KEY = "tx.creatorRef.v1";
const REF_CLAIMED_KEY = "tx.creatorRefClaimed.v1";
const CODE_RE = /^[a-z0-9_]{3,24}$/;

export const normaliseCode = (code: string | null | undefined) => {
  const c = (code ?? "").trim().toLowerCase();
  return CODE_RE.test(c) ? c : null;
};

/** Remembers the blogger code a visitor arrived with, for 30 days (first code wins). */
export function rememberReferral(code: string | null | undefined) {
  const c = normaliseCode(code);
  if (!c) return;
  try {
    const existing = readReferral();
    if (existing) return;
    localStorage.setItem(REF_KEY, JSON.stringify({ code: c, at: Date.now() }));
  } catch {
    /* storage blocked: the click is still logged on /go */
  }
}

export function readReferral(): string | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code: string; at: number };
    if (Date.now() - at > REFERRAL_WINDOW_DAYS * 86_400_000) {
      localStorage.removeItem(REF_KEY);
      return null;
    }
    return normaliseCode(code);
  } catch {
    return null;
  }
}

export const referralClaimedBy = (userId: string) => {
  try { return localStorage.getItem(REF_CLAIMED_KEY) === userId; } catch { return false; }
};
export const markReferralClaimed = (userId: string) => {
  try { localStorage.setItem(REF_CLAIMED_KEY, userId); } catch { /* ignore */ }
};

// ------------------------------------------------------------------ partner links

export const getPartner = (id: string): AffiliatePartner | undefined =>
  (AFFILIATES as Record<string, AffiliatePartner>)[id];

/**
 * Where a booking button should point. Visitors who came through a blogger, and signed-in
 * members, go via /go/<partner>: it logs the click (for the blogger, and in the member's
 * My bookings) and then forwards to the partner. Everyone else goes straight to
 * TravelogueX's own partner link.
 */
export function partnerHref(
  partner: AffiliatePartner,
  code: string | null = readReferral(),
  opts: { signedIn?: boolean; aiTripId?: string | null } = {},
): string {
  if (!code && !opts.signedIn) return partner.url;
  const q = new URLSearchParams();
  if (code) q.set("ref", code);
  if (opts.signedIn && opts.aiTripId && /^[0-9a-f-]{36}$/i.test(opts.aiTripId)) q.set("trip", opts.aiTripId);
  const qs = q.toString();
  return `/go/${partner.id}${qs ? `?${qs}` : ""}`;
}

/** Absolute links a blogger shares on their own channels. */
export const siteOrigin = () =>
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ||
  (typeof window !== "undefined" ? window.location.origin : "https://traveloguex.com");

export const creatorLinks = (code: string, origin = siteOrigin()) => ({
  home: `${origin}/?ref=${code}`,
  register: `${origin}/register?portal=traveler&ref=${code}`,
  subscribe: `${origin}/subscription?ref=${code}`,
  aiBuilder: `${origin}/ai-trip-builder?ref=${code}`,
  partner: (partnerId: string) => `${origin}/go/${partnerId}?ref=${code}`,
});

/**
 * What a member agrees to when they join the partner programme or turn on co-branding, in plain words.
 *
 * The exact points shown are sent to the database with the agreement (partner_consents.summary), so the
 * record shows what each member saw. When you change the meaning of any point, bump the version here
 * AND in partner_terms_current() (a new migration): everyone is asked to agree again.
 */
import {
  BOOKING_SHARE_PCT, COBRANDING_BONUS_PCT, COMMUNITY_MEMBER_WEIGHT, CREATOR_TIERS, MAX_SHARE_PCT, REFERRAL_EARNING_MONTHS, REFERRAL_WINDOW_DAYS,
} from "@/lib/creatorProgram";
import { formatMoney } from "@/lib/consultancyPricing";

export const PARTNER_TERMS_VERSION = "2026-12-28";
export const COBRAND_TERMS_VERSION = "2026-12-28";

/**
 * Payout rules TravelogueX decided (11 Dec 2026: earnings held one month, paid monthly). If a value is set
 * to null, the summary says TravelogueX will confirm it rather than promising something undecided.
 * Change a value only together with the version above, so members agree to the new wording.
 */
export const PARTNER_PAYOUT_RULES: {
  /** How long an earning stays pending after the trip date (or payment) before it can be approved. */
  holdingPeriod: string | null;
  /** How often approved earnings are paid out, e.g. "once a month". */
  payoutSchedule: string | null;
  /** Link to the full written terms. */
  fullTermsUrl: string | null;
} = {
  holdingPeriod: "one month",
  payoutSchedule: "once a month",
  fullTermsUrl: "/partner-terms",
};

export interface TermsSection {
  title: string;
  points: string[];
}

export interface PayoutFacts {
  /** Smallest withdrawal from the wallet, in the wallet's currency (withdrawal_settings). */
  minWithdrawal: number;
  /** Business days to process a withdrawal (withdrawal_settings). */
  processingDays: number;
  /** Payout methods switched on (withdrawal_settings). */
  methods: string[];
  currency?: string;
}

const METHOD_LABELS: Record<string, string> = { eft: "bank transfer (EFT)", paypal: "PayPal", payfast: "PayFast" };

const listWords = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;

export function partnerTermsSections(payout: PayoutFacts, decide = PARTNER_PAYOUT_RULES): TermsSection[] {
  const low = CREATOR_TIERS[0].basePct;
  const high = CREATOR_TIERS[CREATOR_TIERS.length - 1].basePct;
  const currency = payout.currency ?? "ZAR";
  const methods = listWords(payout.methods.map((m) => METHOD_LABELS[m] ?? m));

  return [
    {
      title: "What you do",
      points: [
        "Share your TravelogueX code and links with your audience, honestly. Tell people the links can earn you a commission.",
        "Don't buy through your own links, use fake accounts, or pay for clicks. Those earnings are rejected.",
      ],
    },
    {
      title: "What TravelogueX does",
      points: [
        "Gives you a referral code, ready-made links and live stats in Creator Studio.",
        `Remembers anyone who opens your link for ${REFERRAL_WINDOW_DAYS} days, so their bookings and sign-ups count for you.`,
        "Checks your social follower counts before they count toward your tier.",
      ],
    },
    {
      title: "How your share works",
      points: [
        `Bookings: you get ${BOOKING_SHARE_PCT}% of the commission TravelogueX earns from partner bookings through your links. TravelogueX keeps ${100 - BOOKING_SHARE_PCT}%. This is the same for every partner.`,
        `Plans and listings: you get ${low}% to ${high}% of TravelogueX plan and priority listing payments by members you bring in, for their first ${REFERRAL_EARNING_MONTHS} months.`,
        `Your plan and listing share depends on your tier. Everyone starts at ${CREATOR_TIERS[0].name} (${low}%). Your tier rises when both your reach (verified followers plus ${COMMUNITY_MEMBER_WEIGHT} for each member you bring) and the income you bring in over 90 days pass the next level, and can drop when they fall.`,
        "Your share is fixed for each earning when it is recorded. It is a share of what TravelogueX actually receives, so a cancelled or refunded booking earns nothing.",
      ],
    },
    {
      title: "When and how you get paid",
      points: [
        decide.holdingPeriod
          ? `Earnings stay pending until the booking partner confirms them and ${decide.holdingPeriod} has passed after the trip date (for memberships and listings, after the payment). TravelogueX then approves them and adds them to your wallet.`
          : "Earnings stay pending until the booking partner confirms them. TravelogueX then reviews and approves them and adds them to your wallet. TravelogueX will confirm how long this takes before your first payout.",
        decide.payoutSchedule
          ? `Approved earnings are paid out ${decide.payoutSchedule} by ${methods}, to an account in your own name, when your wallet holds at least ${formatMoney(payout.minWithdrawal, currency)}.`
          : `You ask for a withdrawal from your wallet once it holds at least ${formatMoney(payout.minWithdrawal, currency)}. TravelogueX checks it and pays by ${methods} within about ${payout.processingDays} business days, to an account in your own name.`,
        "You are responsible for declaring your earnings for tax. TravelogueX may ask for your ID and tax number before paying you.",
      ],
    },
    {
      title: "What others can see, and what we keep",
      points: [
        "Your brand name, niche and the social accounts you add (with follower counts) show on your public profile.",
        "We record clicks on your links (which partner, which page, when, and the member if they are signed in), the members you bring in and your earnings, to work out what you're owed. Other members don't see this.",
      ],
    },
    {
      title: "Leaving",
      points: [
        "You can leave at any time from Creator Studio. Your links then stop earning, and your partner details come off your public profile.",
        "Earnings already recorded are still reviewed and, if approved, paid to your wallet. Your wallet balance stays yours to withdraw.",
        "TravelogueX can pause or suspend a partner account that breaks these rules. These terms can change; if they do, we ask you to agree again before you continue.",
      ],
    },
  ];
}

export function cobrandTermsSections(): TermsSection[] {
  return [
    {
      title: "What you do",
      points: [
        "Show the TravelogueX Partner badge or name and your TravelogueX link in the bio of at least one social account you added.",
        "Keep it there while co-branding is on. If it isn't there, TravelogueX can pause your partner account until it is.",
      ],
    },
    {
      title: "What TravelogueX does",
      points: [
        "Shows a TravelogueX Partner badge on your public profile.",
        `Adds ${COBRANDING_BONUS_PCT} percentage points to your plan and listing share (for example ${CREATOR_TIERS[0].basePct}% becomes ${CREATOR_TIERS[0].basePct + COBRANDING_BONUS_PCT}%) on earnings recorded while co-branding is on. That share is never more than ${MAX_SHARE_PCT}%, so at ${CREATOR_TIERS[CREATOR_TIERS.length - 1].name} it stays at ${MAX_SHARE_PCT}%. Your booking share is ${BOOKING_SHARE_PCT}% with or without co-branding.`,
      ],
    },
    {
      title: "Stopping",
      points: [
        `You can turn co-branding off at any time. The badge goes, and plan and listing earnings recorded from then on use your normal share. Earnings already recorded keep the extra ${COBRANDING_BONUS_PCT} points.`,
      ],
    },
  ];
}

/** The plain-text points sent with an agreement, in the order shown. */
export const termsSummaryLines = (sections: TermsSection[]) =>
  sections.flatMap((s) => s.points.map((p) => `${s.title}: ${p}`));

/** True when the member has agreed to the terms version this page shows. */
export const hasCurrentConsent = (profile: { terms_version?: string | null } | null | undefined) =>
  !!profile && profile.terms_version === PARTNER_TERMS_VERSION;

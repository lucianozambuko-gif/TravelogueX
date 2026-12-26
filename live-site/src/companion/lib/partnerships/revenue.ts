import { z } from "zod";

/**
 * What private companies can ask for, on request: never CBT enterprises. Joining is free for
 * everyone, and TravelogueX plans are sold on /subscription only, so there is one plan system.
 * Workshops/advisory are a small secondary option, never a main channel.
 */
export const revenueChannels = [
  {
    kind: "premium_listing",
    secondary: false,
    enquiry: true,
    name: "Premium company listings",
    payers: "Private tourism companies",
    description:
      "A clearly labelled premium listing shown in a separate featured row of the company directory.",
    terms:
      "Price agreed with you first, then switched on by our team after payment. Never changes ordinary search order, verification or certification. Not available to CBT enterprises.",
  },
  {
    kind: "featured_opportunity",
    secondary: false,
    enquiry: true,
    name: "Featured opportunities & promoted events",
    payers: "Private tourism companies",
    description:
      "A company's partnership offer or approved event highlighted with a clear “Featured · paid” or “Promoted · paid” label.",
    terms:
      "Set by the administrator after payment, for a fixed period. Events still pass moderation; scores, fair-partnership rules and community autonomy are unaffected.",
  },
  {
    kind: "sponsorship",
    secondary: false,
    enquiry: true,
    name: "Company sponsorships",
    payers: "Private companies and tourism organisations",
    description: "Clearly labelled sponsorship of learning, events and the network itself.",
    terms:
      "Quoted individually. Sponsorship never buys verification, directory ranking or community control.",
  },
  {
    kind: "training",
    secondary: true,
    enquiry: true,
    name: "Workshops & advisory",
    payers: "Private tourism companies",
    description: "Occasional tailored sessions on fair CBT partnerships, on request.",
    terms:
      "Secondary service, quoted individually and subject to availability. Never charged to CBT enterprises.",
  },
] as const;

export const enquiryChannels = revenueChannels.filter((channel) => channel.enquiry);

export const mainRevenueChannels = revenueChannels.filter((channel) => !channel.secondary);
export const secondaryRevenueChannels = revenueChannels.filter((channel) => channel.secondary);

/** Main options first; the secondary service always sits last and separate in the enquiry form. */
export const mainEnquiryChannels = enquiryChannels.filter((channel) => !channel.secondary);
export const secondaryEnquiryChannels = enquiryChannels.filter((channel) => channel.secondary);

/** Paying audiences. CBT enterprises are deliberately excluded. */
export const payingAudiences = ["company", "sponsor"] as const;

/** What CBT enterprises receive free through the website itself — the only form of support the owner provides. */
export const freeForCbt = [
  "Registration and a listing in the CBT directory",
  "Publishing and answering partnership opportunities",
  "Fair agreements, fairness scores and dispute support",
  "Direct GCBTAS certification application and review",
  "Learning hub, community, events and digital passport",
] as const;

export const ownerMoneyPolicy = [
  "CBT enterprises never pay TravelogueX Partnerships for anything.",
  "Income comes from private tourism companies that choose a premium listing, a featured placement or a sponsorship.",
  "Joining is free for companies and individuals too. Your TravelogueX plan is separate and does not change what you can do here.",
  "The owner does not give, collect, hold or pass on donations or money for CBT projects.",
  "Support for CBT happens only through free website features.",
] as const;

/** CBT members cannot request paid services; the database enforces the same rule. */
export function canRequestPaidService(role: string | null | undefined) {
  return role !== "cbt";
}

export const commercialEnquirySchema = z.object({
  kind: z.enum([
    "premium_listing",
    "featured_opportunity",
    "event_promotion",
    "sponsorship",
    "training",
  ]),
  contact_name: z.string().trim().min(2).max(120),
  contact_email: z.string().trim().email().max(254),
  organisation: z.string().trim().max(200),
  details: z.string().trim().min(20).max(3000),
});

export const enquiryStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "contacted", "closed"]),
});

export const premiumListingSchema = z.object({
  id: z.string().uuid(),
  premium_until: z.string().date().or(z.literal("")),
});
export const featuredPlacementSchema = z.object({
  target: z.enum(["opportunities", "events"]),
  id: z.string().uuid(),
  featured_until: z.string().date().or(z.literal("")),
});

export function isCurrentPlacement(
  until: string | null | undefined,
  today = new Date().toISOString().slice(0, 10),
) {
  return Boolean(until && until >= today);
}

// Kinds of tourism company (portal 4) and community-based tourism (portal 5).
// Both sign up as profile_category "tourism_company"; members.company_type says which kind.
// The database enforces the same list (migration 20261229100000_company_types.sql).
import { supabase } from "@/integrations/supabase/client";

export type CompanyType =
  | "accommodation"
  | "transportation"
  | "food_beverage"
  | "agency_general_intl"
  | "agency_general_local"
  | "agency_food"
  | "agency_community"
  | "attractions"
  | "tour_guiding"
  | "other"
  | "community_based";

/** Portal 5 is a tourism company account with this company type. */
export const COMMUNITY_TYPE: CompanyType = "community_based";
/** The ?portal= value on /register that opens portal 5. */
export const COMMUNITY_PORTAL_PARAM = "community_tourism";

export const MAX_COMPANY_TYPE_OTHER = 80;

export const COMPANY_TYPES: { id: CompanyType; label: string; short: string; hint: string }[] = [
  {
    id: "accommodation",
    label: "Accommodation",
    short: "Accommodation",
    hint: "Hotels, resorts, guesthouses, hostels, homestays, lodges, campsites and other places to stay",
  },
  {
    id: "transportation",
    label: "Transportation",
    short: "Transport",
    hint: "Airlines, railways, buses, taxis, car rental, cruise ships, ferries and other transport",
  },
  {
    id: "food_beverage",
    label: "Food and Beverage (F&B)",
    short: "Food and drink",
    hint: "Restaurants, cafés, bars, catering, street food, local cuisine and food experiences",
  },
  {
    id: "agency_general_intl",
    label: "Travel agency or tour operator (general, local and international)",
    short: "Travel agency, local and international",
    hint: "Travel agencies, tour operators, packages, booking services and travel intermediaries",
  },
  {
    id: "agency_general_local",
    label: "Travel agency or tour operator (general, local only)",
    short: "Travel agency, local",
    hint: "Travel agencies, tour operators, packages and booking services for local travel only",
  },
  {
    id: "agency_food",
    label: "Travel agency or tour operator (food and beverage tourism)",
    short: "Food tourism operator",
    hint: "Agencies and tour operators that specialise in food and drink travel",
  },
  {
    id: "agency_community",
    label: "Travel agency or tour operator (community-based tourism)",
    short: "Community tourism operator",
    hint: "Agencies and tour operators that specialise in community-based tourism",
  },
  {
    id: "attractions",
    label: "Attractions and entertainment",
    short: "Attraction",
    hint: "Natural attractions, theme parks, museums, heritage sites, cultural attractions and venues",
  },
  {
    id: "tour_guiding",
    label: "Tour guiding and excursions",
    short: "Tour guide",
    hint: "Local guides, tour leaders, walking tours, adventure excursions and interpretation",
  },
  {
    id: "other",
    label: "Other (please specify)",
    short: "Other",
    hint: "Any other tourism business",
  },
  {
    id: "community_based",
    label: "Community-based tourism project, business or enterprise",
    short: "Community-based tourism",
    hint: "A tourism project, business or enterprise run by and for a local community",
  },
];

/** The types a tourism company (portal 4) picks from. Portal 5 is set by its own sign-up link. */
export const COMPANY_TYPES_FOR_COMPANIES = COMPANY_TYPES.filter((t) => t.id !== COMMUNITY_TYPE);

export const isCompanyType = (v?: string | null): v is CompanyType => COMPANY_TYPES.some((t) => t.id === v);

/** A short label for badges, e.g. "Transport" or the member's own words for "Other". */
export const companyTypeLabel = (type?: string | null, other?: string | null): string => {
  if (!isCompanyType(type)) return "";
  if (type === "other") return other?.trim() || "Other tourism business";
  return COMPANY_TYPES.find((t) => t.id === type)?.short ?? "";
};

/** The portal name a member sees: portal 5 reads as its own portal. */
export const portalLabelFor = (category?: string | null, type?: string | null): string | null =>
  category === "tourism_company" && type === COMMUNITY_TYPE ? "Community-Based Tourism" : null;

/**
 * Directory filter: portal is a profile category, "community_tourism" (portal 5) or "all";
 * companyType narrows tourism companies to one kind.
 */
export function matchesPortalFilter(
  member: { profileCategory?: string | null; companyType?: string | null },
  portal?: string,
  companyType?: string,
): boolean {
  if (!portal || portal === "all") return true;
  const isCommunity = member.profileCategory === "tourism_company" && member.companyType === COMMUNITY_TYPE;
  if (portal === COMMUNITY_PORTAL_PARAM) return isCommunity;
  if (member.profileCategory !== portal) return false;
  if (portal === "tourism_company") {
    if (isCommunity) return false;
    if (companyType && companyType !== "all" && member.companyType !== companyType) return false;
  }
  return true;
}

export type CompanyTypeValue = { type: CompanyType | ""; other: string };

/** What's wrong with a picked company type, or "" when it's fine. */
export function companyTypeError(category: string, v: CompanyTypeValue): string {
  if (category !== "tourism_company") return "";
  if (!v.type) return "Choose what kind of tourism business you run.";
  if (v.type === "other" && !v.other.trim()) return "Tell us what kind of business it is.";
  if (v.other.trim().length > MAX_COMPANY_TYPE_OTHER) return `Keep it under ${MAX_COMPANY_TYPE_OTHER} characters.`;
  return "";
}

/** The columns to write for a member of this category. */
export function companyTypeColumns(category: string, v: CompanyTypeValue) {
  if (category !== "tourism_company" || !v.type) return { company_type: null, company_type_other: null };
  return {
    company_type: v.type,
    company_type_other: v.type === "other" ? v.other.trim() || null : null,
  };
}

/** True when the database doesn't have the company type columns yet. */
export function isMissingCompanyType(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return /company_type/.test(error.message ?? "") || error.code === "PGRST204";
}

/**
 * Saves a member's company type in its own write, so a profile still saves before
 * migration 20261229100000_company_types.sql has run.
 */
export async function saveCompanyType(
  userId: string,
  category: string,
  v: CompanyTypeValue,
): Promise<{ error: string | null }> {
  if (category !== "tourism_company") return { error: null };
  const { error } = await supabase
    .from("members")
    .update(companyTypeColumns(category, v) as never)
    .eq("user_id", userId);
  if (error && !isMissingCompanyType(error)) return { error: error.message };
  return { error: null };
}

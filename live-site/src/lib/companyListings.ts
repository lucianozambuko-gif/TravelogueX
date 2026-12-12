// Company listings in the community tourism directory: shared labels and checks.
// The database enforces the same rules (migration 20261212100000_company_listings).

export type ListingStatus = "draft" | "pending" | "changes_requested" | "published" | "archived";
export type ListingCategory = "homestay" | "guesthouse" | "eco_lodge" | "tour" | "experience" | "cultural" | "other";

export const LISTING_CATEGORIES: { id: ListingCategory; label: string }[] = [
  { id: "homestay", label: "Homestay" },
  { id: "guesthouse", label: "Guesthouse" },
  { id: "eco_lodge", label: "Eco-lodge or camp" },
  { id: "tour", label: "Guided tour or trek" },
  { id: "experience", label: "Local experience" },
  { id: "cultural", label: "Cultural or craft project" },
  { id: "other", label: "Other" },
];

export const categoryLabel = (id?: string | null) =>
  LISTING_CATEGORIES.find((c) => c.id === id)?.label ?? "Local experience";

/** Most listings a member can have that aren't hidden. Matches the database. */
export const MAX_OPEN_LISTINGS = 10;
export const MIN_DESCRIPTION = 60;
export const MAX_DESCRIPTION = 4000;

export const STATUS_INFO: Record<ListingStatus, { label: string; text: string; tone: "wait" | "live" | "fix" | "off" }> = {
  draft: { label: "Draft", text: "Not sent yet.", tone: "off" },
  pending: { label: "Waiting for review", text: "Our team checks new listings and edits, usually within 2 working days.", tone: "wait" },
  changes_requested: { label: "Needs changes", text: "Our team asked for a change before it can go live.", tone: "fix" },
  published: { label: "Live", text: "Travellers can find it in the community tourism directory.", tone: "live" },
  archived: { label: "Hidden", text: "Not shown in the directory.", tone: "off" },
};

export const statusInfo = (s?: string | null) => STATUS_INFO[(s as ListingStatus) ?? "pending"] ?? STATUS_INFO.pending;

export type ListingDraft = {
  name: string;
  category: string;
  country: string;
  city: string;
  description: string;
  address: string;
  email: string;
  email2: string;
  phone: string;
  website: string;
  image: string;
};

export const EMPTY_DRAFT: ListingDraft = {
  name: "",
  category: "experience",
  country: "",
  city: "",
  description: "",
  address: "",
  email: "",
  email2: "",
  phone: "",
  website: "",
  image: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Adds https:// when someone types "example.com". Empty stays empty. */
export function normaliseWebsite(v: string): string {
  const t = v.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Field errors for the listing form, keyed by field. Empty object means it can be sent. */
export function validateListing(d: ListingDraft): Partial<Record<keyof ListingDraft, string>> {
  const e: Partial<Record<keyof ListingDraft, string>> = {};
  const name = d.name.trim();
  if (name.length < 2) e.name = "Add the name travellers will see.";
  else if (name.length > 120) e.name = "Keep the name under 120 characters.";
  if (!LISTING_CATEGORIES.some((c) => c.id === d.category)) e.category = "Pick a type.";
  if (!d.country.trim()) e.country = "Pick the country.";
  if (d.city.trim().length > 80) e.city = "Keep the town or area under 80 characters.";
  const desc = d.description.trim();
  if (desc.length < MIN_DESCRIPTION)
    e.description = `Tell travellers a bit more (at least ${MIN_DESCRIPTION} characters, you have ${desc.length}).`;
  else if (desc.length > MAX_DESCRIPTION) e.description = `Keep it under ${MAX_DESCRIPTION} characters.`;
  if (d.address.trim().length > 300) e.address = "Keep the address under 300 characters.";
  if (!d.email.trim() && !d.phone.trim()) e.email = "Add an email or a phone number so travellers can reach you.";
  if (d.email.trim() && !EMAIL_RE.test(d.email.trim())) e.email = "That email doesn't look right.";
  if (d.email2.trim() && !EMAIL_RE.test(d.email2.trim())) e.email2 = "That email doesn't look right.";
  if (d.phone.trim().length > 40) e.phone = "That phone number is too long.";
  const site = normaliseWebsite(d.website);
  if (site) {
    try {
      const u = new URL(site);
      if (!u.hostname.includes(".")) e.website = "That web address doesn't look right.";
    } catch {
      e.website = "That web address doesn't look right.";
    }
    if (site.length > 300) e.website = "That web address is too long.";
  }
  return e;
}

/** The row sent to Supabase. Empty optional fields become null. */
export function toListingRow(d: ListingDraft) {
  const opt = (v: string) => (v.trim() ? v.trim() : null);
  return {
    name: d.name.trim(),
    category: d.category,
    country: d.country.trim(),
    city: d.city.trim(),
    description: d.description.trim(),
    address: opt(d.address),
    email: opt(d.email),
    email2: opt(d.email2),
    phone: opt(d.phone),
    website: opt(normaliseWebsite(d.website)),
    image: opt(d.image),
  };
}

/** Turns a database error into words for the member. */
export function listingErrorMessage(message?: string | null): string {
  const m = message ?? "";
  if (/cbt_listings_fields_check/.test(m)) return "One of the fields is too long or isn't a web address. Please check and try again.";
  if (/row-level security/i.test(m)) return "You can only change your own listings.";
  return m || "Something went wrong. Please try again.";
}

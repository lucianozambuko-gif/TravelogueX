// Public company pages (/company/:slug): shared checks and labels.
// The database enforces the same rules (migration 20261212160000_company_pages).
import { normaliseWebsite } from "@/lib/companyListings";

export const MAX_TAGLINE = 160;
export const MAX_ABOUT = 4000;
export const SLUG_MIN = 3;
export const SLUG_MAX = 60;

/** Same pattern as the database: lowercase letters, numbers and single dashes. */
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type CompanyPageDraft = {
  slug: string;
  name: string;
  tagline: string;
  about: string;
  country: string;
  city: string;
  logoUrl: string;
  coverUrl: string;
  website: string;
  publicEmail: string;
  publicPhone: string;
  isPublic: boolean;
};

export const EMPTY_COMPANY_PAGE: CompanyPageDraft = {
  slug: "",
  name: "",
  tagline: "",
  about: "",
  country: "",
  city: "",
  logoUrl: "",
  coverUrl: "",
  website: "",
  publicEmail: "",
  publicPhone: "",
  isPublic: true,
};

/** A row from company_pages (owner's own) or from get_company_page(). */
export type CompanyPageRow = {
  owner_id: string;
  slug: string;
  name: string;
  tagline: string;
  about: string;
  country: string;
  city: string;
  logo_url: string | null;
  cover_url: string | null;
  website: string | null;
  public_email: string | null;
  public_phone: string | null;
  is_public: boolean;
  admin_hidden: boolean;
  admin_note: string;
  created_at: string;
};

/** "Kgalagadi Walks & Stays" -> "kgalagadi-walks-stays". */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug) && !slug.includes("--");
}

export const companyPagePath = (slug: string) => `/company/${slug}`;

export function rowToCompanyDraft(r: CompanyPageRow): CompanyPageDraft {
  return {
    slug: r.slug,
    name: r.name,
    tagline: r.tagline ?? "",
    about: r.about ?? "",
    country: r.country ?? "",
    city: r.city ?? "",
    logoUrl: r.logo_url ?? "",
    coverUrl: r.cover_url ?? "",
    website: r.website ?? "",
    publicEmail: r.public_email ?? "",
    publicPhone: r.public_phone ?? "",
    isPublic: r.is_public,
  };
}

/** Field errors for the company page form. Empty object means it can be saved. */
export function validateCompanyPage(d: CompanyPageDraft): Partial<Record<keyof CompanyPageDraft, string>> {
  const e: Partial<Record<keyof CompanyPageDraft, string>> = {};
  const name = d.name.trim();
  if (name.length < 2) e.name = "Add your company name.";
  else if (name.length > 120) e.name = "Keep the name under 120 characters.";
  const slug = d.slug.trim().toLowerCase();
  if (slug.length < SLUG_MIN) e.slug = `Use at least ${SLUG_MIN} letters or numbers.`;
  else if (!isValidSlug(slug)) e.slug = "Use lowercase letters, numbers and single dashes, with no dash at the start or end.";
  if (d.tagline.trim().length > MAX_TAGLINE) e.tagline = `Keep the short line under ${MAX_TAGLINE} characters.`;
  if (d.about.trim().length > MAX_ABOUT) e.about = `Keep it under ${MAX_ABOUT} characters.`;
  if (d.city.trim().length > 80) e.city = "Keep the town or area under 80 characters.";
  if (d.publicEmail.trim() && !EMAIL_RE.test(d.publicEmail.trim())) e.publicEmail = "That email doesn't look right.";
  if (d.publicPhone.trim().length > 40) e.publicPhone = "That phone number is too long.";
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

/** The row sent to Supabase. Empty optional fields become null, so they stay private. */
export function toCompanyPageRow(d: CompanyPageDraft) {
  const opt = (v: string) => (v.trim() ? v.trim() : null);
  return {
    slug: d.slug.trim().toLowerCase(),
    name: d.name.trim(),
    tagline: d.tagline.trim(),
    about: d.about.trim(),
    country: d.country.trim(),
    city: d.city.trim(),
    logo_url: opt(d.logoUrl),
    cover_url: opt(d.coverUrl),
    website: opt(normaliseWebsite(d.website)),
    public_email: opt(d.publicEmail),
    public_phone: opt(d.publicPhone),
    is_public: d.isPublic,
  };
}

/** Turns a database error into words for the member. */
export function companyPageErrorMessage(message?: string | null): string {
  const m = message ?? "";
  if (/company_pages_slug_key/.test(m)) return "Another company already uses that page address. Please pick another.";
  if (/company_pages_fields_check/.test(m)) return "One of the fields is too long or isn't in the right format. Please check and try again.";
  if (/row-level security/i.test(m)) return "You can only change your own company page.";
  return m || "Something went wrong. Please try again.";
}

/** Where the owner's page stands, in words for the dashboard. */
export function companyPageState(p: { is_public: boolean; admin_hidden: boolean; live_listings: number }): {
  live: boolean;
  label: string;
  text: string;
} {
  if (p.admin_hidden) {
    return { live: false, label: "Hidden by our team", text: "Our team took your page down. Contact support to put it back." };
  }
  if (!p.is_public) {
    return { live: false, label: "Off", text: "Only you can see your page. Switch it on to show it to travellers." };
  }
  if (p.live_listings < 1) {
    return {
      live: false,
      label: "Waiting for a live listing",
      text: "Your page goes public once our team approves at least one of your listings.",
    };
  }
  return { live: true, label: "Live", text: "Travellers can see your page and your live listings." };
}

/**
 * Helpers for moving members, trips and groups from the old TravelogueX site
 * into this Supabase project. Used by scripts/old-members-import/import.mjs
 * (run with Node 22.18 or newer, which loads this .ts file directly), and
 * tested in src/lib/__tests__/oldMembersImport.test.ts.
 *
 * Keep this file free of imports: Node loads it without the app's bundler.
 */

export const PROFILE_CATEGORIES = ["traveler", "travel_agent", "travel_blogger", "tourism_company"] as const;
export type ProfileCategory = (typeof PROFILE_CATEGORIES)[number];

/** Marks an account that was moved from the old site (kept in the user's metadata). */
export const MOVED_FROM_OLD_SITE = "moved_from_old_site";

export interface CsvRow {
  [column: string]: string;
}

export interface ImportProblem {
  file: string;
  line: number;
  message: string;
}

/** Reads CSV text (comma separated, double quotes for fields with commas, quotes or line breaks). */
export function parseCsv(text: string): CsvRow[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((v) => v.trim() !== ""));
  if (nonEmpty.length === 0) return [];
  const header = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((r) => {
    const out: CsvRow = {};
    header.forEach((h, idx) => {
      out[h] = (r[idx] ?? "").trim();
    });
    return out;
  });
}

/** Splits a list cell such as "South Africa; Zimbabwe" into ["South Africa", "Zimbabwe"]. */
export function splitList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[;|]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

export function normaliseEmail(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const n = Number(value.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function toCategory(value: string | undefined): ProfileCategory | null {
  const v = (value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const aliases: Record<string, ProfileCategory> = {
    traveller: "traveler",
    traveler: "traveler",
    travel_agent: "travel_agent",
    agent: "travel_agent",
    travel_blogger: "travel_blogger",
    blogger: "travel_blogger",
    tourism_company: "tourism_company",
    company: "tourism_company",
  };
  if (v === "") return "traveler";
  return aliases[v] ?? null;
}

export interface MemberInput {
  email: string;
  fullName: string;
  member: {
    full_name: string;
    description: string | null;
    profile_category: ProfileCategory;
    countries_visited: string[];
    cities_visited: string[];
    classifications: string[];
    languages: string[];
    current_country: string | null;
    website: string | null;
    whatsapp_number: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    consultancy_available: false;
    consultancy_rate: number | null;
    consultancy_currency: string;
    consultancy_description: string | null;
    created_at: string | null;
  };
  /** Only written when the database has these columns (PR 61). */
  companyType: string | null;
  avatarUrl: string | null;
  /** Consultancy was on at the old site. It stays off here until the member has a plan. */
  hadConsultancy: boolean;
}

/** Checks one members.csv row and turns it into what the import writes. */
export function memberFromRow(row: CsvRow, line: number): { value?: MemberInput; problems: ImportProblem[] } {
  const problems: ImportProblem[] = [];
  const p = (message: string) => problems.push({ file: "members.csv", line, message });
  const email = normaliseEmail(row.email);
  if (!EMAIL_RE.test(email)) p(`"${row.email ?? ""}" is not an email address`);
  const fullName = (row.full_name ?? "").trim();
  if (fullName.length < 2) p("full_name is missing");
  const category = toCategory(row.account_type);
  if (!category) p(`account_type "${row.account_type}" must be one of ${PROFILE_CATEGORIES.join(", ")}`);
  const joined = (row.joined_on ?? "").trim();
  if (joined && !DATE_RE.test(joined)) p(`joined_on "${joined}" must look like 2026-11-30`);
  const currency = (row.consultancy_currency || "USD").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) p(`consultancy_currency "${row.consultancy_currency}" must be a 3-letter code`);
  if (problems.length) return { problems };

  return {
    problems,
    value: {
      email,
      fullName,
      member: {
        full_name: fullName,
        description: row.description?.trim() || null,
        profile_category: category as ProfileCategory,
        countries_visited: splitList(row.countries_visited),
        cities_visited: splitList(row.cities_visited),
        classifications: splitList(row.classifications),
        languages: splitList(row.languages),
        current_country: row.current_country?.trim() || null,
        website: row.website?.trim() || null,
        whatsapp_number: row.whatsapp_number?.trim() || null,
        contact_email: normaliseEmail(row.contact_email) || null,
        contact_phone: row.contact_phone?.trim() || null,
        consultancy_available: false,
        consultancy_rate: toNumber(row.consultancy_rate),
        consultancy_currency: currency,
        consultancy_description: row.consultancy_description?.trim() || null,
        created_at: joined ? `${joined}T00:00:00Z` : null,
      },
      companyType: row.company_type?.trim() || null,
      avatarUrl: row.avatar_url?.trim() || null,
      hadConsultancy: /^(y|yes|true|1|paid|free)$/i.test((row.consultancy ?? "").trim()),
    },
  };
}

export interface TripInput {
  authorEmail: string;
  trip: {
    title: string;
    description: string | null;
    countries: string[];
    locations: string[];
    classifications: string[];
    start_date: string | null;
    end_date: string | null;
    total_days: number;
    total_cost: number;
    cost_currency: string;
    transport: string[];
    is_public: boolean;
    status: "published" | "draft";
    is_organised: false;
  };
}

/** Days from start to end, counting both days; 0 when either date is missing or the order is wrong. */
export function daysBetween(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 0;
  return Math.round((e - s) / 86_400_000) + 1;
}

/** Checks one trips.csv row against the emails in members.csv. */
export function tripFromRow(row: CsvRow, line: number, memberEmails: Set<string>): { value?: TripInput; problems: ImportProblem[] } {
  const problems: ImportProblem[] = [];
  const p = (message: string) => problems.push({ file: "trips.csv", line, message });
  const authorEmail = normaliseEmail(row.author_email);
  if (!memberEmails.has(authorEmail)) p(`author_email "${row.author_email ?? ""}" is not in members.csv`);
  const title = (row.title ?? "").trim();
  if (title.length < 2) p("title is missing");
  const start = (row.start_date ?? "").trim() || null;
  const end = (row.end_date ?? "").trim() || null;
  if (start && !DATE_RE.test(start)) p(`start_date "${start}" must look like 2026-11-30`);
  if (end && !DATE_RE.test(end)) p(`end_date "${end}" must look like 2026-11-30`);
  const currency = (row.cost_currency || "USD").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) p(`cost_currency "${row.cost_currency}" must be a 3-letter code`);
  if (problems.length) return { problems };

  const days = toNumber(row.total_days);
  return {
    problems,
    value: {
      authorEmail,
      trip: {
        title,
        description: row.description?.trim() || null,
        countries: splitList(row.countries),
        locations: splitList(row.locations),
        classifications: splitList(row.classifications),
        start_date: start,
        end_date: end,
        total_days: days && days > 0 ? Math.round(days) : daysBetween(start, end),
        total_cost: toNumber(row.total_cost) ?? 0,
        cost_currency: currency,
        transport: splitList(row.transport),
        is_public: !/^(n|no|false|0|private)$/i.test((row.public ?? "").trim()),
        status: /^draft$/i.test((row.status ?? "").trim()) ? "draft" : "published",
        is_organised: false,
      },
    },
  };
}

export interface GroupInput {
  name: string;
  description: string;
  isPrivate: boolean;
  ownerEmail: string;
  memberEmails: string[];
}

/** Checks one groups.csv row. */
export function groupFromRow(row: CsvRow, line: number, memberEmails: Set<string>): { value?: GroupInput; problems: ImportProblem[] } {
  const problems: ImportProblem[] = [];
  const p = (message: string) => problems.push({ file: "groups.csv", line, message });
  const name = (row.name ?? "").trim();
  if (name.length < 3 || name.length > 80) p("name must be 3 to 80 characters");
  const description = (row.description ?? "").trim();
  if (description.length > 1000) p("description must be 1000 characters or fewer");
  const ownerEmail = normaliseEmail(row.owner_email);
  if (!memberEmails.has(ownerEmail)) p(`owner_email "${row.owner_email ?? ""}" is not in members.csv`);
  const members = splitList(row.member_emails).map(normaliseEmail);
  for (const m of members) if (!memberEmails.has(m)) p(`member "${m}" is not in members.csv`);
  if (problems.length) return { problems };
  return {
    problems,
    value: {
      name,
      description,
      isPrivate: /^(y|yes|true|1|private)$/i.test((row.private ?? "").trim()),
      ownerEmail,
      memberEmails: Array.from(new Set(members.filter((m) => m !== ownerEmail))),
    },
  };
}

/** Finds the same email twice in members.csv. */
export function duplicateEmails(members: MemberInput[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const m of members) {
    if (seen.has(m.email)) dupes.add(m.email);
    seen.add(m.email);
  }
  return Array.from(dupes);
}

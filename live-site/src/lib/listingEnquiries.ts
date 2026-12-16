// Enquiries from travellers about a company's stay, tour or experience, and the
// dates a listing is full. The database checks the same rules
// (migration 20261216100000_stays_and_offers).

import { isStayCategory, isoToday } from "@/lib/companyListings";

/** A range the company marked as full. For stays: nights from starts to ends, both included. */
export type BusyRange = { starts_on: string; ends_on: string };

export type EnquiryStatus = "new" | "replied" | "closed";

export const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; tone: "new" | "done" | "off" }> = {
  new: { label: "New", tone: "new" },
  replied: { label: "Replied", tone: "done" },
  closed: { label: "Closed", tone: "off" },
};

export const enquiryStatus = (s?: string | null) => ENQUIRY_STATUS[(s as EnquiryStatus) ?? "new"] ?? ENQUIRY_STATUS.new;

export const MAX_ENQUIRY_NIGHTS = 90;
export const MIN_ENQUIRY_MESSAGE = 10;
export const MAX_ENQUIRY_MESSAGE = 2000;

/** Adds days to a YYYY-MM-DD date, in UTC so time zones can't shift it. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Does the request clash with a busy range? For a stay, `to` is the check-out day
 * (that night isn't needed). For a day activity, pass only `from`.
 */
export function clashesWith(ranges: BusyRange[], from: string, to?: string | null): BusyRange | null {
  const end = to && to > from ? to : addDays(from, 1);
  return ranges.find((r) => r.starts_on < end && r.ends_on >= from) ?? null;
}

export type EnquiryDraft = {
  checkIn: string;
  checkOut: string;
  guests: string;
  message: string;
};

export type EnquiryRules = {
  category: string;
  maxGuests?: number | null;
  minNights?: number | null;
  busy: BusyRange[];
};

/** Field errors for the enquiry form, keyed by field. */
export function validateEnquiry(
  d: EnquiryDraft,
  rules: EnquiryRules,
  today = isoToday(),
): Partial<Record<keyof EnquiryDraft, string>> {
  const e: Partial<Record<keyof EnquiryDraft, string>> = {};
  const stay = isStayCategory(rules.category);
  if (!d.checkIn) e.checkIn = stay ? "Pick your check-in date." : "Pick a date.";
  else if (d.checkIn < today) e.checkIn = "Pick a date from today on.";
  else if (daysBetween(today, d.checkIn) > 730) e.checkIn = "Pick a date within the next two years.";

  if (stay && d.checkIn && !e.checkIn) {
    if (!d.checkOut || d.checkOut <= d.checkIn) e.checkOut = "Pick a check-out date after check-in.";
    else {
      const nights = daysBetween(d.checkIn, d.checkOut);
      if (nights > MAX_ENQUIRY_NIGHTS) e.checkOut = `Enquiries can cover up to ${MAX_ENQUIRY_NIGHTS} nights.`;
      else if (rules.minNights && nights < rules.minNights)
        e.checkOut = `This stay needs at least ${rules.minNights} nights.`;
    }
  }

  if (d.checkIn && !e.checkIn && !e.checkOut) {
    const clash = clashesWith(rules.busy, d.checkIn, stay ? d.checkOut : null);
    if (clash) e.checkIn = "Those dates are already taken. Please pick other dates.";
  }

  const g = Number(d.guests);
  if (!d.guests.trim() || !Number.isInteger(g) || g < 1) e.guests = "Add how many people are coming.";
  else if (rules.maxGuests && g > rules.maxGuests) e.guests = `This listing takes up to ${rules.maxGuests} guests.`;
  else if (g > 500) e.guests = "That's more people than we can send.";

  const msg = d.message.trim();
  if (msg.length < MIN_ENQUIRY_MESSAGE) e.message = `Add a short message (at least ${MIN_ENQUIRY_MESSAGE} characters).`;
  else if (msg.length > MAX_ENQUIRY_MESSAGE) e.message = `Keep your message under ${MAX_ENQUIRY_MESSAGE} characters.`;
  return e;
}

/** Turns a database error into words for the traveller. The database writes its own messages. */
export function enquiryErrorMessage(message?: string | null): string {
  const m = (message ?? "").trim();
  if (!m) return "Something went wrong. Please try again.";
  if (/permission denied/i.test(m)) return "Please sign in to send an enquiry.";
  return m;
}

const DAY_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "15 Jan 2027" from YYYY-MM-DD. */
export function formatIsoDay(iso: string): string {
  return DAY_FMT.format(new Date(`${iso}T00:00:00Z`));
}

/** "15 Jan 2027 to 18 Jan 2027 (3 nights)" for stays, or the single day. */
export function formatEnquiryDates(checkIn: string, checkOut?: string | null): string {
  if (!checkOut) return formatIsoDay(checkIn);
  const n = daysBetween(checkIn, checkOut);
  return `${formatIsoDay(checkIn)} to ${formatIsoDay(checkOut)} (${n} ${n === 1 ? "night" : "nights"})`;
}

/** How a busy range reads to travellers: the nights or days that are taken. */
export function formatBusyRange(r: BusyRange): string {
  return r.starts_on === r.ends_on ? formatIsoDay(r.starts_on) : `${formatIsoDay(r.starts_on)} to ${formatIsoDay(r.ends_on)}`;
}

/** The busy range to add when the company accepts an enquiry: the nights of the stay, or the day. */
export function rangeForEnquiry(checkIn: string, checkOut?: string | null): BusyRange {
  return { starts_on: checkIn, ends_on: checkOut && checkOut > checkIn ? addDays(checkOut, -1) : checkIn };
}

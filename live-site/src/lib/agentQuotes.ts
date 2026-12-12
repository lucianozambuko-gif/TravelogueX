/**
 * Agent quotes and deposits. Rules are enforced in the database
 * (supabase/migrations/20261212130000_agent_quotes.sql); these helpers only
 * shape what the screens show and catch mistakes before a form is sent.
 */

export type QuoteStatus = "sent" | "declined" | "withdrawn" | "deposit_paid" | "cancelled" | "refunded";

export interface AgentQuote {
  id: string;
  agent_member_id: string;
  traveler_member_id: string;
  trip_id: string | null;
  title: string;
  details: string;
  travel_start: string | null;
  travel_end: string | null;
  travellers: number | null;
  currency: "ZAR";
  total_price: number;
  deposit_amount: number;
  valid_until: string;
  status: QuoteStatus;
  fee_pct: number;
  platform_fee: number;
  payout_amount: number;
  traveler_note: string | null;
  admin_note?: string | null;
  payment_id: string | null;
  amount_paid: number | null;
  paid_at: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Longest a quote can stay open, in days (the database enforces the same). */
export const MAX_VALID_DAYS = 90;
/** Smallest deposit PayFast is asked to collect, in rand. */
export const MIN_DEPOSIT_ZAR = 10;
export const DEFAULT_VALID_DAYS = 14;

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", minimumFractionDigits: 2 });
export const formatRand = (amount: number | string | null | undefined): string =>
  zar.format(Number(amount) || 0);

/** "YYYY-MM-DD" for a date in the viewer's own time zone. */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return isoDay(new Date(y, m - 1, d + days));
}

/** A quote is open until the end of its valid_until day. */
export function isExpired(q: Pick<AgentQuote, "status" | "valid_until">, today: string = isoDay(new Date())): boolean {
  return q.status === "sent" && q.valid_until < today;
}

export function canPayDeposit(q: Pick<AgentQuote, "status" | "valid_until">, today?: string): boolean {
  return q.status === "sent" && !isExpired(q, today);
}

export function statusInfo(
  q: Pick<AgentQuote, "status" | "valid_until">,
  viewer: "agent" | "traveller",
  today?: string,
): { label: string; tone: "open" | "good" | "closed" | "warn" } {
  if (isExpired(q, today)) return { label: "Expired", tone: "closed" };
  switch (q.status) {
    case "sent":
      return { label: viewer === "agent" ? "Waiting for deposit" : "Deposit due", tone: "open" };
    case "deposit_paid":
      return { label: "Deposit paid", tone: "good" };
    case "declined":
      return { label: "Declined", tone: "closed" };
    case "withdrawn":
      return { label: "Withdrawn", tone: "closed" };
    case "cancelled":
      return { label: "Cancelled", tone: "warn" };
    case "refunded":
      return { label: "Deposit refunded", tone: "warn" };
    default:
      return { label: q.status, tone: "closed" };
  }
}

export function feeFor(deposit: number, feePct: number): { fee: number; payout: number } {
  const fee = Math.round(deposit * feePct) / 100;
  return { fee, payout: Math.round((deposit - fee) * 100) / 100 };
}

export interface QuoteDraft {
  title: string;
  details: string;
  travelStart: string;
  travelEnd: string;
  travellers: string;
  totalPrice: string;
  deposit: string;
  validUntil: string;
}

/** First problem with a draft quote, or null when it can be sent. */
export function validateQuote(d: QuoteDraft, today: string = isoDay(new Date())): string | null {
  if (d.title.trim().length < 3) return "Give the quote a short title.";
  if (d.title.trim().length > 140) return "Keep the title under 140 characters.";
  if (d.details.length > 4000) return "Keep the details under 4,000 characters.";
  const total = Number(d.totalPrice);
  const deposit = Number(d.deposit);
  if (!Number.isFinite(total) || total <= 0) return "Enter the total price in rand.";
  if (!Number.isFinite(deposit) || deposit < MIN_DEPOSIT_ZAR) return `The deposit must be at least ${formatRand(MIN_DEPOSIT_ZAR)}.`;
  if (deposit > total) return "The deposit can't be more than the total price.";
  if (d.travellers) {
    const n = Number(d.travellers);
    if (!Number.isInteger(n) || n < 1 || n > 99) return "Travellers must be a whole number from 1 to 99.";
  }
  if (d.travelStart && d.travelEnd && d.travelEnd < d.travelStart) return "The trip can't end before it starts.";
  if (!d.validUntil) return "Choose how long the quote is valid.";
  if (d.validUntil < today) return "The quote can't expire in the past.";
  if (d.validUntil > addDays(today, MAX_VALID_DAYS)) return `A quote can be valid for up to ${MAX_VALID_DAYS} days.`;
  return null;
}

export function draftToRow(d: QuoteDraft) {
  return {
    title: d.title.trim(),
    details: d.details.trim(),
    travel_start: d.travelStart || null,
    travel_end: d.travelEnd || null,
    travellers: d.travellers ? Number(d.travellers) : null,
    total_price: Math.round(Number(d.totalPrice) * 100) / 100,
    deposit_amount: Math.round(Number(d.deposit) * 100) / 100,
    valid_until: d.validUntil,
  };
}

/** Friendlier text for errors raised by the database guard. */
export function quoteErrorMessage(err: unknown): string {
  const msg = (err as { message?: string })?.message ?? "";
  if (!msg) return "Something went wrong. Please try again.";
  if (msg.includes("agent_quotes_check") || msg.includes("deposit_amount")) return "The deposit must be at least R10 and no more than the total.";
  if (msg.includes("row-level security")) return "You can't change this quote.";
  return msg;
}

/**
 * My bookings: the bookings a member keeps in TravelogueX (with their ticket or confirmation file)
 * and the partner booking links they opened while signed in. See the
 * my_bookings_partner_tracking migration for the tables and rules.
 */
import { AFFILIATES } from "@/lib/affiliates";

export type BookingKind = "flight" | "stay" | "tour" | "transfer" | "esim" | "ticket" | "other";

export const BOOKING_KINDS: { id: BookingKind; label: string }[] = [
  { id: "flight", label: "Flight" },
  { id: "stay", label: "Stay" },
  { id: "tour", label: "Tour or activity" },
  { id: "ticket", label: "Attraction ticket" },
  { id: "transfer", label: "Transfer" },
  { id: "esim", label: "eSIM" },
  { id: "other", label: "Other" },
];

export const kindLabel = (k: string) => BOOKING_KINDS.find((x) => x.id === k)?.label ?? "Booking";

export interface TravelerBooking {
  id: string;
  user_id: string;
  kind: BookingKind;
  title: string;
  partner: string;
  start_date: string | null;
  end_date: string | null;
  reference: string;
  notes: string;
  trip_id: string | null;
  ai_trip_id: string | null;
  show_on_trip: boolean;
  click_id: string | null;
  file_path: string | null;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
  updated_at: string;
}

export type PartnerBookingState = "processing" | "paid" | "canceled";

export interface PartnerClick {
  id: string;
  partner: string;
  sub_id: string | null;
  ai_trip_id: string | null;
  page_path: string;
  hidden: boolean;
  tp_state: PartnerBookingState | null;
  tp_price_eur: number | null;
  tp_booked_on: string | null;
  tp_updated_at: string | null;
  created_at: string;
}

/** Partners whose links are tracked, plus Booking.com stays (logged, but can't report back). */
export const TRACKED_PARTNERS: Record<string, { name: string; kind: BookingKind; reportsBack: boolean }> = {
  kiwi: { name: AFFILIATES.kiwi.name, kind: "flight", reportsBack: true },
  gettransfer: { name: AFFILIATES.gettransfer.name, kind: "transfer", reportsBack: true },
  klook: { name: AFFILIATES.klook.name, kind: "tour", reportsBack: true },
  tiqets: { name: AFFILIATES.tiqets.name, kind: "ticket", reportsBack: true },
  airalo: { name: AFFILIATES.airalo.name, kind: "esim", reportsBack: true },
  yesim: { name: AFFILIATES.yesim.name, kind: "esim", reportsBack: true },
  gigsky: { name: AFFILIATES.gigsky.name, kind: "esim", reportsBack: true },
  booking: { name: "Booking.com", kind: "stay", reportsBack: false },
  // Accommodation & More searches: logged by kind, because the partner depends on which
  // Travelpayouts brands TravelogueX has joined (see supabase/functions/partner-search).
  hotels: { name: "Hotel search", kind: "stay", reportsBack: true },
  flights: { name: "Flight search", kind: "flight", reportsBack: true },
  car_rental: { name: "Car rental search", kind: "other", reportsBack: true },
  activities: { name: "Tours and tickets search", kind: "tour", reportsBack: true },
};

export const partnerName = (id: string) => TRACKED_PARTNERS[id]?.name ?? id;

/** What a tracked click shows: what the partner reported, or that the member only clicked. */
export function clickStatus(c: Pick<PartnerClick, "partner" | "sub_id" | "tp_state">): {
  label: string;
  tone: "neutral" | "pending" | "good" | "bad";
} {
  if (c.tp_state === "paid") return { label: "Booking confirmed", tone: "good" };
  if (c.tp_state === "processing") return { label: "Booking in progress", tone: "pending" };
  if (c.tp_state === "canceled") return { label: "Booking cancelled", tone: "bad" };
  return { label: `You opened ${partnerName(c.partner)} to book`, tone: "neutral" };
}

/** Adds the anonymous tracking code to a Travelpayouts link (keeping anything already on it). */
export function withSubId(url: string, subId: string | null | undefined): string {
  if (!subId || !/^tx[a-f0-9]{16}$/.test(subId)) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("sub_id", subId);
    return u.toString();
  } catch {
    return url;
  }
}

// ------------------------------------------------------------------ files

export const BOOKING_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const BOOKING_FILE_MAX_BYTES = 10 * 1024 * 1024;

/** Why a ticket file can't be kept, or null when it's fine. */
export function bookingFileProblem(file: { type: string; size: number }): string | null {
  if (!(BOOKING_FILE_TYPES as readonly string[]).includes(file.type)) {
    return "Use a PDF or a photo (JPG, PNG or WebP).";
  }
  if (file.size > BOOKING_FILE_MAX_BYTES) return "That file is over 10 MB.";
  if (file.size <= 0) return "That file is empty.";
  return null;
}

/** Storage path inside the private bucket: always the member's own folder, never their file name. */
export function bookingFilePath(userId: string, fileType: string, id: string = crypto.randomUUID()): string {
  const ext = fileType === "application/pdf" ? "pdf" : fileType === "image/png" ? "png" : fileType === "image/webp" ? "webp" : "jpg";
  return `${userId}/${id}.${ext}`;
}

/** File name kept only for display, trimmed to what the database accepts. */
export const displayFileName = (name: string) => name.replace(/[\u0000-\u001f]/g, "").trim().slice(-150) || "ticket";

// ------------------------------------------------------------------ dates

/** Upcoming first (soonest first), then undated, then past (most recent first). */
export function sortBookings<T extends Pick<TravelerBooking, "start_date" | "end_date" | "created_at">>(
  list: T[],
  today: string = new Date().toISOString().slice(0, 10),
): { upcoming: T[]; past: T[] } {
  const isPast = (b: T) => !!(b.end_date ?? b.start_date) && (b.end_date ?? b.start_date)! < today;
  const upcoming = list
    .filter((b) => !isPast(b))
    .sort((a, b) => {
      if (a.start_date && b.start_date) return a.start_date.localeCompare(b.start_date);
      if (a.start_date) return -1;
      if (b.start_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
  const past = list
    .filter(isPast)
    .sort((a, b) => (b.end_date ?? b.start_date)!.localeCompare((a.end_date ?? a.start_date)!));
  return { upcoming, past };
}

/** True for an https link on booking.com (stays are plain Booking.com links, logged without a code). */
export function isBookingComUrl(url: string | null | undefined): boolean {
  try {
    const u = new URL(String(url ?? ""));
    return u.protocol === "https:" && (u.hostname === "booking.com" || u.hostname.endsWith(".booking.com"));
  } catch {
    return false;
  }
}

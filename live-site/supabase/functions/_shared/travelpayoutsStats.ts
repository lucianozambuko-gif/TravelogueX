/**
 * Reading Travelpayouts' booking statistics (support.travelpayouts.com, "API of affiliate programs
 * booking statistics"): POST https://api.travelpayouts.com/statistics/v1/execute_query with the
 * X-Access-Token header. Each row is one booking ("action") with the sub_id that was on the link.
 *
 * Plain TypeScript with no Deno or browser imports, so the site's tests can check it too.
 */

export const TP_STATS_URL = "https://api.travelpayouts.com/statistics/v1/execute_query";
export const TP_FIELDS_URL = "https://api.travelpayouts.com/statistics/v1/get_fields_list";

/** The anonymous code log_partner_click puts on partner links: "tx" + 16 hex characters. */
export const TRAVELOGUEX_SUB_ID = /^tx[a-f0-9]{16}$/;

export type BookingState = "processing" | "paid" | "canceled";

export interface ActionUpdate {
  subId: string;
  actionId: string | null;
  state: BookingState | null;
  priceEur: number | null;
  bookedOn: string | null;
  updatedAt: string | null;
}

/** Travelpayouts' booking states; anything unknown is left unset rather than guessed. */
export function normaliseState(raw: unknown): BookingState | null {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "paid") return "paid";
  if (s === "processing") return "processing";
  if (s === "canceled" || s === "cancelled") return "canceled";
  return null;
}

/** The fields to ask for, limited to the ones the account's field list says exist. */
export function chooseFields(available: string[] | null): string[] {
  const wanted = ["action_id", "sub_id", "state", "price_eur", "date", "updated_at"];
  if (!available || available.length === 0) return wanted;
  const have = new Set(available);
  return wanted.filter((f) => have.has(f));
}

/** Field names from get_fields_list, whatever wrapper the answer comes in. */
export function fieldNames(json: unknown): string[] {
  const list = pickArray(json, ["fields", "results", "data"]);
  return list
    .map((f) => (typeof f === "string" ? f : (f as Record<string, unknown>)?.name ?? (f as Record<string, unknown>)?.field))
    .filter((f): f is string => typeof f === "string");
}

/** The rows of an execute_query answer. */
export function resultRows(json: unknown): Record<string, unknown>[] {
  return pickArray(json, ["results", "data", "rows", "items"]).filter(
    (r): r is Record<string, unknown> => !!r && typeof r === "object",
  );
}

function pickArray(json: unknown, keys: string[]): unknown[] {
  if (Array.isArray(json)) return json;
  if (json && typeof json === "object") {
    for (const k of keys) {
      const v = (json as Record<string, unknown>)[k];
      if (Array.isArray(v)) return v;
      if (v && typeof v === "object") {
        const inner = pickArray(v, keys);
        if (inner.length) return inner;
      }
    }
  }
  return [];
}

const toDate = (v: unknown) => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v ?? ""));
  return m ? m[1] : null;
};
const toTimestamp = (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** One report row as an update for our click, or null when the row isn't from a TravelogueX member's link. */
export function toActionUpdate(row: Record<string, unknown>): ActionUpdate | null {
  const subId = String(row.sub_id ?? "").trim().toLowerCase();
  if (!TRAVELOGUEX_SUB_ID.test(subId)) return null;
  // Only a euro price is kept, so a price in another currency is never shown as euros.
  const price = row.price_eur === undefined || row.price_eur === null || row.price_eur === "" ? NaN : Number(row.price_eur);
  return {
    subId,
    actionId: row.action_id === undefined || row.action_id === null ? null : String(row.action_id).slice(0, 100),
    state: normaliseState(row.state),
    priceEur: Number.isFinite(price) ? Math.round(price * 100) / 100 : null,
    bookedOn: toDate(row.date),
    updatedAt: toTimestamp(row.updated_at),
  };
}

/**
 * Several bookings can come from one click (e.g. a flight plus its return booked separately).
 * Keep one per click: a live booking beats a cancelled one, then the latest.
 */
export function latestPerSubId(updates: ActionUpdate[]): Map<string, ActionUpdate> {
  const rank = (u: ActionUpdate) => (u.state === "paid" ? 3 : u.state === "processing" ? 2 : u.state === "canceled" ? 1 : 0);
  const out = new Map<string, ActionUpdate>();
  for (const u of updates) {
    const prev = out.get(u.subId);
    if (!prev || rank(u) > rank(prev) || (rank(u) === rank(prev) && (u.updatedAt ?? "") > (prev.updatedAt ?? ""))) {
      out.set(u.subId, u);
    }
  }
  return out;
}

/** The body for execute_query: bookings dated on or after `since` (YYYY-MM-DD). */
export function statsQuery(fields: string[], since: string, offset = 0, limit = 1000) {
  return {
    fields,
    filters: [{ field: "date", op: "ge", value: since }],
    sort: { field: "date", order: "asc" },
    offset,
    limit,
  };
}

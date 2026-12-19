/**
 * Server-side prices for membership plans and priority slots.
 *
 * The browser shows prices, but it never decides what a member pays:
 * payfast-payment works out the amount here from the subscription_packages
 * table, and payfast-itn refuses to activate anything when PayFast settled
 * less than that amount.
 *
 * Keep INCLUDED_SLOTS in step with `includedSlots` in src/lib/plans.ts.
 */

/** payment_type values that buy a membership plan or priority slots. */
export const MEMBERSHIP_PAYMENT_TYPES = ["subscription", "priority", "bundle", "business", "agent"] as const;
export type MembershipPaymentType = (typeof MEMBERSHIP_PAYMENT_TYPES)[number];

export function isMembershipPaymentType(t: unknown): t is MembershipPaymentType {
  return typeof t === "string" && (MEMBERSHIP_PAYMENT_TYPES as readonly string[]).includes(t);
}

/** Priority slots each plan already includes in its price. */
export const INCLUDED_SLOTS: Record<MembershipPaymentType, number> = {
  subscription: 0,
  priority: 0,
  bundle: 1,
  business: 3,
  agent: 0,
};

/** The monthly Travel Agent plan, priced in its own row's currency (see agentMonthlyPrice). */
export const AGENT_PAYMENT_TYPE = "agent";

/** Which subscription_packages.package_type holds each yearly plan's own price (EUR). */
const PACKAGE_FOR: Record<Exclude<MembershipPaymentType, "agent">, "premium" | "priority" | "bundle" | "business"> = {
  subscription: "premium",
  priority: "priority",
  bundle: "bundle",
  business: "business",
};

/**
 * Lowest ZAR-per-EUR rate we accept when no stored expected amount exists
 * (payments started before expected amounts were recorded). Well under the
 * real rate, so honest payments pass and token payments (R1) are refused.
 */
export const MIN_ZAR_PER_EUR = 15;

/** Used only when the live rate can't be fetched; matches the browser's fallback. */
export const FALLBACK_ZAR_PER_EUR = 20;

export type PackagePrices = Partial<Record<"premium" | "priority" | "bundle" | "business", number>>;

/** Read active package prices (EUR) into a simple map. */
export function pricesFromRows(rows: Array<{ package_type: string; price: unknown }> | null | undefined): PackagePrices {
  const out: PackagePrices = {};
  for (const row of rows ?? []) {
    const value = Number(row.price);
    if (!Number.isFinite(value) || value < 0) continue;
    if (row.package_type === "premium" || row.package_type === "priority" ||
        row.package_type === "bundle" || row.package_type === "business") {
      out[row.package_type] = value;
    }
  }
  return out;
}

/**
 * Price in EUR for a plan or slot purchase, or null when a needed price is
 * missing or the slot count doesn't make sense for the purchase.
 */
export function expectedEurTotal(
  paymentType: MembershipPaymentType,
  slotCount: number,
  prices: PackagePrices,
): number | null {
  if (paymentType === "agent") return null; // priced by agentMonthlyPrice()
  const count = Number.isFinite(slotCount) && slotCount > 0 ? Math.floor(slotCount) : 0;
  if (paymentType === "priority" && count < 1) return null;

  const base = prices[PACKAGE_FOR[paymentType]];
  if (base === undefined) return null;

  if (paymentType === "subscription") return base;
  if (paymentType === "priority") return base * count;

  const extra = Math.max(0, count - INCLUDED_SLOTS[paymentType]);
  if (extra === 0) return base;
  const slotPrice = prices.priority;
  if (slotPrice === undefined) return null;
  return base + extra * slotPrice;
}

/**
 * The monthly Travel Agent plan's price, from its subscription_packages row
 * (package_type "agent"). Null until the plan is on sale: the row must be
 * active, priced above zero, and in ZAR or EUR.
 */
export function agentMonthlyPrice(
  rows: Array<{ package_type: string; price: unknown; currency?: unknown; is_active?: unknown }> | null | undefined,
): { amount: number; currency: "ZAR" | "EUR" } | null {
  const row = (rows ?? []).find((r) => r.package_type === "agent" && r.is_active !== false);
  if (!row) return null;
  const amount = Number(row.price);
  const currency = String(row.currency ?? "EUR").toUpperCase();
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (currency !== "ZAR" && currency !== "EUR") return null;
  return { amount, currency };
}

/** A ZAR or EUR price in rand at the given rate. */
export function priceInZar(price: { amount: number; currency: "ZAR" | "EUR" }, zarPerEur: number): number {
  return toCents(price.currency === "ZAR" ? price.amount : price.amount * zarPerEur);
}

/** Round to cents. */
export function toCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** True when PayFast settled at least the expected amount (1 cent leeway). */
export function isPaidInFull(amountGross: number, expected: number): boolean {
  return Number.isFinite(amountGross) && Number.isFinite(expected) && amountGross >= expected - 0.01;
}

/** Count the slots in a slots payload (array, JSON string or null). */
export function countSlots(slots: unknown): number {
  if (Array.isArray(slots)) return slots.length;
  if (typeof slots === "string" && slots.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(slots);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

/** Live EUR -> ZAR rate from the same source the browser uses. */
export async function fetchZarPerEur(fetchImpl: typeof fetch = fetch): Promise<number | null> {
  try {
    const res = await fetchImpl("https://open.er-api.com/v6/latest/EUR");
    if (!res.ok) return null;
    const json = await res.json();
    const rate = Number(json?.rates?.ZAR);
    return json?.result === "success" && Number.isFinite(rate) && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}

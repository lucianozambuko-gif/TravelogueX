/**
 * Server-side ZAR price for a consultancy session paid through PayFast.
 *
 * Sessions are priced in the consultant's own currency (EUR by default).
 * PayFast charges in ZAR, so payfast-payment converts the booked rate here
 * and saves the result in payment_intents; payfast-itn then refuses to mark
 * a session paid when PayFast settled less. Before this, the ZAR amount came
 * from the browser and only ZAR-priced sessions were checked.
 */

/** Offline fallback, units per 1 EUR. Kept in step with src/hooks/useFxRates.ts. */
export const FALLBACK_EUR_RATES: Record<string, number> = {
  EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.96, AUD: 1.65, CAD: 1.48, JPY: 170, ZAR: 20,
};

/**
 * Floor used for sessions whose payment started before expected amounts were
 * saved: 75% of the fallback conversion. Honest payments clear it easily;
 * token payments (R1) don't.
 */
export const LEGACY_FLOOR_SHARE = 0.75;

/** Live rates with EUR as the base, from the same source the browser uses. */
export async function fetchEurRates(fetchImpl: typeof fetch = fetch): Promise<Record<string, number> | null> {
  try {
    const res = await fetchImpl("https://open.er-api.com/v6/latest/EUR");
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.result !== "success" || !json?.rates) return null;
    return json.rates as Record<string, number>;
  } catch {
    return null;
  }
}

/** ZAR for one unit of `currency`, or null when the currency is unknown. */
export function zarPerUnit(currency: string, rates: Record<string, number> | null): number | null {
  const c = (currency || "EUR").toUpperCase();
  const pick = (table: Record<string, number> | null) => {
    const zar = Number(table?.ZAR);
    const unit = Number(table?.[c]);
    return Number.isFinite(zar) && zar > 0 && Number.isFinite(unit) && unit > 0 ? zar / unit : null;
  };
  return pick(rates) ?? pick(FALLBACK_EUR_RATES);
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** ZAR to charge for a session booked at `rate` in `currency`. */
export function sessionZarPrice(rate: number, currency: string, rates: Record<string, number> | null): number | null {
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const perUnit = zarPerUnit(currency, rates);
  return perUnit === null ? null : cents(rate * perUnit);
}

/** Lowest ZAR accepted for a session paid before expected amounts were saved. */
export function legacySessionFloor(rate: number, currency: string): number | null {
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if ((currency || "").toUpperCase() === "ZAR") return cents(rate);
  const perUnit = zarPerUnit(currency, null);
  return perUnit === null ? null : cents(rate * perUnit * LEGACY_FLOOR_SHARE);
}

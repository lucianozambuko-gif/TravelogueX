/**
 * One way to show a trip's total cost everywhere (cards, search results,
 * leaderboard, the trip page), so the figure a visitor sees on a card is the
 * same figure they see after opening the trip.
 *
 * A trip's cost is stored in the currency its author typed it in
 * (trips.cost_currency, "USD" for trips saved before that column existed).
 */

export const DEFAULT_TRIP_COST_CURRENCY = "USD";

/** Currencies an author can enter a trip cost in. */
export const TRIP_COST_CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "AUD", "CAD", "CHF", "JPY"] as const;

export function normaliseCostCurrency(ccy: string | null | undefined): string {
  const c = (ccy ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? c : DEFAULT_TRIP_COST_CURRENCY;
}

/** Rounds so cards read "ZAR 141,600" rather than "ZAR 141,592.37". */
export function roundTripCost(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 10000) return Math.round(n / 100) * 100;
  if (n >= 1000) return Math.round(n / 10) * 10;
  return Math.round(n);
}

/**
 * Converted, rounded and formatted cost, or "" when the author gave no cost.
 * `convert(amount, from)` and `format(amount)` come from useCurrency().
 */
export function formatTripCost(
  amount: number | null | undefined,
  currency: string | null | undefined,
  convert: (amount: number, from: string) => number,
  format: (amount: number) => string,
): string {
  const n = Number(amount) || 0;
  if (n <= 0) return "";
  return format(roundTripCost(convert(n, normaliseCostCurrency(currency))));
}

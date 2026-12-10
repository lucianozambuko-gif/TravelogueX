/**
 * Consultancy pricing rules — single source of truth for the platform
 * transaction fee and the minimum a consultant is allowed to charge per
 * session.
 *
 * Spec (EUR baseline — Wallet & Consultation Payment System v1):
 *   - Minimum charge:    €3.00 per session
 *   - Transaction fee:   2.5% of the gross session price
 *   - The fee is deducted from the consultant's payout and credited to the
 *     TravelogueX wallet as platform revenue.
 *
 * Non-EUR currencies are converted using fixed published rates. Minimums
 * are rounded UP so the EUR floor is always respected.
 */

export const SUPPORTED_CONSULTANCY_CURRENCIES = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "AUD",
  "CAD",
  "JPY",
  "ZAR",
] as const;

export type ConsultancyCurrency = (typeof SUPPORTED_CONSULTANCY_CURRENCIES)[number];

/** Labels shown in the consultancy currency pickers. */
export const CONSULTANCY_CURRENCY_LABELS: Record<ConsultancyCurrency, string> = {
  EUR: "EUR (€)",
  USD: "USD ($)",
  GBP: "GBP (£)",
  CHF: "CHF",
  AUD: "AUD (A$)",
  CAD: "CAD (C$)",
  JPY: "JPY (¥)",
  ZAR: "ZAR (R)",
};

export const isConsultancyCurrency = (c: unknown): c is ConsultancyCurrency =>
  typeof c === "string" && (SUPPORTED_CONSULTANCY_CURRENCIES as readonly string[]).includes(c);

/**
 * Pick a currency the consultancy picker can show. The site-wide display
 * currency can be anything (e.g. INR); if it is not supported for
 * consultancy rates, fall back so the picker never shows a blank value.
 */
export const toConsultancyCurrency = (
  c: string | null | undefined,
  fallback: ConsultancyCurrency = "EUR",
): ConsultancyCurrency => (isConsultancyCurrency(c) ? c : fallback);

// "1 EUR = X target". Conservative figures so the converted minimum never
// dips below the €3 EUR floor.
const EUR_PER_UNIT: Record<ConsultancyCurrency, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.86,
  CHF: 0.96,
  AUD: 1.65,
  CAD: 1.48,
  JPY: 170,
  ZAR: 20,
};

/**
 * Default platform transaction fee, as a fraction of the gross session
 * price. Admins can override the active rate at runtime via the
 * `consultation_fee_pct` setting in `withdrawal_settings`; functions below
 * accept an optional `feeRate` override to honor that admin value.
 */
export const PLATFORM_FEE_RATE = 0.025;
/** Minimum allowed session charge, in EUR. */
export const EUR_MIN_RATE = 3;

const ceil2 = (n: number) => Math.ceil(n * 100) / 100;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Conversion factor from EUR to the given currency. */
export const getEurRate = (currency: string): number => {
  const c = currency as ConsultancyCurrency;
  return EUR_PER_UNIT[c] ?? 1;
};

/** Format a fee rate (e.g. 0.025) as a human percentage string ("2.5%"). */
export const formatFeePct = (feeRate: number = PLATFORM_FEE_RATE): string =>
  `${(feeRate * 100).toFixed(feeRate * 100 % 1 === 0 ? 0 : 1)}%`;

/**
 * Human-readable note explaining how the EUR baseline was converted to the
 * consultant's chosen currency. Returns null for EUR.
 */
export const getConversionNote = (
  currency: string,
  feeRate: number = PLATFORM_FEE_RATE,
): string | null => {
  const c = currency as ConsultancyCurrency;
  if (c === "EUR") return null;
  const rate = EUR_PER_UNIT[c];
  if (!rate) return null;
  const eurToLocal = `€1 ≈ ${formatMoney(rate, currency)}`;
  return `Converted from EUR: ${eurToLocal}. Minimum is derived from the €${EUR_MIN_RATE} session floor; transaction fee is ${formatFeePct(feeRate)} of the session price.`;
};

/** Minimum allowed session rate in the given currency (>= €3 EUR). */
export const getMinRate = (currency: string): number => {
  const c = currency as ConsultancyCurrency;
  const rate = EUR_PER_UNIT[c] ?? 1;
  if (c === "JPY") return Math.ceil(EUR_MIN_RATE * rate);
  return ceil2(EUR_MIN_RATE * rate);
};

/**
 * Platform transaction fee deducted from a given gross session rate.
 * Defaults to 2.5%; admins may pass an override `feeRate` (fraction, e.g.
 * 0.03 for 3%). Rounded to two decimals (zero for JPY).
 */
export const getPlatformFee = (
  rate: number,
  currency: string,
  feeRate: number = PLATFORM_FEE_RATE,
): number => {
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  const fee = rate * feeRate;
  if (currency === "JPY") return Math.round(fee);
  return round2(fee);
};

/**
 * Net payout the consultant receives for a given gross rate, after the
 * platform transaction fee. Never returns less than zero.
 */
export const getPayout = (
  rate: number,
  currency: string,
  feeRate: number = PLATFORM_FEE_RATE,
): number => {
  const fee = getPlatformFee(rate, currency, feeRate);
  if (currency === "JPY") return Math.max(0, Math.round(rate - fee));
  return Math.max(0, round2(rate - fee));
};

/**
 * Validate a proposed rate. Returns null when valid, otherwise a user-facing
 * error message describing the violation.
 */
export const validateRate = (
  rate: number | null | undefined,
  currency: string,
): string | null => {
  if (rate === null || rate === undefined || Number.isNaN(rate)) {
    return "Please enter a session rate.";
  }
  const min = getMinRate(currency);
  if (rate < min) {
    return `Minimum rate is ${formatMoney(min, currency)} (≈ €${EUR_MIN_RATE}) per session.`;
  }
  return null;
};

export const formatMoney = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "JPY" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(currency === "JPY" ? 0 : 2)}`;
  }
};

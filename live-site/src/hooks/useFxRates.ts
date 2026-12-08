import { useQuery } from "@tanstack/react-query";

/**
 * Live FX rates with EUR as the base currency.
 * Source: open.er-api.com — free, no API key, refreshed daily.
 * Cached client-side for 6 hours via react-query + localStorage.
 */

export interface FxRates {
  base: "EUR";
  rates: Record<string, number>;     // e.g. { USD: 1.08, GBP: 0.86, ... }
  fetched_at: string;                // ISO timestamp
  fallback: boolean;                 // true when live fetch failed
}

const STORAGE_KEY = "fx_rates_eur_v1";
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

// Conservative offline fallback (kept in sync with consultancyPricing.ts EUR_PER_UNIT).
const FALLBACK_RATES: Record<string, number> = {
  EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.96, AUD: 1.65, CAD: 1.48, JPY: 170, ZAR: 20,
};

const readCache = (): FxRates | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FxRates;
    if (Date.now() - new Date(parsed.fetched_at).getTime() > SIX_HOURS_MS) return null;
    return parsed;
  } catch { return null; }
};

const writeCache = (data: FxRates) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
};

async function fetchEurRates(): Promise<FxRates> {
  const cached = readCache();
  if (cached) return cached;
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/EUR", { cache: "no-store" });
    if (!res.ok) throw new Error(`fx_http_${res.status}`);
    const json = await res.json();
    if (json.result !== "success" || !json.rates) throw new Error("fx_bad_payload");
    const data: FxRates = {
      base: "EUR",
      rates: json.rates,
      fetched_at: new Date().toISOString(),
      fallback: false,
    };
    writeCache(data);
    return data;
  } catch {
    return {
      base: "EUR",
      rates: FALLBACK_RATES,
      fetched_at: new Date().toISOString(),
      fallback: true,
    };
  }
}

export function useFxRates() {
  return useQuery({
    queryKey: ["fx-rates-eur"],
    queryFn: fetchEurRates,
    staleTime: SIX_HOURS_MS,
    gcTime: SIX_HOURS_MS,
    refetchOnWindowFocus: false,
  });
}

/** Convert an amount from `from` currency to `to` currency using EUR-based rates. */
export function convertAmount(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (!fromRate || !toRate) return amount; // best-effort: leave untouched
  // amount(from) -> EUR: amount / fromRate -> to: * toRate
  return (amount / fromRate) * toRate;
}

/** Convenience: convert any amount to EUR. */
export const toEur = (amount: number, from: string, rates: Record<string, number>): number =>
  convertAmount(amount, from, "EUR", rates);

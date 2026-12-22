import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { currencyForCountry } from "@/lib/countryCurrency";
import { useFxRates, convertAmount } from "@/hooks/useFxRates";

/**
 * Global active currency for the app.
 *
 *  - Auto-detected from the visitor's IP on first load via ipapi.co
 *    (free, no API key required).
 *  - User can override via the header CurrencySwitcher; the choice is
 *    persisted in localStorage and wins over auto-detection.
 *  - All price-displaying components should convert their stored amount
 *    (in whatever currency it was stored — usually EUR) to the active
 *    currency via `convert()` and render with `format()`.
 *
 * The base for FX conversion is EUR (provided by useFxRates).
 */

interface GeoInfo {
  country: string | null;     // ISO2
  currency: string;           // ISO-4217
  source: "ip" | "locale" | "fallback";
}

interface CurrencyCtx {
  /** Currency the visitor will see throughout the app. */
  currency: string;
  /** Currency for where the visitor is browsing from (ignores any manual choice). */
  detectedCurrency: string;
  /** ISO2 country code we believe the visitor is browsing from. */
  country: string | null;
  /** True when the user manually overrode the auto-detected currency. */
  isOverride: boolean;
  /** Switch currency manually (persisted to localStorage). */
  setCurrency: (ccy: string) => void;
  /** Revert to the auto-detected currency. */
  resetCurrency: () => void;
  /** Convert an amount from any currency into the active display currency. */
  convert: (amount: number, from: string) => number;
  /** Convert amount into ZAR — used at PayFast checkout (ZAR-only merchant). */
  toZar: (amount: number, from: string) => number;
  /** Format an amount in the given currency using Intl. */
  format: (amount: number, ccy?: string) => string;
  /** True when live rates can convert into this currency. */
  hasRate: (ccy: string) => boolean;
  /** Are FX rates ready? */
  ready: boolean;
  /** True if rates are the offline fallback (rather than live). */
  fxFallback: boolean;
}

const STORAGE_KEY = "tx_currency_override_v1";

const detectFromLocale = (): string => {
  try {
    const lang = navigator.language || "en-US";
    const region = lang.split("-")[1];
    if (region) return currencyForCountry(region);
  } catch { /* ignore */ }
  return "USD";
};

async function detectGeo(): Promise<GeoInfo> {
  // ipapi.co free tier: 1000/day per IP. Returns JSON incl. country_code & currency.
  try {
    const res = await fetch("https://ipapi.co/json/", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      const iso2 = (j?.country_code || j?.country || "").toUpperCase() || null;
      const currency = (j?.currency || (iso2 ? currencyForCountry(iso2) : null) || "USD").toUpperCase();
      return { country: iso2, currency, source: "ip" };
    }
  } catch { /* fall through */ }
  return { country: null, currency: detectFromLocale(), source: "locale" };
}

const formatMoney = (amount: number, ccy: string): string => {
  try {
    const zeroDecimal = ["JPY", "KRW", "VND", "IDR", "HUF", "CLP", "ISK", "XOF", "XAF", "XPF", "RWF", "UGX", "VUV", "DJF", "BIF", "KMF", "GNF"].includes(ccy);
    // Whole amounts show no cents ("$5"); anything else shows both digits
    // ("ZAR 663.90", not "ZAR 663.9").
    const whole = Math.abs(amount - Math.round(amount)) < 0.005;
    const digits = zeroDecimal || whole ? 0 : 2;
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: ccy,
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${ccy} ${amount.toFixed(2)}`;
  }
};

const Ctx = createContext<CurrencyCtx | null>(null);

export const CurrencyProvider = ({ children }: { children: React.ReactNode }) => {
  // Manual override (persisted)
  const [override, setOverride] = useState<string | null>(() => {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  });

  // Auto-detect via IP geolocation (cached for the session)
  const { data: geo } = useQuery({
    queryKey: ["geo-currency"],
    queryFn: detectGeo,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: fx, isLoading: fxLoading } = useFxRates();

  const detectedCurrency = geo?.currency || detectFromLocale();
  const currency = override || detectedCurrency;
  const country = geo?.country ?? null;

  const setCurrency = useCallback((ccy: string) => {
    const up = ccy.toUpperCase();
    setOverride(up);
    try { localStorage.setItem(STORAGE_KEY, up); } catch { /* ignore */ }
  }, []);

  const resetCurrency = useCallback(() => {
    setOverride(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  const convert = useCallback((amount: number, from: string): number => {
    if (!fx?.rates) return amount;
    return convertAmount(amount, (from || "EUR").toUpperCase(), currency, fx.rates);
  }, [fx, currency]);

  const toZar = useCallback((amount: number, from: string): number => {
    if (!fx?.rates) return amount;
    return convertAmount(amount, (from || "EUR").toUpperCase(), "ZAR", fx.rates);
  }, [fx]);

  const hasRate = useCallback((ccy: string) => !!fx?.rates?.[ccy.toUpperCase()], [fx]);

  const format = useCallback((amount: number, ccy?: string) => {
    return formatMoney(amount, (ccy || currency).toUpperCase());
  }, [currency]);

  const value = useMemo<CurrencyCtx>(() => ({
    currency,
    detectedCurrency,
    country,
    isOverride: !!override,
    setCurrency,
    resetCurrency,
    convert,
    toZar,
    format,
    hasRate,
    ready: !fxLoading && !!fx?.rates,
    fxFallback: !!fx?.fallback,
  }), [currency, detectedCurrency, country, override, setCurrency, resetCurrency, convert, toZar, format, hasRate, fxLoading, fx]);

  // Surface the active currency on <html data-currency> for debugging.
  useEffect(() => {
    try { document.documentElement.setAttribute("data-currency", currency); } catch { /* ignore */ }
  }, [currency]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useCurrency = (): CurrencyCtx => {
  const ctx = useContext(Ctx);
  if (!ctx) {
    // Safe no-op fallback so components don't crash if rendered outside the provider
    // (e.g. during isolated tests).
    return {
      currency: "EUR",
      detectedCurrency: "EUR",
      country: null,
      isOverride: false,
      setCurrency: () => {},
      resetCurrency: () => {},
      convert: (a) => a,
      toZar: (a) => a,
      format: (a, c) => formatMoney(a, c || "EUR"),
      hasRate: (c) => c.toUpperCase() === "EUR",
      ready: false,
      fxFallback: true,
    };
  }
  return ctx;
};

/** Convenience: convert an amount stored in EUR into the active display currency, formatted. */
export const useFormatFromEur = () => {
  const { convert, format } = useCurrency();
  return (eurAmount: number) => format(convert(eurAmount, "EUR"));
};

/** Format an amount priced in `currency` (e.g. a plan's ZAR price) in the visitor's active currency. */
export const useFormatFrom = (currency: string) => {
  const { convert, format } = useCurrency();
  return (amount: number) => format(convert(amount, currency));
};

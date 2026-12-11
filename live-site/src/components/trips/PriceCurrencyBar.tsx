import { Coins, MapPin } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCurrency } from "@/contexts/CurrencyContext";
import { COMMON_CURRENCIES, currencyForCountryName } from "@/lib/countryCurrency";

interface Props {
  /** Countries the trip visits, used to offer each one's local currency. */
  countries?: string[];
}

/**
 * "View prices in" bar for AI trip plans. Defaults to the visitor's own
 * currency (detected from where they browse from), offers each destination's
 * local currency as a one-tap chip, and any other currency from the list.
 * The choice is shared with the header switcher, so it sticks site-wide.
 */
const PriceCurrencyBar = ({ countries = [] }: Props) => {
  const { currency, detectedCurrency, setCurrency, resetCurrency, hasRate } = useCurrency();

  const local: { code: string; country: string }[] = [];
  for (const c of countries) {
    const code = currencyForCountryName(c);
    if (code && hasRate(code) && !local.some((l) => l.code === code)) local.push({ code, country: c });
  }

  const options = Array.from(
    new Set([detectedCurrency, ...local.map((l) => l.code), ...COMMON_CURRENCIES.map((c) => c.code)]),
  ).filter((c) => c === currency || hasRate(c));
  const label = (code: string) => COMMON_CURRENCIES.find((c) => c.code === code)?.label ?? code;

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors min-h-[32px] ${
      active
        ? "border-[#F97316] bg-[#F97316] text-white"
        : "border-border bg-background text-foreground hover:border-[#F97316] hover:text-[#F97316]"
    }`;

  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Coins className="h-4 w-4 text-[#F97316]" />
        <p className="text-sm font-semibold text-foreground">View prices in</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chip(currency === detectedCurrency)} onClick={resetCurrency}>
          {/* Detected from where the visitor browses from; the header choice shows in the list. */}
          <MapPin className="h-3 w-3" /> Where you are · {detectedCurrency}
        </button>
        {local
          .filter((l) => l.code !== detectedCurrency)
          .map((l) => (
            <button key={l.code} type="button" className={chip(currency === l.code)} onClick={() => setCurrency(l.code)}>
              <MapPin className="h-3 w-3" /> {l.country} · {l.code}
            </button>
          ))}
        <Select value={currency} onValueChange={setCurrency}>
          <SelectTrigger className="h-8 w-[150px] text-xs" aria-label="Other currency">
            <SelectValue placeholder="Other currency" />
          </SelectTrigger>
          <SelectContent>
            {options.map((c) => (
              <SelectItem key={c} value={c} className="text-xs">
                {c} · {label(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Prices are based on what things cost locally at each destination, converted at today's exchange rate.
      </p>
    </div>
  );
};

export default PriceCurrencyBar;

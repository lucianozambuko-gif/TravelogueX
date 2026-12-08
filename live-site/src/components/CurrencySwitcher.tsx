import { Coins, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrency } from "@/contexts/CurrencyContext";
import { COMMON_CURRENCIES, countryForCurrency } from "@/lib/countryCurrency";

const flagFor = (ccy: string) => {
  const iso2 = countryForCurrency(ccy);
  if (!iso2) return null;
  return (
    <img
      src={`https://flagcdn.com/w20/${iso2.toLowerCase()}.png`}
      alt=""
      width={16}
      height={12}
      loading="lazy"
      className="inline-block rounded-[2px] mr-2"
    />
  );
};

interface Props {
  /** Render a compact icon-only trigger (for the header). Default true. */
  compact?: boolean;
}

const CurrencySwitcher = ({ compact = true }: Props) => {
  const { currency, setCurrency, resetCurrency, isOverride, country } = useCurrency();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "sm" : "default"}
          className="text-muted-foreground hover:text-foreground font-body gap-1.5 px-2"
          aria-label="Change currency"
        >
          <Coins className="h-4 w-4" />
          <span className="text-xs font-semibold tabular-nums">{currency}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-h-[60vh] overflow-y-auto">
        <DropdownMenuLabel className="text-xs">
          Display currency
          {country && (
            <span className="block text-[10px] font-normal text-muted-foreground mt-0.5">
              Detected from {country} · prices convert at live rates
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {COMMON_CURRENCIES.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onSelect={() => setCurrency(c.code)}
            className={`text-xs ${c.code === currency ? "bg-accent/10 text-accent font-semibold" : ""}`}
          >
            {flagFor(c.code)}
            <span className="tabular-nums w-10">{c.code}</span>
            <span className="text-muted-foreground truncate">{c.label}</span>
          </DropdownMenuItem>
        ))}
        {isOverride && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={resetCurrency} className="text-xs text-muted-foreground">
              <RotateCcw className="h-3 w-3 mr-2" />
              Reset to auto-detected
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default CurrencySwitcher;

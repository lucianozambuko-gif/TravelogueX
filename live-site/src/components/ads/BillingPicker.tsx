import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adPriceCents, rand, type AdModel, type AdPackage } from "@/lib/ads";

export interface Billing {
  model: AdModel;
  weeks: number;
  clicks: number;
}

export const DEFAULT_BILLING: Billing = { model: "monthly", weeks: 4, clicks: 500 };

const MODELS: { id: AdModel; label: string; hint: string }[] = [
  { id: "monthly", label: "1 month", hint: "Runs for one month, then stops." },
  { id: "annual", label: "1 year", hint: "12 months for the price of 10." },
  { id: "campaign", label: "By the week", hint: "Choose 1 to 52 weeks." },
  { id: "clicks", label: "By the click", hint: "Runs until your clicks are used, for up to a year." },
];

const clamp = (value: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(value)) || min));

interface BillingPickerProps {
  value: Billing;
  onChange: (b: Billing) => void;
  /** A running ad keeps to time or clicks, so only matching choices are offered. */
  only?: "time" | "clicks";
}

export const BillingPicker = ({ value, onChange, only }: BillingPickerProps) => {
  const models = MODELS.filter((m) => !only || (only === "clicks") === (m.id === "clicks"));
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="How you pay" className="flex flex-wrap gap-2">
        {models.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={value.model === m.id}
            onClick={() => onChange({ ...value, model: m.id })}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              value.model === m.id ? "border-accent bg-accent text-accent-foreground" : "border-border hover:border-accent/50"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{MODELS.find((m) => m.id === value.model)!.hint}</p>
      {value.model === "campaign" && (
        <div className="flex items-center gap-3">
          <Label htmlFor="ad-weeks">Weeks</Label>
          <Input
            id="ad-weeks" type="number" min={1} max={52} className="w-24" value={value.weeks || ""}
            onChange={(e) => onChange({ ...value, weeks: Number(e.target.value) })}
            onBlur={(e) => onChange({ ...value, weeks: clamp(e.target.value, 1, 52) })}
          />
        </div>
      )}
      {value.model === "clicks" && (
        <div className="flex items-center gap-3">
          <Label htmlFor="ad-clicks">Clicks</Label>
          <Input
            id="ad-clicks" type="number" min={100} max={10000} step={100} className="w-28" value={value.clicks || ""}
            onChange={(e) => onChange({ ...value, clicks: Number(e.target.value) })}
            onBlur={(e) => onChange({ ...value, clicks: clamp(e.target.value, 100, 10000) })}
          />
        </div>
      )}
    </div>
  );
};

/** The total for one package, with the minimum order explained when it applies. */
export const BillingTotal = ({ pkg, billing, minOrder }: { pkg: AdPackage; billing: Billing; minOrder: number }) => {
  const total = adPriceCents(pkg, billing.model, billing.weeks, billing.clicks, minOrder);
  const plain = adPriceCents(pkg, billing.model, billing.weeks, billing.clicks, 0);
  return (
    <div>
      <p className="font-display text-3xl font-bold text-foreground">{rand(total)}</p>
      <p className="text-xs text-muted-foreground">
        {total > plain
          ? `The smallest order is ${rand(minOrder)}.`
          : { monthly: "for 1 month", annual: "for 1 year", campaign: `${rand(pkg.weekly_cents)} a week`, clicks: `${rand(pkg.click_cents)} a click` }[billing.model]}
      </p>
    </div>
  );
};

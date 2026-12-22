import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BedDouble,
  Calendar as CalendarIcon,
  Check,
  Loader2,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { POPULAR_DESTINATIONS } from "@/lib/accommodations";
import { addDays, nightsBetween } from "@/lib/stayDates";

const STEPS = [
  { id: "where", label: "Where", icon: MapPin },
  { id: "when", label: "When", icon: CalendarIcon },
  { id: "who", label: "Who", icon: Users },
  { id: "review", label: "Search", icon: Search },
] as const;
type StepIndex = 0 | 1 | 2 | 3;
const LAST: StepIndex = 3;

function todayIso() {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
}

const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime())
    ? "Not set"
    : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface StaysSearchStepsProps {
  destination: string;
  onDestinationChange: (v: string) => void;
  checkin: string;
  onCheckinChange: (v: string) => void;
  checkout: string;
  onCheckoutChange: (v: string) => void;
  adults: number;
  onAdultsChange: (v: number) => void;
  children: number;
  onChildrenChange: (v: number) => void;
  childrenAges: number[];
  onChildrenAgesChange: (a: number[]) => void;
  rooms: number;
  onRoomsChange: (v: number) => void;
  /** The currency picker, shared with the flights search. */
  currencyField: ReactNode;
  busy: boolean;
  /** Opens the partner search. Called straight from the button's click so the new tab isn't blocked. */
  onSearch: () => void;
  /** Shown under the search button once a partner site was opened. */
  partnerNote?: ReactNode;
  /** Shown on the last step, under the search: e.g. adding flights to the trip. */
  extras?: ReactNode;
}

/**
 * The stays search as four short steps (where, when, who, then a summary with the search button),
 * so it is easy to fill in on a phone. The progress bar lets visitors jump back to any step.
 */
export default function StaysSearchSteps(p: StaysSearchStepsProps) {
  const [step, setStep] = useState<StepIndex>(0);
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const firstStepRender = useRef(true);

  // On a phone the next step can start below the fold, so bring the card's top back into view.
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    const el = cardRef.current;
    if (!el || typeof window === "undefined") return;
    const top = el.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.4) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  const nights = nightsBetween(p.checkin, p.checkout);

  /** Why the visitor can't move on from a step yet, or null when it's complete. */
  function problem(i: StepIndex): string | null {
    if (i === 0 && !p.destination.trim()) return "Type a destination or pick one of the popular places.";
    if (i === 1) {
      if (!p.checkin || !p.checkout) return "Choose your check-in and check-out dates.";
      if (p.checkin < todayIso()) return "Check-in can't be in the past.";
      if (nights < 1) return "Check-out needs to be at least one night after check-in.";
    }
    return null;
  }

  function goTo(target: StepIndex) {
    // Moving forward checks each step on the way; moving back is always allowed.
    for (let i = 0; i < target; i++) {
      const why = problem(i as StepIndex);
      if (why) {
        setStep(i as StepIndex);
        setError(why);
        return;
      }
    }
    setError(null);
    setStep(target);
  }
  const next = () => goTo(Math.min(LAST, step + 1) as StepIndex);
  const back = () => {
    setError(null);
    setStep(Math.max(0, step - 1) as StepIndex);
  };

  function changeCheckin(v: string) {
    p.onCheckinChange(v);
    // Keep check-out after check-in, keeping the same stay length when the dates move.
    if (v && (!p.checkout || p.checkout <= v)) p.onCheckoutChange(addDays(v, Math.max(1, nights)));
    setError(null);
  }

  const travellers = p.adults + p.children;

  return (
    <div ref={cardRef} className="scroll-mt-24">
      <Progress step={step} onJump={goTo} />

      <div className="mt-5 min-h-[16rem]">
        {step === 0 && (
          <StepBody title="Where are you going?" hint="A city, region or landmark.">
            <Label htmlFor="stay-destination" className="sr-only">Destination</Label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="stay-destination"
                value={p.destination}
                onChange={(e) => {
                  p.onDestinationChange(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    next();
                  }
                }}
                placeholder="e.g. Cape Town"
                className="h-14 pl-11 text-base"
                list="popular-destinations"
                autoComplete="off"
                enterKeyHint="next"
              />
            </div>
            <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Popular destinations</p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible">
              {POPULAR_DESTINATIONS.slice(0, 14).map((d) => {
                const picked = p.destination === d.label;
                return (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => {
                      p.onDestinationChange(d.label);
                      setError(null);
                      setStep(1);
                    }}
                    aria-pressed={picked}
                    className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm transition ${
                      picked
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/10"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </StepBody>
        )}

        {step === 1 && (
          <StepBody title="When are you staying?" hint={p.destination ? `Your dates in ${p.destination}.` : undefined}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DateInput id="stay-checkin" label="Check-in" value={p.checkin} min={todayIso()} onChange={changeCheckin} />
              <DateInput
                id="stay-checkout"
                label="Check-out"
                value={p.checkout}
                min={p.checkin ? addDays(p.checkin, 1) : todayIso()}
                onChange={(v) => {
                  p.onCheckoutChange(v);
                  setError(null);
                }}
              />
            </div>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-medium">
              <BedDouble className="h-4 w-4 text-primary" />
              {nights > 0 ? plural(nights, "night") : "Pick a check-out after check-in"}
            </p>
          </StepBody>
        )}

        {step === 2 && (
          <StepBody title="Who's coming?" hint="Tell us how many people and rooms.">
            <div className="divide-y divide-border rounded-xl border border-border bg-background/40">
              <Stepper label="Adults" sub="Age 18 or over" value={p.adults} min={1} max={9} onChange={p.onAdultsChange} />
              <Stepper label="Children" sub="Age 0 to 17" value={p.children} min={0} max={8} onChange={p.onChildrenChange} />
              <Stepper label="Rooms" value={p.rooms} min={1} max={8} onChange={p.onRoomsChange} />
            </div>
            {p.children > 0 && <ChildAges ages={p.childrenAges} onChange={p.onChildrenAgesChange} />}
          </StepBody>
        )}

        {step === 3 && (
          <StepBody title="Ready to search" hint="Check your trip, then search our partners for live prices.">
            <dl className="divide-y divide-border rounded-xl border border-border bg-background/40">
              <SummaryRow label="Where" value={p.destination} onEdit={() => goTo(0)} />
              <SummaryRow
                label="When"
                value={`${fmtDate(p.checkin)} to ${fmtDate(p.checkout)} · ${plural(nights, "night")}`}
                onEdit={() => goTo(1)}
              />
              <SummaryRow
                label="Who"
                value={`${plural(p.adults, "adult")}${p.children ? `, ${plural(p.children, "child", "children")}` : ""} · ${plural(p.rooms, "room")}`}
                onEdit={() => goTo(2)}
              />
            </dl>
            <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-end">
              {p.currencyField}
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>Live prices, availability and payment are on the partner's own site.</span>
              </p>
            </div>
            <Button size="lg" className="mt-5 h-14 w-full text-base" onClick={p.onSearch} disabled={p.busy}>
              {p.busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              Search stays{travellers ? ` for ${plural(travellers, "guest")}` : ""}
            </Button>
            {p.partnerNote}
          </StepBody>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {step < LAST && (
        <div className="mt-5 flex gap-3">
          {step > 0 && (
            <Button variant="outline" size="lg" className="h-12 flex-1 sm:flex-none" onClick={back}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          )}
          <Button size="lg" className="h-12 flex-[2] sm:ml-auto sm:flex-none sm:px-8" onClick={next}>
            {step === LAST - 1 ? "Review trip" : "Next"} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
      {step === LAST && (
        <div className="mt-3">
          <Button variant="ghost" className="h-11" onClick={back}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </div>
      )}

      {step === LAST && p.extras}
    </div>
  );
}

function Progress({ step, onJump }: { step: StepIndex; onJump: (s: StepIndex) => void }) {
  return (
    <nav aria-label="Search steps">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:sr-only">
        Step {step + 1} of {STEPS.length}: {STEPS[step].label}
      </p>
      <ol className="mt-2 grid grid-cols-4 gap-2 sm:mt-0">
        {STEPS.map(({ id, label, icon: Icon }, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onJump(i as StepIndex)}
                aria-current={current ? "step" : undefined}
                className="group flex w-full flex-col items-stretch gap-2 text-left"
              >
                <span
                  className={`h-1.5 rounded-full transition-colors ${done || current ? "bg-primary" : "bg-border group-hover:bg-primary/40"}`}
                />
                <span
                  className={`hidden items-center gap-2 text-sm font-medium sm:flex ${current ? "text-foreground" : "text-muted-foreground"}`}
                >
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full text-xs ${
                      done ? "bg-primary text-primary-foreground" : current ? "bg-primary/20 text-primary ring-1 ring-primary" : "bg-muted"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  {label}
                </span>
                <span className="sr-only sm:hidden">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepBody({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-display text-2xl font-semibold leading-tight">{title}</h3>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function DateInput({
  id,
  label,
  value,
  min,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  min?: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={id} className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      <div className="relative mt-1">
        <CalendarIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} className="h-14 pl-11 text-base" />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{value ? fmtDate(value) : ""}</p>
    </div>
  );
}

function Stepper({
  label,
  sub,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  sub?: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div>
        <p className="font-medium">{label}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Fewer ${label.toLowerCase()}`}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-6 text-center text-lg font-semibold tabular-nums" aria-live="polite" aria-label={`${label}: ${value}`}>
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`More ${label.toLowerCase()}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ChildAges({ ages, onChange }: { ages: number[]; onChange: (a: number[]) => void }) {
  return (
    <div className="mt-4 rounded-xl border border-dashed border-border bg-background/40 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Age of each child at check-out</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ages.map((age, i) => (
          <div key={i}>
            <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Baby className="h-3.5 w-3.5" /> Child {i + 1}
            </Label>
            <Select
              value={String(age)}
              onValueChange={(v) => {
                const next = [...ages];
                next[i] = Number(v);
                onChange(next);
              }}
            >
              <SelectTrigger className="mt-1 h-11 bg-card" aria-label={`Age of child ${i + 1}`}><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 18 }).map((_, a) => (
                  <SelectItem key={a} value={String(a)}>{a === 0 ? "Under 1" : `${a} years`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
        <dd className="truncate font-medium">{value || "Not set"}</dd>
      </div>
      <Button variant="ghost" size="sm" className="h-11 shrink-0" onClick={onEdit} aria-label={`Change ${label.toLowerCase()}`}>
        <Pencil className="h-4 w-4" /> Change
      </Button>
    </div>
  );
}

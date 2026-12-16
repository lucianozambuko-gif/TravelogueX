import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Search,
  MapPin,
  Users,
  Calendar as CalendarIcon,
  HandHeart,
  ExternalLink,
  Info,
  BedDouble,
  Shield,
  Sparkles,
  Baby,
  ChevronDown,
  Plane,
  Car,
  Ticket,
  Loader2,
  ArrowRight,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import HostStaysSection from "@/components/community/HostStaysSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { POPULAR_DESTINATIONS } from "@/lib/accommodations";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  airlineLogoUrl,
  fetchFlightPrices,
  formatDuration,
  openFare,
  openPartnerSearch,
  searchPlaces,
  type PlaceOption,
  type FlightPricesAnswer,
  type PartnerLink,
  type SearchFields,
  type SearchKind,
} from "@/lib/partnerSearch";

// v2: the old key held "USD" for everyone, written before the header currency was read.
const CURRENCY_STORAGE_KEY = "tx.accommodation.currency.v2";
const CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY"] as const;
type Currency = (typeof CURRENCIES)[number];
const isCurrency = (c: string | null | undefined): c is Currency => !!c && (CURRENCIES as readonly string[]).includes(c);

const LOCALE_CURRENCY: Record<string, Currency> = {
  US: "USD", CA: "CAD", GB: "GBP", AU: "AUD", JP: "JPY", ZA: "ZAR",
  FR: "EUR", DE: "EUR", IT: "EUR", ES: "EUR", PT: "EUR", NL: "EUR", IE: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
};

/** Stored choice first, then the currency picked in the site header, then the browser's region. */
function detectCurrency(siteCurrency?: string): Currency {
  if (typeof window === "undefined") return "USD";
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isCurrency(stored)) return stored;
    const site = siteCurrency?.toUpperCase();
    if (isCurrency(site)) return site;
    const region = new Intl.Locale(navigator.language || "en-US").maximize().region || "US";
    return LOCALE_CURRENCY[region] ?? "USD";
  } catch {
    return "USD";
  }
}

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const TABS: { id: SearchKind; label: string; icon: typeof BedDouble }[] = [
  { id: "stays", label: "Stays", icon: BedDouble },
  { id: "flights", label: "Flights", icon: Plane },
  { id: "cars", label: "Car rentals", icon: Car },
  { id: "attractions", label: "Attractions", icon: Ticket },
];
const isTab = (t: string | null): t is SearchKind => TABS.some((x) => x.id === t);

const ACCOMMODATION_FAQ: { q: string; a: string }[] = [
  {
    q: "Who handles my booking and payment?",
    a: "Hotel, flight, car rental and attraction searches open on our travel partners' own sites, which show the live prices and handle the booking and payment. TravelogueX never sees your card details. Stays from local hosts are arranged directly with the host through Messages.",
  },
  {
    q: "Is the price the same as booking directly?",
    a: "Yes. You book on the partner's own site at its own price. TravelogueX may earn a commission through Travelpayouts when you book, at no extra cost to you.",
  },
  {
    q: "Can I cancel or change my reservation?",
    a: "Cancellations and changes are handled by the partner you booked with, through your confirmation email or your account on their site.",
  },
  {
    q: "Where do the flight prices come from?",
    a: "They are recent fares that Aviasales found for your route. Prices change often, so the partner's site shows the live price before you pay.",
  },
  {
    q: "Does TravelogueX offer community-based tourism stays too?",
    a: "Yes. Stays from local hosts appear above the partner search, and the Community Tourism directory lists village cooperatives, women-led guesthouses and local operators whose income stays in the community.",
  },
  {
    q: "Which currency will I be charged in?",
    a: "The partner charges in the currency shown at its checkout. The currency you pick here is used for the search and for the flight prices shown on this page.",
  },
];

export default function AccommodationPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: SearchKind = isTab(tabParam) ? tabParam : "stays";
  const setTab = (t: SearchKind) => {
    const next = new URLSearchParams(params);
    if (t === "stays") next.delete("tab");
    else next.set("tab", t);
    setParams(next, { replace: true });
  };

  // ─── Shared search state (the stay dates carry over to flights and car rentals) ───
  const [destination, setDestinationText] = useState("");
  const [origin, setOriginText] = useState("");
  // Airport or city codes, set when a visitor picks a suggestion; typing again clears them.
  const [originCode, setOriginCode] = useState<string | undefined>();
  const [destinationCode, setDestinationCode] = useState<string | undefined>();
  const setOrigin = (v: string) => {
    setOriginText(v);
    setOriginCode(undefined);
  };
  const setDestination = (v: string) => {
    setDestinationText(v);
    setDestinationCode(undefined);
  };
  const pickOrigin = (p: PlaceOption) => {
    setOriginText(placeLabel(p));
    setOriginCode(p.code);
  };
  const pickDestination = (p: PlaceOption) => {
    setDestinationText(placeLabel(p));
    setDestinationCode(p.code);
  };
  const [checkin, setCheckin] = useState(todayPlus(14));
  const [checkout, setCheckout] = useState(todayPlus(17));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [childrenAges, setChildrenAges] = useState<number[]>([]);
  const [rooms, setRooms] = useState(1);
  const [currency, setCurrencyState] = useState<Currency>(() => detectCurrency());
  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, c);
    } catch {
      /* private browsing: the choice lasts for this visit only */
    }
  };
  const [oneWay, setOneWay] = useState(false);

  // Follows the currency picked in the site header, unless the visitor chose one on this page.
  const { currency: siteCurrency } = useCurrency();
  useEffect(() => { setCurrencyState(detectCurrency(siteCurrency)); }, [siteCurrency]);
  useEffect(() => {
    setChildrenAges((prev) => {
      if (prev.length === children) return prev;
      if (prev.length < children) return [...prev, ...Array.from({ length: children - prev.length }, () => 8)];
      return prev.slice(0, children);
    });
  }, [children]);

  const [opening, setOpening] = useState<SearchKind | null>(null);
  const [lastLink, setLastLink] = useState<Partial<Record<SearchKind, PartnerLink>>>({});
  const [fares, setFares] = useState<FlightPricesAnswer | null>(null);
  const [faresLoading, setFaresLoading] = useState(false);

  const fields = (kind: SearchKind): SearchFields => ({
    kind,
    destination,
    origin,
    checkin,
    checkout: kind === "flights" && oneWay ? "" : checkout,
    adults,
    children,
    childrenAges,
    rooms,
    currency,
    ...(kind === "flights" ? { originCode, destinationCode } : {}),
  });

  async function search(kind: SearchKind) {
    setOpening(kind);
    try {
      const link = await openPartnerSearch(fields(kind), !!user);
      setLastLink((m) => ({ ...m, [kind]: link }));
    } finally {
      setOpening(null);
    }
  }

  async function showFares() {
    if (!origin.trim() || !destination.trim()) return;
    setFaresLoading(true);
    try {
      setFares(await fetchFlightPrices(fields("flights")));
    } finally {
      setFaresLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">Accommodation &amp; More</h1>
          <Button asChild variant="outline">
            <Link to="/ai-trip-builder">
              <Sparkles className="h-4 w-4" /> Plan this destination with AI
            </Link>
          </Button>
        </div>
        <Link
          to="/community-tourism"
          className="group mt-5 flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
              <HandHeart className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">Support Community-Based Tourism</h2>
              <p className="text-sm text-muted-foreground">
                Beyond hotels, meet the village cooperatives, women-led ventures and local operators whose income stays in
                the community.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground group-hover:brightness-105">
            Find a community-based tourism
          </span>
        </Link>

        <div role="tablist" aria-label="What are you looking for?" className="mt-6 flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                tab === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/50"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 border-y-2 border-primary/30 bg-muted/70">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          {tab === "stays" && (
            <>
              <PanelIntro
                icon={<BedDouble className="h-4 w-4" />}
                kicker="Accommodation"
                title="Find where you'll sleep tonight, or next season."
                text="Search hotels, apartments, guesthouses, villas and more worldwide on our travel partners' sites, with live prices and secure checkout."
              />
              <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] md:p-5">
                <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                  <Field label="Destination" icon={<MapPin />}>
                    <Input
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="City, region or landmark"
                      className="h-11 pl-9"
                      list="popular-destinations"
                    />
                  </Field>
                  <DateField label="Check-in" value={checkin} onChange={setCheckin} />
                  <DateField label="Check-out" value={checkout} onChange={setCheckout} />
                  <NumberField label="Adults" icon={<Users />} value={adults} min={1} max={9} onChange={setAdults} />
                  <div className="flex items-end">
                    <SearchButton busy={opening === "stays"} onClick={() => search("stays")}>Search stays</SearchButton>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-4">
                  <NumberField label="Children" value={children} min={0} max={8} onChange={setChildren} />
                  <NumberField label="Rooms" icon={<BedDouble />} value={rooms} min={1} max={8} onChange={setRooms} />
                  <CurrencyField value={currency} onChange={setCurrency} />
                  <div className="flex items-end text-xs text-muted-foreground">
                    <div className="flex items-start gap-2">
                      <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>Live prices, availability and payment are on the partner's own site.</span>
                    </div>
                  </div>
                </div>
                {children > 0 && <ChildAges ages={childrenAges} onChange={setChildrenAges} />}
                <PartnerNote link={lastLink.stays} />

                <div className="mt-5 rounded-xl border border-dashed border-border bg-background/40 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Plane className="h-4 w-4 text-primary" /> Add flights to your trip
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <PlaceInput value={origin} onChange={setOrigin} code={originCode} onPick={pickOrigin} placeholder="Flying from (e.g. Johannesburg)" size="sm" />
                    <PlaceInput value={destination} onChange={setDestination} code={destinationCode} onPick={pickDestination} placeholder="Flying to" size="sm" />
                    <Button
                      variant="secondary"
                      className="h-10"
                      disabled={!origin.trim() || !destination.trim()}
                      onClick={() => {
                        setTab("flights");
                        void showFares();
                      }}
                    >
                      Search flights <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Uses your stay dates ({checkin} to {checkout}) and {adults + children} traveller{adults + children === 1 ? "" : "s"}.
                  </p>
                </div>

                <Destinations onPick={setDestination} />
              </div>
            </>
          )}

          {tab === "flights" && (
            <>
              <PanelIntro
                icon={<Plane className="h-4 w-4" />}
                kicker="Flights"
                title="Find a flight that fits your stay."
                text="See recent fares for your route, then compare and book on our flight partner's site."
              />
              <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] md:p-5">
                <div className="grid gap-3 md:grid-cols-[1.5fr_1.5fr_1fr_1fr]">
                  <Field label="Flying from" icon={<MapPin />}>
                    <PlaceInput value={origin} onChange={setOrigin} code={originCode} onPick={pickOrigin} placeholder="City or airport, e.g. Johannesburg" />
                  </Field>
                  <Field label="Flying to" icon={<MapPin />}>
                    <PlaceInput value={destination} onChange={setDestination} code={destinationCode} onPick={pickDestination} placeholder="City or airport" />
                  </Field>
                  <DateField label="Depart" value={checkin} onChange={setCheckin} />
                  {oneWay ? (
                    <div className="flex items-end">
                      <Button variant="outline" className="h-11 w-full" onClick={() => setOneWay(false)}>Add a return</Button>
                    </div>
                  ) : (
                    <DateField label="Return" value={checkout} onChange={setCheckout} />
                  )}
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto_auto]">
                  <NumberField label="Adults" icon={<Users />} value={adults} min={1} max={9} onChange={setAdults} />
                  <NumberField label="Children" value={children} min={0} max={8} onChange={setChildren} />
                  <CurrencyField value={currency} onChange={setCurrency} />
                  <div className="flex items-end">
                    <Button variant="ghost" className="h-10" onClick={() => setOneWay((v) => !v)}>
                      {oneWay ? "Return trip" : "One way"}
                    </Button>
                  </div>
                  <div className="flex items-end gap-2">
                    <Button className="h-10" disabled={!origin.trim() || !destination.trim() || faresLoading} onClick={showFares}>
                      {faresLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Show fares
                    </Button>
                  </div>
                </div>
                <FareList
                  answer={fares}
                  loading={faresLoading}
                  onOpen={(url) => void openFare(url, !!user)}
                  onSearchAll={() => search("flights")}
                  busy={opening === "flights"}
                  origin={origin}
                  destination={destination}
                />
                <PartnerNote link={lastLink.flights} />
              </div>
            </>
          )}

          {tab === "cars" && (
            <>
              <PanelIntro
                icon={<Car className="h-4 w-4" />}
                kicker="Car rentals"
                title="Pick up a car where you land."
                text="Compare rental cars from local and international suppliers on our car rental partner's site."
              />
              <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] md:p-5">
                <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto]">
                  <Field label="Pick-up place" icon={<MapPin />}>
                    <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="City or airport" className="h-11 pl-9" />
                  </Field>
                  <DateField label="Pick-up" value={checkin} onChange={setCheckin} />
                  <DateField label="Drop-off" value={checkout} onChange={setCheckout} />
                  <div className="flex items-end">
                    <SearchButton busy={opening === "cars"} onClick={() => search("cars")}>Search car rentals</SearchButton>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  The partner's site opens on its own search, so you'll enter the place and dates there once more.
                </p>
                <PartnerNote link={lastLink.cars} />
              </div>
            </>
          )}

          {tab === "attractions" && (
            <>
              <PanelIntro
                icon={<Ticket className="h-4 w-4" />}
                kicker="Attractions"
                title="Tours, day trips and tickets."
                text="Find skip-the-line tickets, guided tours and experiences for your destination on our partners' sites."
              />
              <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] md:p-5">
                <div className="grid gap-3 md:grid-cols-[3fr_auto]">
                  <Field label="Destination" icon={<MapPin />}>
                    <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="City or region" className="h-11 pl-9" list="popular-destinations" />
                  </Field>
                  <div className="flex items-end">
                    <SearchButton busy={opening === "attractions"} onClick={() => search("attractions")}>Find tours and tickets</SearchButton>
                  </div>
                </div>
                <PartnerNote link={lastLink.attractions} />
                <Destinations onPick={setDestination} />
              </div>
            </>
          )}

          <datalist id="popular-destinations">
            {POPULAR_DESTINATIONS.map((d) => (
              <option key={d.label} value={d.label} />
            ))}
          </datalist>
        </div>
      </section>

      {/* Stays that tourism companies list on TravelogueX come first, before any partner site. */}
      {tab === "stays" && <HostStaysSection destination={destination} />}

      <section className="border-t border-border bg-background">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-semibold">Booking essentials</h2>
          <p className="mt-1 text-sm text-muted-foreground">Everything you need to know before you book.</p>
          <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
            {ACCOMMODATION_FAQ.map((f, i) => (
              <details key={i} className="group p-5 open:bg-muted/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                  {f.q}
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: ACCOMMODATION_FAQ.map((f) => ({
                  "@type": "Question",
                  name: f.q,
                  acceptedAnswer: { "@type": "Answer", text: f.a },
                })),
              }),
            }}
          />
        </div>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong className="text-foreground">Affiliate disclosure:</strong> searches for stays, flights, car rentals and
              attractions open on our travel partners' sites through TravelogueX's Travelpayouts affiliate links. The partner
              provides the prices and availability and handles the booking. We may earn a commission at no extra cost to you,
              and it never changes the price you pay. Stays from local hosts are arranged directly with the host.
            </span>
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function PanelIntro({ icon, kicker, title, text }: { icon: ReactNode; kicker: string; title: string; text: string }) {
  return (
    <div className="max-w-2xl">
      <span className="inline-flex items-center gap-2 rounded-full bg-primary/15 px-4 py-1.5 text-sm font-bold uppercase tracking-[0.28em] text-primary ring-1 ring-primary/30">
        {icon}
        {kicker}
      </span>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 text-muted-foreground">{text}</p>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      <div className="relative mt-1 [&>svg]:pointer-events-none [&>svg]:absolute [&>svg]:left-3 [&>svg]:top-1/2 [&>svg]:h-4 [&>svg]:w-4 [&>svg]:-translate-y-1/2 [&>svg]:text-muted-foreground">
        {icon}
        {children}
      </div>
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label} icon={<CalendarIcon />}>
      <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="h-11 pl-9" />
    </Field>
  );
}

function NumberField({
  label,
  icon,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  icon?: ReactNode;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={label} icon={icon}>
      <Input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className={`h-10 ${icon ? "pl-9" : ""}`}
      />
    </Field>
  );
}

function CurrencyField({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Currency</Label>
      <Select value={value} onValueChange={(v) => onChange(v as Currency)}>
        <SelectTrigger className="mt-1 h-10 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          {CURRENCIES.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function SearchButton({ busy, onClick, children }: { busy: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button size="lg" className="h-11 w-full md:w-auto" onClick={onClick} disabled={busy}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {children}
    </Button>
  );
}

function ChildAges({ ages, onChange }: { ages: number[]; onChange: (a: number[]) => void }) {
  return (
    <div className="mt-3 rounded-lg border border-dashed border-border bg-background/40 p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Age of each child at check-out</p>
      <div className="flex flex-wrap gap-2">
        {ages.map((age, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <Baby className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Child {i + 1}</span>
            <Select
              value={String(age)}
              onValueChange={(v) => {
                const next = [...ages];
                next[i] = Number(v);
                onChange(next);
              }}
            >
              <SelectTrigger className="h-8 w-20 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 18 }).map((_, a) => (
                  <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

function Destinations({ onPick }: { onPick: (d: string) => void }) {
  return (
    <div className="mt-5">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Popular destinations</p>
      <div className="flex flex-wrap gap-1.5">
        {POPULAR_DESTINATIONS.slice(0, 14).map((d) => (
          <button
            key={d.label}
            onClick={() => onPick(d.label)}
            className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:border-primary/50 hover:bg-primary/10"
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** After a search: which partner it opened, so visitors know where they went. */
function PartnerNote({ link }: { link?: PartnerLink }) {
  if (!link) return null;
  return (
    <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
      <ExternalLink className="h-3.5 w-3.5" /> Opened {link.name} in a new tab.{" "}
      <a href={link.url} target="_blank" rel="sponsored noopener noreferrer" className="font-medium text-primary hover:underline">
        Open it again
      </a>
    </p>
  );
}

/** "Johannesburg (JNB)" for a picked city or airport. */
function placeLabel(p: PlaceOption): string {
  return `${p.name.split(",")[0]} (${p.code})`;
}

/** A place box that suggests cities and airports as the visitor types. */
function PlaceInput({
  value,
  onChange,
  code,
  onPick,
  placeholder,
  size = "md",
}: {
  value: string;
  onChange: (v: string) => void;
  code?: string;
  onPick: (p: PlaceOption) => void;
  placeholder: string;
  size?: "sm" | "md";
}) {
  const [options, setOptions] = useState<PlaceOption[]>([]);
  const [open, setOpen] = useState(false);
  const typed = useRef(false);
  useEffect(() => {
    if (code || !typed.current || value.trim().length < 2) {
      setOptions([]);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      void searchPlaces(value).then((list) => {
        if (!stale) setOptions(list);
      });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [value, code]);

  return (
    <div className="relative">
      <Input
        value={value}
        onChange={(e) => {
          typed.current = true;
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className={size === "sm" ? "h-10" : "h-11 pl-9"}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && options.length > 0}
      />
      {open && options.length > 0 && (
        <ul role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          {options.map((p) => (
            <li key={`${p.type}${p.code}`}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primary/10"
              >
                <span className="flex items-center gap-2">
                  {p.type === "airport" ? <Plane className="h-3.5 w-3.5 text-muted-foreground" /> : <MapPin className="h-3.5 w-3.5 text-muted-foreground" />}
                  {p.name}
                </span>
                <span className="font-mono text-xs font-semibold text-muted-foreground">{p.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const fmtDay = (iso: string) => {
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
};
/** The local departure time as Aviasales gives it (the airport's own time). */
const fmtTime = (iso: string) => (/T\d{2}:\d{2}/.test(iso) ? iso.slice(11, 16) : "");
const stops = (n: number | null) => (n === null ? "" : n === 0 ? "Direct" : `${n} stop${n > 1 ? "s" : ""}`);

function FareList({
  answer,
  loading,
  onOpen,
  onSearchAll,
  busy,
  origin,
  destination,
}: {
  answer: FlightPricesAnswer | null;
  loading: boolean;
  onOpen: (url: string) => void;
  onSearchAll: () => void;
  busy: boolean;
  origin: string;
  destination: string;
}) {
  if (loading) {
    return (
      <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Looking up flight prices…
      </p>
    );
  }
  if (!answer) return null;
  const route = answer.from && answer.to ? `${answer.from.name} to ${answer.to.name}` : "";
  const missing = !answer.from ? origin : !answer.to ? destination : "";
  return (
    <div className="mt-5">
      {answer.prices.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {missing
            ? `We couldn't find an airport for "${missing}". Start typing the city and pick it from the list.`
            : "No prices were found for this route and month yet. The partner's search shows every live option."}
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold">
            {answer.prices.length} flight option{answer.prices.length === 1 ? "" : "s"}
            {route ? ` from ${route}` : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            {answer.nearDates
              ? "No fare was saved for your exact days, so these are the cheapest in the same months."
              : "Cheapest first, for your dates."}
          </p>
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {answer.prices.map((p, i) => {
              const logo = airlineLogoUrl(p.airline);
              const there = [fmtDay(p.departureAt), fmtTime(p.departureAt)].filter(Boolean).join(", ");
              const back = p.returnAt ? fmtDay(p.returnAt) : "";
              const legs = [
                `${p.origin || ""} → ${p.destination || ""}`.trim(),
                stops(p.transfers),
                formatDuration(p.durationTo ?? (p.returnAt ? null : p.durationMinutes)),
              ].filter((x) => x && x !== "→");
              return (
                <li key={i} className="flex items-center gap-4 rounded-xl border border-border bg-background p-4">
                  {logo ? (
                    <img src={logo} alt={p.airline} width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 rounded-md bg-white object-contain p-0.5" />
                  ) : (
                    <Plane className="h-8 w-8 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">
                      {there}
                      {back ? <span className="font-normal text-muted-foreground"> · back {back}</span> : null}
                    </p>
                    <p className="text-muted-foreground">
                      {legs.join(" · ")}
                      {p.returnAt && p.returnTransfers !== null ? ` · return ${stops(p.returnTransfers).toLowerCase()}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-semibold">
                      {new Intl.NumberFormat(undefined, { style: "currency", currency: p.currency, maximumFractionDigits: 0 }).format(p.price)}
                    </p>
                    <Button size="sm" className="mt-1" onClick={() => onOpen(p.url)}>
                      Book <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Price per adult, from fares Aviasales found recently. Aviasales shows the live price for your whole group before you pay.
          </p>
        </>
      )}
      <Button variant="outline" className="mt-4" onClick={onSearchAll} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plane className="h-4 w-4" />} See all flights on the partner's site
      </Button>
    </div>
  );
}

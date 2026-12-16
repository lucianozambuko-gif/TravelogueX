import { Link } from "react-router-dom";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import HostStaysSection from "@/components/community/HostStaysSection";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Star,
  MapPin,
  Users,
  Calendar as CalendarIcon,
  SlidersHorizontal,
  HandHeart,
  ExternalLink,
  Filter,
  Info,
  BedDouble,
  Shield,
  Sparkles,
  Leaf,
  Baby,
  PawPrint,
  Accessibility,
  ChevronDown,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ACCOMMODATIONS,
  ALL_AMENITIES,
  PROPERTY_TYPES,
  PROPERTY_TYPE_HT_ID,
  MEAL_PLANS,
  MEAL_PLAN_CODE,
  DEAL_FILTERS,
  POPULAR_DESTINATIONS,
  type Accommodation,
  type PropertyType,
  type MealPlan,
  type DealFilter,
} from "@/lib/accommodations";
import {
  bookingSearchUrl,
  bookingPropertyUrl,
  BOOKING_LINK_REL,
  BOOKING_IS_CONFIGURED,
  type BookingCurrency,
  type BookingNflt,
} from "@/lib/booking";
import { COUNTRY_CODES as COUNTRIES } from "@/lib/countryCodes";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useFxRates, convertAmount } from "@/hooks/useFxRates";
import { useStayClickLogger } from "@/hooks/useBookings";


const CURRENCY_STORAGE_KEY = "tx.accommodation.currency";
const LOCALE_CURRENCY: Record<string, BookingCurrency> = {
  US: "USD", CA: "CAD", GB: "GBP", AU: "AUD", JP: "JPY", ZA: "ZAR",
  FR: "EUR", DE: "EUR", IT: "EUR", ES: "EUR", PT: "EUR", NL: "EUR", IE: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
};
const BOOKING_CURRENCIES: BookingCurrency[] = ["ZAR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY"];
const isBookingCurrency = (c: string | null | undefined): c is BookingCurrency =>
  !!c && (BOOKING_CURRENCIES as string[]).includes(c);

/** Stored choice first, then the currency picked in the site header, then the browser's region. */
function detectCurrency(siteCurrency?: string): BookingCurrency {
  if (typeof window === "undefined") return "USD";
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isBookingCurrency(stored)) return stored;
    const site = siteCurrency?.toUpperCase();
    if (isBookingCurrency(site)) return site;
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

const SORT_TO_BOOKING: Record<string, string | undefined> = {
  recommended: undefined,
  "price-asc": "price",
  "price-desc": "price_from_high_to_low",
  rating: "bayesian_review_score",
  stars: "class",
  distance: "distance_from_search",
};

const ACCOMMODATION_FAQ: { q: string; a: string }[] = [
  {
    q: "Who handles my booking and payment?",
    a: "Bookings, pricing, availability and payment are handled end-to-end by our accommodation partner. You confirm and pay directly on their secure checkout — TravelogueX never sees your card details.",
  },
  {
    q: "Is the price the same as booking directly?",
    a: BOOKING_IS_CONFIGURED
      ? "Yes. Prices, taxes and fees are identical to what you'd see going direct. As an affiliate partner we may earn a small commission at no extra cost to you."
      : "Yes. You book on Booking.com itself, so prices, taxes and fees are exactly what you'd see going direct.",
  },
  {
    q: "Can I cancel or change my reservation?",
    a: "Most stays include free cancellation up to a set date shown on the property page. Cancellation and modification are managed through your confirmation email or partner account.",
  },
  {
    q: "How are ratings and reviews generated?",
    a: "The stays shown on this page are examples to give you ideas; their ratings and prices are indicative. When you check availability, Booking.com shows the live rating and reviews from guests who stayed there.",
  },
  {
    q: "Does TravelogueX offer community-based tourism stays too?",
    a: "Yes — visit the Community Tourism directory for village cooperatives, women-led guesthouses and local operators whose income stays in the community.",
  },
  {
    q: "Which currency will I be charged in?",
    a: "The property charges in its local currency. The currency selector above is only for display so you can compare prices in a familiar unit.",
  },
];

export default function AccommodationPage() {
  const logStayClick = useStayClickLogger();
  // ─── Search state ───
  const [destination, setDestination] = useState("");
  const [checkin, setCheckin] = useState(todayPlus(14));
  const [checkout, setCheckout] = useState(todayPlus(17));
  const [guests, setGuests] = useState(2);
  const [children, setChildren] = useState(0);
  const [childrenAges, setChildrenAges] = useState<number[]>([]);
  const [rooms, setRooms] = useState(1);
  const [currency, setCurrency] = useState<BookingCurrency>("USD");
  const [travelPurpose, setTravelPurpose] = useState<"leisure" | "business">("leisure");

  // Auto-detect currency once on mount, then persist any change.
  const { currency: siteCurrency } = useCurrency();
  useEffect(() => { setCurrency(detectCurrency(siteCurrency)); }, [siteCurrency]);
  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  }, [currency]);
  // Keep the childrenAges vector aligned with the children count.
  useEffect(() => {
    setChildrenAges((prev) => {
      if (prev.length === children) return prev;
      if (prev.length < children) return [...prev, ...Array.from({ length: children - prev.length }, () => 8)];
      return prev.slice(0, children);
    });
  }, [children]);

  // ─── Filter state ───
  const [priceMax, setPriceMax] = useState(400);
  const [minRating, setMinRating] = useState(0);
  const [maxDistanceKm, setMaxDistanceKm] = useState(50);
  const [types, setTypes] = useState<Set<PropertyType>>(new Set());
  const [amenities, setAmenities] = useState<Set<string>>(new Set());
  const [stars, setStars] = useState<Set<number>>(new Set());
  const [mealPlans, setMealPlans] = useState<Set<MealPlan>>(new Set());
  const [deals, setDeals] = useState<Set<DealFilter>>(new Set());
  const [sustainableOnly, setSustainableOnly] = useState(false);
  const [petFriendlyOnly, setPetFriendlyOnly] = useState(false);
  const [familyOnly, setFamilyOnly] = useState(false);
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [showFilters, setShowFilters] = useState(false);

  const results = useMemo(() => {
    const q = destination.trim().toLowerCase();
    let list = ACCOMMODATIONS.filter((a) => {
      if (q) {
        const hay = `${a.name} ${a.city} ${a.location} ${COUNTRIES.find((c) => c.code === a.country)?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (a.pricePerNight > priceMax) return false;
      if (a.rating < minRating) return false;
      if (a.distanceFromCenterKm > maxDistanceKm) return false;
      if (types.size && !types.has(a.type)) return false;
      if (stars.size && !stars.has(a.stars)) return false;
      if (mealPlans.size && !mealPlans.has(a.mealPlan)) return false;
      if (amenities.size) {
        for (const am of amenities) if (!a.amenities.includes(am)) return false;
      }
      if (deals.has("Free cancellation") && !a.freeCancellation) return false;
      if (deals.has("No prepayment") && !a.noPrepayment) return false;
      if (deals.has("Book without credit card") && !a.noPrepayment) return false;
      if (sustainableOnly && !a.sustainable) return false;
      if (petFriendlyOnly && !a.petFriendly) return false;
      if (familyOnly && !a.familyFriendly) return false;
      if (accessibleOnly && !a.amenities.includes("Wheelchair accessible")) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "price-asc") return a.pricePerNight - b.pricePerNight;
      if (sort === "price-desc") return b.pricePerNight - a.pricePerNight;
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "stars") return b.stars - a.stars;
      if (sort === "distance") return a.distanceFromCenterKm - b.distanceFromCenterKm;
      return b.reviews - a.reviews;
    });
    return list;
  }, [
    destination,
    priceMax,
    minRating,
    maxDistanceKm,
    types,
    stars,
    mealPlans,
    amenities,
    deals,
    sustainableOnly,
    petFriendlyOnly,
    familyOnly,
    accessibleOnly,
    sort,
  ]);

  // ─── Build Booking.com `nflt` filter list from current UI state ───
  const nflt = useMemo<BookingNflt>(() => {
    const list: string[] = [];
    if (minRating > 0) list.push(`review_score=${minRating * 10}`);
    for (const s of stars) if (s > 0) list.push(`class=${s}`);
    for (const t of types) {
      const id = PROPERTY_TYPE_HT_ID[t];
      if (id) list.push(`ht_id=${id}`);
    }
    for (const m of mealPlans) list.push(`mealplan=${MEAL_PLAN_CODE[m]}`);
    if (deals.has("Free cancellation")) list.push("fc=2");
    if (deals.has("No prepayment")) list.push("oos=1");
    if (deals.has("Genius deals")) list.push("genius_rate=1");
    if (sustainableOnly) list.push("sustainability_level=1");
    if (petFriendlyOnly) list.push("hotelfacility=4");
    if (accessibleOnly) list.push("hotelfacility=185");
    if (priceMax < 500) list.push(`price=USD-0-${priceMax}-1`);
    return list;
  }, [minRating, stars, types, mealPlans, deals, sustainableOnly, petFriendlyOnly, accessibleOnly, priceMax]);

  const heroSearchUrl = bookingSearchUrl({
    destination,
    checkin,
    checkout,
    adults: guests,
    children,
    childrenAges,
    rooms,
    currency,
    travelPurpose,
    nflt,
    order: SORT_TO_BOOKING[sort],
    source: "accommodation",
    label: "hero-search",
  });

  function toggle<T>(set: Set<T>, item: T, setter: (s: Set<T>) => void) {
    const next = new Set(set);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    setter(next);
  }

  const activeFilterCount =
    (types.size) + (amenities.size) + (stars.size) + (mealPlans.size) + (deals.size) +
    (minRating ? 1 : 0) + (maxDistanceKm < 50 ? 1 : 0) + (priceMax !== 400 ? 1 : 0) +
    (sustainableOnly ? 1 : 0) + (petFriendlyOnly ? 1 : 0) + (familyOnly ? 1 : 0) + (accessibleOnly ? 1 : 0);

  function resetAll() {
    setTypes(new Set());
    setAmenities(new Set());
    setStars(new Set());
    setMealPlans(new Set());
    setDeals(new Set());
    setMinRating(0);
    setPriceMax(400);
    setMaxDistanceKm(50);
    setSustainableOnly(false);
    setPetFriendlyOnly(false);
    setFamilyOnly(false);
    setAccessibleOnly(false);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      {/* ─── CBT cross-link banner (top) ─── */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          to="/community-tourism"
          className="group flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
              <HandHeart className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-semibold">Support Community-Based Tourism</h3>
              <p className="text-sm text-muted-foreground">
                Beyond hotels — meet the village cooperatives, women-led ventures and local operators
                whose income stays in the community.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground group-hover:brightness-105">
            Explore projects
          </span>
        </Link>
      </section>

      <div className="h-8" />



      {/* ─── Search hero ─── */}
      <section className="relative border-y-2 border-primary/30 bg-muted/70">

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/15 px-4 py-1.5 text-sm font-bold uppercase tracking-[0.28em] text-primary ring-1 ring-primary/30">
              <BedDouble className="h-4 w-4" />
              Accommodation
            </span>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight">
              Find where you'll sleep tonight — or next season.
            </h1>

            <p className="mt-3 text-muted-foreground">
              Search hotels, apartments, riads, villas, glamping and 25+ other property types
              worldwide, with instant availability and secure checkout.
            </p>
          </div>



          <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] md:p-5">
            <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Destination</Label>
                <div className="relative mt-1">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="City, region, landmark or property"
                    className="h-11 pl-9"
                    list="popular-destinations"
                  />
                  <datalist id="popular-destinations">
                    {POPULAR_DESTINATIONS.map((d) => (
                      <option key={d.label} value={d.label} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Check-in</Label>
                <div className="relative mt-1">
                  <CalendarIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="date" value={checkin} onChange={(e) => setCheckin(e.target.value)} className="h-11 pl-9" />
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Check-out</Label>
                <div className="relative mt-1">
                  <CalendarIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="date" value={checkout} onChange={(e) => setCheckout(e.target.value)} className="h-11 pl-9" />
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Adults</Label>
                <div className="relative mt-1">
                  <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="number" min={1} max={12} value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className="h-11 pl-9" />
                </div>
              </div>
              <div className="flex items-end">
                <Button size="lg" className="h-11 w-full md:w-auto" asChild>
                  <a href={heroSearchUrl} target="_blank" rel={BOOKING_LINK_REL} onClick={logStayClick}>
                    <Search className="h-4 w-4" /> Search stays
                  </a>
                </Button>
              </div>
            </div>

            {/* Secondary row */}
            <div className="mt-3 grid gap-3 md:grid-cols-5">
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Children</Label>
                <Input type="number" min={0} max={8} value={children}
                  onChange={(e) => setChildren(Math.max(0, Math.min(8, Number(e.target.value) || 0)))}
                  className="mt-1 h-10" />
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Rooms</Label>
                <div className="relative mt-1">
                  <BedDouble className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="number" min={1} max={8} value={rooms}
                    onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 pl-9" />
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Currency</Label>
                <Select value={currency} onValueChange={(v) => setCurrency(v as BookingCurrency)}>
                  <SelectTrigger className="mt-1 h-10 bg-card"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BOOKING_CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Trip type</Label>
                <Select value={travelPurpose} onValueChange={(v) => setTravelPurpose(v as "leisure" | "business")}>
                  <SelectTrigger className="mt-1 h-10 bg-card"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="leisure">Leisure</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end text-xs text-muted-foreground">
                <div className="flex items-start gap-2">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Best-price guarantee, free cancellation on most rooms, and secure payment at checkout.</span>
                </div>
              </div>
            </div>

            {/* Children ages — required when children > 0 so the deep link resolves cleanly */}
            {children > 0 && (
              <div className="mt-3 rounded-lg border border-dashed border-border bg-background/40 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Age of each child at check-out
                </p>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: children }).map((_, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <Baby className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Child {i + 1}</span>
                      <Select
                        value={String(childrenAges[i] ?? 8)}
                        onValueChange={(v) => {
                          const next = [...childrenAges];
                          next[i] = Number(v);
                          setChildrenAges(next);
                        }}
                      >
                        <SelectTrigger className="h-8 w-20 bg-card"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 18 }).map((_, age) => (
                            <SelectItem key={age} value={String(age)}>{age}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Popular destinations quick chips */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Popular destinations</p>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_DESTINATIONS.slice(0, 14).map((d) => (
                  <button
                    key={d.label}
                    onClick={() => setDestination(d.label)}
                    className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:border-primary/50 hover:bg-primary/10"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Setup reminder for local development only; visitors never see it. */}
            {!BOOKING_IS_CONFIGURED && import.meta.env.DEV && (
              <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-600">
                  Test mode — add your Partner ID (VITE_BOOKING_AFFILIATE_ID) to enable tracking
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ─── Stays from tourism companies on TravelogueX ─── */}
      <HostStaysSection destination={destination} />

      {/* ─── Results + filters ─── */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              {results.length} example stays{destination ? ` in "${destination}"` : ""}
            </h2>
            {activeFilterCount > 0 && (
              <p className="text-xs text-muted-foreground">{activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""} applied</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setShowFilters((s) => !s)}>
              <Filter className="h-4 w-4" /> Filters
            </Button>
            <div className="hidden sm:flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="h-9 w-[200px] bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="recommended">Recommended</SelectItem>
                  <SelectItem value="price-asc">Price: low to high</SelectItem>
                  <SelectItem value="price-desc">Price: high to low</SelectItem>
                  <SelectItem value="rating">Top rated (guest score)</SelectItem>
                  <SelectItem value="stars">Star rating (high to low)</SelectItem>
                  <SelectItem value="distance">Distance from centre</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Active filter chips */}
        {activeFilterCount > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {priceMax !== 400 && (
              <FilterChip label={`Up to $${priceMax}/night`} onRemove={() => setPriceMax(400)} />
            )}
            {minRating > 0 && (
              <FilterChip label={`Score ${minRating}+`} onRemove={() => setMinRating(0)} />
            )}
            {maxDistanceKm < 50 && (
              <FilterChip label={`Within ${maxDistanceKm} km`} onRemove={() => setMaxDistanceKm(50)} />
            )}
            {[...stars].map((s) => (
              <FilterChip key={`s-${s}`} label={`${s}★`} onRemove={() => toggle(stars, s, setStars)} />
            ))}
            {[...types].map((t) => (
              <FilterChip key={`t-${t}`} label={t} onRemove={() => toggle(types, t, setTypes)} />
            ))}
            {[...mealPlans].map((m) => (
              <FilterChip key={`m-${m}`} label={m} onRemove={() => toggle(mealPlans, m, setMealPlans)} />
            ))}
            {[...deals].map((d) => (
              <FilterChip key={`d-${d}`} label={d} onRemove={() => toggle(deals, d, setDeals)} />
            ))}
            {[...amenities].map((a) => (
              <FilterChip key={`a-${a}`} label={a} onRemove={() => toggle(amenities, a, setAmenities)} />
            ))}
            {familyOnly && <FilterChip label="Family friendly" onRemove={() => setFamilyOnly(false)} />}
            {petFriendlyOnly && <FilterChip label="Pets welcome" onRemove={() => setPetFriendlyOnly(false)} />}
            {accessibleOnly && <FilterChip label="Accessible" onRemove={() => setAccessibleOnly(false)} />}
            {sustainableOnly && <FilterChip label="Sustainable" onRemove={() => setSustainableOnly(false)} />}
            <button
              onClick={resetAll}
              className="ml-1 text-xs font-medium text-primary hover:underline"
            >
              Clear all
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">

          <aside
            className={`${showFilters ? "block" : "hidden"} lg:block h-fit rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:sticky lg:top-20 max-h-[calc(100vh-6rem)] overflow-y-auto`}
          >
            <FilterGroup title="Price per night (USD)" count={priceMax !== 400 ? 1 : 0}>
              <div className="px-1">
                <Slider value={[priceMax]} min={20} max={500} step={10} onValueChange={(v) => setPriceMax(v[0])} />
                <div className="mt-2 flex justify-between text-sm text-muted-foreground">
                  <span>Up to</span>
                  <span className="font-medium text-foreground">${priceMax}{priceMax === 500 ? "+" : ""}</span>
                </div>
              </div>
            </FilterGroup>

            <FilterGroup title="Guest review score" count={minRating ? 1 : 0}>
              <div className="flex flex-wrap gap-2">
                {[0, 7, 8, 9].map((r) => (
                  <button key={r} onClick={() => setMinRating(r)}
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      minRating === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-secondary"
                    }`}>
                    {r === 0 ? "Any" : r === 7 ? "Good 7+" : r === 8 ? "Very good 8+" : "Superb 9+"}
                  </button>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title="Star rating" count={stars.size}>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    onClick={() => toggle(stars, s, setStars)}
                    className={`inline-flex items-center gap-0.5 rounded-full border px-2.5 py-1 text-xs transition ${
                      stars.has(s) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-secondary"
                    }`}
                  >
                    {s}
                    <Star className="h-3 w-3 fill-current" />
                  </button>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title="Distance from centre" count={maxDistanceKm < 50 ? 1 : 0} defaultOpen={false}>
              <div className="px-1">
                <Slider value={[maxDistanceKm]} min={1} max={50} step={1} onValueChange={(v) => setMaxDistanceKm(v[0])} />
                <div className="mt-2 flex justify-between text-sm text-muted-foreground">
                  <span>Within</span>
                  <span className="font-medium text-foreground">{maxDistanceKm} km{maxDistanceKm === 50 ? "+" : ""}</span>
                </div>
              </div>
            </FilterGroup>

            <FilterGroup title="Property type" count={types.size}>
              <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {PROPERTY_TYPES.map((t) => (
                  <label key={t} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={types.has(t)} onCheckedChange={() => toggle(types, t, setTypes)} />
                    {t}
                  </label>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title="Meals" count={mealPlans.size} defaultOpen={false}>
              <div className="space-y-2">
                {MEAL_PLANS.map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={mealPlans.has(m)} onCheckedChange={() => toggle(mealPlans, m, setMealPlans)} />
                    {m}
                  </label>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title="Deals & policies" count={deals.size}>
              <div className="space-y-2">
                {DEAL_FILTERS.map((d) => (
                  <label key={d} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={deals.has(d)} onCheckedChange={() => toggle(deals, d, setDeals)} />
                    {d}
                  </label>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title="Travelling with…" count={(familyOnly?1:0)+(petFriendlyOnly?1:0)+(accessibleOnly?1:0)+(sustainableOnly?1:0)}>
              <div className="space-y-2 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={familyOnly} onCheckedChange={(v) => setFamilyOnly(Boolean(v))} />
                  <Baby className="h-4 w-4 text-muted-foreground" /> Family friendly
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={petFriendlyOnly} onCheckedChange={(v) => setPetFriendlyOnly(Boolean(v))} />
                  <PawPrint className="h-4 w-4 text-muted-foreground" /> Pets welcome
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={accessibleOnly} onCheckedChange={(v) => setAccessibleOnly(Boolean(v))} />
                  <Accessibility className="h-4 w-4 text-muted-foreground" /> Wheelchair accessible
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={sustainableOnly} onCheckedChange={(v) => setSustainableOnly(Boolean(v))} />
                  <Leaf className="h-4 w-4 text-muted-foreground" /> Travel Sustainable
                </label>
              </div>
            </FilterGroup>

            <FilterGroup title="Amenities" count={amenities.size} last>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {ALL_AMENITIES.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={amenities.has(a)} onCheckedChange={() => toggle(amenities, a, setAmenities)} />
                    {a}
                  </label>
                ))}
              </div>
            </FilterGroup>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" className="mt-4 w-full" onClick={resetAll}>
                Reset {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
              </Button>
            )}

            <div className="mt-4 border-t border-border pt-4">
              <Button asChild variant="outline" size="sm" className="w-full">
                <a href={heroSearchUrl} target="_blank" rel={BOOKING_LINK_REL} onClick={logStayClick}>
                  <Sparkles className="h-3.5 w-3.5" /> Apply filters to full search
                </a>
              </Button>
            </div>
          </aside>

          <div className="grid gap-5 md:grid-cols-2">
            {results.map((a) => (
              <PropertyCard
                key={a.id}
                a={a}
                checkin={checkin}
                checkout={checkout}
                guests={guests}
                children={children}
                childrenAges={childrenAges}
                rooms={rooms}
                currency={currency}
                travelPurpose={travelPurpose}
              />
            ))}
            {results.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-border p-10 text-center">
                <p className="font-medium">No local matches for those filters.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Millions more properties are available — send your filtered search to see them all.
                </p>
                <Button asChild className="mt-4">
                  <a href={heroSearchUrl} target="_blank" rel={BOOKING_LINK_REL} onClick={logStayClick}>
                    Search all stays with these filters <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── Trust / FAQ ─── */}
      <section className="border-t border-border bg-background">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-semibold">Booking essentials</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything you need to know before you confirm a stay.
          </p>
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

      {/* ─── Single clear affiliate disclosure (bottom of page) ─── */}
      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {BOOKING_IS_CONFIGURED ? (
                <>
                  <strong className="text-foreground">Affiliate disclosure:</strong> TravelogueX is a
                  Booking.com affiliate partner. Search results, prices, availability and the final
                  booking are provided and handled by Booking.com; we may earn a commission at no
                  extra cost to you. This never changes the price you pay.
                </>
              ) : (
                <>
                  <strong className="text-foreground">How booking works:</strong> searches open on
                  Booking.com, which provides the live prices and availability and handles the booking.
                  The stays above are examples with indicative prices.
                </>
              )}
            </span>
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function FilterGroup({
  title,
  children,
  last,
  defaultOpen = true,
  count,
}: {
  title: string;
  children: React.ReactNode;
  last?: boolean;
  defaultOpen?: boolean;
  count?: number;
}) {
  return (
    <details
      open={defaultOpen}
      className={`group ${last ? "" : "border-b border-border pb-4 mb-4"}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 mb-3 select-none">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground group-hover:text-foreground transition-colors">
          {title}
          {count ? (
            <span className="ml-2 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              {count}
            </span>
          ) : null}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="ml-0.5 grid h-4 w-4 place-items-center rounded-full hover:bg-primary/20"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

function PropertyCard({
  a,
  checkin,
  checkout,
  guests,
  children: kids,
  childrenAges,
  rooms,
  currency,
  travelPurpose,
}: {
  a: Accommodation;
  checkin: string;
  checkout: string;
  guests: number;
  children: number;
  childrenAges: number[];
  rooms: number;
  currency: BookingCurrency;
  travelPurpose: "leisure" | "business";
}) {
  const logStayClick = useStayClickLogger();
  // Sample prices are in US dollars: convert them into the chosen currency, or keep dollars if no rate.
  const { data: fx } = useFxRates();
  const canConvert = currency !== "USD" && !!fx?.rates?.[currency] && !!fx?.rates?.USD;
  const shownCurrency: BookingCurrency = canConvert ? currency : "USD";
  const shownPrice = canConvert ? convertAmount(a.pricePerNight, "USD", currency, fx!.rates) : a.pricePerNight;
  const url = bookingPropertyUrl({
    destination: `${a.name} ${a.city}`,
    hotelName: `${a.name} ${a.city}`,
    checkin,
    checkout,
    adults: guests,
    children: kids,
    childrenAges,
    rooms,
    currency,
    travelPurpose,
    source: "accommodation",
    label: `card-${a.id}`,
  });
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-lift)] transition-shadow">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <img src={a.image} alt={a.name} loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <Badge className="absolute left-3 top-3 bg-background/90 text-foreground hover:bg-background/90">
          {a.type}
        </Badge>
        {a.sustainable && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-semibold text-white">
            <Leaf className="h-3 w-3" /> Sustainable
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold leading-tight">{a.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
              <MapPin className="h-3 w-3" /> {a.location} · {a.distanceFromCenterKm} km from centre
            </p>
            {a.stars > 0 && (
              <p className="mt-1 inline-flex items-center gap-0.5 text-amber-500">
                {Array.from({ length: a.stars }).map((_, i) => (
                  <Star key={i} className="h-3 w-3 fill-current" />
                ))}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
              <Star className="h-3 w-3 fill-current" /> {a.rating.toFixed(1)}
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">{a.reviews} reviews</p>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{a.blurb}</p>
        <div className="mt-3 flex flex-wrap gap-1">
          {a.amenities.slice(0, 3).map((am) => (
            <span key={am} className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
              {am}
            </span>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1 text-[11px]">
          <span className="rounded-full border border-border px-2 py-0.5">{a.mealPlan}</span>
          {a.freeCancellation && (
            <span className="rounded-full border border-emerald-500/40 px-2 py-0.5 text-emerald-700">
              Free cancellation
            </span>
          )}
          {a.noPrepayment && (
            <span className="rounded-full border border-border px-2 py-0.5">No prepayment</span>
          )}
        </div>
        <div className="mt-5 flex items-end justify-between gap-3 pt-4 border-t border-border">
          <div>
            <span className="font-display text-2xl font-semibold">
              {new Intl.NumberFormat(undefined, { style: "currency", currency: shownCurrency, maximumFractionDigits: 0 }).format(shownPrice)}
            </span>
            <span className="text-xs text-muted-foreground"> / night · indicative</span>
          </div>
          <Button asChild size="sm">
            <a href={url} target="_blank" rel={BOOKING_LINK_REL} onClick={logStayClick}>
              Check availability <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </div>
    </article>
  );
}

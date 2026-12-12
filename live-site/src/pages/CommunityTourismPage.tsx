import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BedDouble,
  Compass,
  Globe2,
  HandHeart,
  MapPin,
  Radio,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { COUNTRY_CODES } from "@/lib/countryCodes";
import { useCbtListings, tierRank, type CBTListing, type Tier } from "@/hooks/useCbtListings";
import { regionForCountryName } from "@/lib/countryRegions";
import { categoryLabel } from "@/lib/companyListings";

type TierFilter = "all" | Tier;

const CommunityTourismPage = () => {
  const { listings, loading } = useCbtListings();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string>("all");
  const [country, setCountry] = useState<string>("all");
  const [city, setCity] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");

  const regions = useMemo(() => groupByRegion(listings), [listings]);

  // Countries and cities come from the listings themselves, so every option returns results.
  const countries = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of listings) {
      if (region !== "all" && countryRegion(l.country) !== region) continue;
      const name = countryName(l.country);
      if (name) counts[name] = (counts[name] ?? 0) + 1;
    }
    return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  }, [listings, region]);

  const cities = useMemo(() => {
    if (country === "all") return [];
    const set = new Set<string>();
    for (const l of listings) {
      if (countryName(l.country) === country && l.city.trim()) set.add(l.city.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [listings, country]);

  const resetFilters = () => {
    setQ("");
    setRegion("all");
    setCountry("all");
    setCity("all");
    setTierFilter("all");
  };

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return listings
      .filter((l) => {
        if (tierFilter !== "all" && l.tier !== tierFilter) return false;
        if (region !== "all" && countryRegion(l.country) !== region) return false;
        if (country !== "all" && countryName(l.country) !== country) return false;
        if (city !== "all" && l.city.trim().toLowerCase() !== city.toLowerCase()) return false;
        if (query) {
          const hay = `${l.name} ${l.description} ${l.city} ${countryName(l.country)} ${l.address ?? ""}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt);
  }, [listings, q, region, country, city, tierFilter]);

  const premium = filtered.filter((l) => l.tier === "premium");
  const featured = filtered.filter((l) => l.tier === "featured");
  const free = filtered.filter((l) => l.tier === "free");

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-primary/10 via-muted to-accent/10">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent">
              <Compass className="h-3.5 w-3.5" /> Discovery
            </span>
            {listings.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <Radio className="h-3.5 w-3.5 text-accent" /> Live directory
              </span>
            )}
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl sm:text-4xl md:text-6xl font-semibold leading-[1.05]">
            Community-owned journeys, region by region.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground font-body">
            A live map of community-based tourism worldwide — sorted by visibility tier, grouped by
            region. Every listing directs revenue back to the community that hosts it.
          </p>

          <div className="mt-8 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search a project, place or theme"
                aria-label="Search community tourism projects"
                className="h-11 pl-9 font-body"
              />
            </div>
            <select
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setCountry("all");
                setCity("all");
              }}
              aria-label="Region"
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All regions</option>
              {Object.keys(regions)
                .sort()
                .map((r) => (
                  <option key={r} value={r}>
                    {r} ({regions[r]})
                  </option>
                ))}
            </select>
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setCity("all");
              }}
              aria-label="Country"
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All countries</option>
              {countries.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={country === "all" || cities.length === 0}
              aria-label="City"
              className="h-11 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"
            >
              <option value="all">{country === "all" ? "Pick a country first" : "All cities"}</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={tierFilter}
              aria-label="Listing tier"
              onChange={(e) => setTierFilter(e.target.value as TierFilter)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All tiers</option>
              <option value="premium">Premium only</option>
              <option value="featured">Featured only</option>
              <option value="free">Community listings</option>
            </select>
          </div>
          {!loading && listings.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {filtered.length} of {listings.length} project{listings.length === 1 ? "" : "s"} shown
              </span>
              {(q || region !== "all" || country !== "all" || city !== "all" || tierFilter !== "all") && (
                <button onClick={resetFilters} className="font-semibold text-accent hover:underline">
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="flex-1">
        {/* What CBT means */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <details className="group rounded-2xl border border-border bg-card p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
              <HandHeart className="h-4 w-4 text-accent" />
              What is community-based tourism?
              <span className="ml-auto text-xs text-muted-foreground group-open:hidden">Show</span>
              <span className="ml-auto hidden text-xs text-muted-foreground group-open:inline">Hide</span>
            </summary>
            <div className="mt-3 grid gap-4 text-sm text-muted-foreground md:grid-cols-3">
              <p>
                Community-based tourism (CBT) is travel that local communities run themselves. They host
                you, guide you and cook for you, and they decide how it is done.
              </p>
              <p>
                The money you spend stays in the village, township or cooperative. It pays for jobs,
                schools and the protection of nature and culture.
              </p>
              <p>
                For travellers it means real encounters: homestays, local food, crafts and guided walks
                with the people who live there. Use the filters above to find projects by region,
                country or city.
              </p>
            </div>
          </details>
        </section>

        {/* Region chips */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              <Globe2 className="mr-1 inline h-3.5 w-3.5" /> Explore by region
            </span>
            <button
              onClick={() => setRegion("all")}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                region === "all"
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border hover:bg-muted"
              }`}
            >
              All
            </button>
            {Object.keys(regions)
              .sort()
              .map((r) => (
                <button
                  key={r}
                  onClick={() => setRegion(r)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    region === r
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  {r} · {regions[r]}
                </button>
              ))}
          </div>
        </section>

        {/* Accommodation cross-link */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <Link
            to="/accommodation"
            className="group flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                <BedDouble className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-semibold">Need a place to stay?</h3>
                <p className="text-sm text-muted-foreground">
                  Search hotels, apartments, riads, villas and glamping worldwide with live
                  availability.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground">
              Browse accommodation
            </span>
          </Link>
        </section>

        {loading && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-72 w-full rounded-2xl" />
              ))}
            </div>
          </section>
        )}

        {premium.length > 0 && (
          <TierBand
            title="Premium"
            icon={<Sparkles className="h-4 w-4 text-gold" />}
            items={premium}
            gold
          />
        )}
        {featured.length > 0 && (
          <TierBand title="Featured" icon={<Star className="h-4 w-4 text-accent" />} items={featured} />
        )}
        {free.length > 0 && (
          <TierBand
            title="Community directory"
            icon={<HandHeart className="h-4 w-4 text-accent" />}
            items={free}
          />
        )}

        {!loading && listings.length === 0 && (
          <section className="mx-auto max-w-3xl px-4 py-16 text-center">
            <p className="font-medium">No community projects are listed yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We're adding village cooperatives, women-led ventures and local operators. Run one? Add it from your dashboard and our team will check it.
            </p>
            <Button asChild variant="outline" className="mt-4 rounded-full">
              <Link to="/dashboard?section=listings">List your project</Link>
            </Button>
          </section>
        )}

        {!loading && listings.length > 0 && filtered.length === 0 && (
          <section className="mx-auto max-w-3xl px-4 py-16 text-center">
            <p className="font-medium">Nothing matches those filters yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another country or city, or clear the filters.
            </p>
            <Button variant="outline" className="mt-4 rounded-full" onClick={resetFilters}>
              Clear filters
            </Button>
          </section>
        )}

        {/* CTA */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-muted p-8 md:flex-row md:items-center md:p-12">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold md:text-3xl">
                Run a community project? Reach more travellers.
              </h2>
              <p className="mt-2 text-muted-foreground">
                Tourism companies add their projects from the dashboard. Our team checks each one
                before it goes live. Featured and Premium tiers boost placement across the directory.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/dashboard?section=listings">List your project</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/subscription">See visibility tiers</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>

      <SiteFooter />
    </div>
  );
};

function TierBand({
  title,
  icon,
  items,
  gold,
}: {
  title: string;
  icon: React.ReactNode;
  items: CBTListing[];
  gold?: boolean;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          {title}
        </h2>
        <span className="ml-auto text-xs text-muted-foreground">{items.length} projects</span>
      </div>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((l) => (
          <DiscoveryCard key={l.id} listing={l} gold={gold} />
        ))}
      </div>
    </section>
  );
}

function DiscoveryCard({ listing, gold }: { listing: CBTListing; gold?: boolean }) {
  const country = countryName(listing.country);
  const isPremium = listing.tier === "premium";
  const isFeatured = listing.tier === "featured";
  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-shadow hover:shadow-lg ${
        isPremium || gold
          ? "border-gold/60 ring-1 ring-gold/40"
          : isFeatured
          ? "border-accent/40"
          : "border-border"
      }`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <img
          src={listing.image ?? undefined}
          alt={`${listing.name}, community tourism project in ${listing.city ? `${listing.city}, ` : ""}${country}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex gap-1">
          {isPremium && (
            <Badge className="border-0 bg-gold/90 text-accent-foreground">
              <Sparkles className="mr-1 h-3 w-3" /> Premium
            </Badge>
          )}
          {isFeatured && (
            <Badge className="border-0 bg-accent/90 text-accent-foreground">
              <Star className="mr-1 h-3 w-3" /> Featured
            </Badge>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">{categoryLabel(listing.category)}</p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-tight">{listing.name}</h3>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" /> {listing.city ? `${listing.city}, ${country}` : country}
        </p>
        <p className="mt-3 line-clamp-3 text-sm text-muted-foreground font-body">
          {listing.description}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          {listing.email && (
            <a
              href={`mailto:${listing.email}`}
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              Contact project <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
          {listing.website && (
            <a
              href={listing.website}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              Website <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
          {listing.phone && <span className="text-muted-foreground">{listing.phone}</span>}
        </div>
      </div>
    </article>
  );
}

// --- Region helpers -------------------------------------------------

const REGION_MAP: Record<string, string> = {
  RW: "Africa", TZ: "Africa", KE: "Africa", ZA: "Africa", MA: "Africa", ET: "Africa",
  UG: "Africa", NA: "Africa", MG: "Africa", SN: "Africa", GH: "Africa", EG: "Africa",
  VN: "Asia", NP: "Asia", IN: "Asia", TH: "Asia", LA: "Asia", KH: "Asia",
  ID: "Asia", MY: "Asia", PH: "Asia", MN: "Asia", BT: "Asia", LK: "Asia",
  JP: "Asia", CN: "Asia",
  PE: "Latin America", GT: "Latin America", MX: "Latin America", CO: "Latin America",
  EC: "Latin America", BO: "Latin America", CR: "Latin America", BR: "Latin America",
  AR: "Latin America", CL: "Latin America", NI: "Latin America",
  AL: "Europe", IS: "Europe", GR: "Europe", ES: "Europe", IT: "Europe", FR: "Europe",
  PT: "Europe", NO: "Europe", FO: "Europe", RO: "Europe", GE: "Europe", TR: "Europe",
  NZ: "Oceania", AU: "Oceania", FJ: "Oceania", VU: "Oceania", WS: "Oceania",
  US: "North America", CA: "North America",
};

// Listings may store a country as an ISO code ("ZA") or as a name ("South Africa").
function countryCode(value: string): string {
  const v = value.trim();
  const hit = COUNTRY_CODES.find(
    (c) => c.code.toLowerCase() === v.toLowerCase() || c.name.toLowerCase() === v.toLowerCase(),
  );
  return hit?.code ?? v.toUpperCase();
}

function countryName(value: string): string {
  const v = value.trim();
  const code = countryCode(v);
  return COUNTRY_CODES.find((c) => c.code === code)?.name ?? v;
}

function countryRegion(value: string): string {
  return REGION_MAP[countryCode(value)] ?? regionForCountryName(countryName(value)) ?? "Other";
}

function groupByRegion(items: CBTListing[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of items) {
    const r = countryRegion(l.country);
    out[r] = (out[r] ?? 0) + 1;
  }
  return out;
}

export default CommunityTourismPage;

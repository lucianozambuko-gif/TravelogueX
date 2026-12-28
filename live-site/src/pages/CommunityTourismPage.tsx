import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BedDouble,
  Compass,
  Globe2,
  HandHeart,
  Radio,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import { PostcardSlot, StampSlot, TakeoverSlot } from "@/components/ads/AdSlots";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { countryCode, countryName } from "@/lib/listingCountry";
import { useCbtListings, tierRank, type CBTListing, type Tier } from "@/hooks/useCbtListings";
import { regionForCountryName } from "@/lib/countryRegions";
import ListingCard from "@/components/community/ListingCard";
import { useCompanyPageLinks, type CompanyLink } from "@/hooks/useCompanyPages";
import { exampleHostLink, exampleListings } from "@/lib/exampleListings";
import { categoryLabel, inCommunityDirectory } from "@/lib/companyListings";

type TierFilter = "all" | Tier;

const NO_COMPANIES: Record<string, CompanyLink> = {};

const CommunityTourismPage = () => {
  const { listings: all, loading } = useCbtListings();
  // Restaurants, wineries and other food businesses have their own pages under Food tourism.
  const listings = useMemo(() => all.filter((l) => inCommunityDirectory(l.category)), [all]);
  const { data: companyLinks } = useCompanyPageLinks();
  const companies = companyLinks ?? NO_COMPANIES;
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string>("all");
  const [country, setCountry] = useState<string>("all");
  const [city, setCity] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [kind, setKind] = useState<string>("all");

  const regions = useMemo(() => groupByRegion(listings), [listings]);

  // Types (homestay, tour, experience...) that have at least one listing.
  const kinds = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of listings) counts[l.category] = (counts[l.category] ?? 0) + 1;
    return Object.entries(counts).sort(([a], [b]) => categoryLabel(a).localeCompare(categoryLabel(b)));
  }, [listings]);

  // A region from the buttons or the menu starts a fresh country and city choice.
  const pickRegion = (r: string) => {
    setRegion(r);
    setCountry("all");
    setCity("all");
  };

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
    setKind("all");
  };

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return listings
      .filter((l) => {
        if (tierFilter !== "all" && l.tier !== tierFilter) return false;
        if (kind !== "all" && l.category !== kind) return false;
        if (region !== "all" && countryRegion(l.country) !== region) return false;
        if (country !== "all" && countryName(l.country) !== country) return false;
        if (city !== "all" && l.city.trim().toLowerCase() !== city.toLowerCase()) return false;
        if (query) {
          const owner = l.ownerId ? companies[l.ownerId]?.name ?? "" : "";
          const hay = `${l.name} ${l.description} ${l.city} ${countryName(l.country)} ${l.address ?? ""} ${owner} ${categoryLabel(l.category)}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt);
  }, [listings, companies, q, region, country, city, tierFilter, kind]);

  const premium = filtered.filter((l) => l.tier === "premium");
  const featured = filtered.filter((l) => l.tier === "featured");
  // Invented examples stay apart from real projects: out of the counts, filters and search results.
  const examples = exampleListings();
  const filtering = !!q || region !== "all" || country !== "all" || city !== "all" || tierFilter !== "all" || kind !== "all";
  const free = filtered.filter((l) => l.tier === "free");

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <StampSlot section="community-tourism" country={country === "all" ? undefined : country} />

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
            Homestays, tours and local experiences listed by TravelogueX members, region by region. Our
            team checks every listing before it shows.
          </p>

          {listings.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1fr]">
            <div className="relative col-span-2 lg:col-span-1">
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
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              aria-label="Type"
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All types</option>
              {kinds.map(([id, count]) => (
                <option key={id} value={id}>
                  {categoryLabel(id)} ({count})
                </option>
              ))}
            </select>
            <select
              value={region}
              onChange={(e) => pickRegion(e.target.value)}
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
              className="col-span-2 h-11 rounded-md border border-input bg-background px-3 text-sm lg:col-span-1"
            >
              <option value="all">All tiers</option>
              <option value="premium">Top picks only</option>
              <option value="featured">Featured only</option>
              <option value="free">Community listings</option>
            </select>
          </div>
          )}
          {!loading && listings.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {filtered.length} of {listings.length} project{listings.length === 1 ? "" : "s"} shown
              </span>
              {filtering && (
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
                When a community runs the project itself, more of what you spend stays local and pays for
                jobs, schools and the protection of nature and culture. Ask the host how their project works.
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
        {listings.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              <Globe2 className="mr-1 inline h-3.5 w-3.5" /> Explore by region
            </span>
            <button
              onClick={() => pickRegion("all")}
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
                  onClick={() => pickRegion(r)}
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
        )}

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
          <p className="mt-3 text-sm text-muted-foreground">
            Looking for restaurants, markets, wineries or cooking classes? See{" "}
            <Link to="/food-tourism" className="font-semibold text-accent hover:underline">Food tourism</Link>.
          </p>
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

        <TakeoverSlot section="community-tourism" country={country === "all" ? undefined : country} />
        {premium.length > 0 && (
          <TierBand
            title="Top picks"
            icon={<Sparkles className="h-4 w-4 text-gold" />}
            items={premium}
            companies={companies}
            gold
          />
        )}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><PostcardSlot section="community-tourism" country={country === "all" ? undefined : country} /></div>
        {featured.length > 0 && (
          <TierBand title="Featured" icon={<Star className="h-4 w-4 text-accent" />} items={featured} companies={companies} />
        )}
        {free.length > 0 && (
          <TierBand
            title="Community directory"
            icon={<HandHeart className="h-4 w-4 text-accent" />}
            items={free}
            companies={companies}
          />
        )}

        {!loading && listings.length === 0 && (
          <section className={`mx-auto max-w-3xl px-4 text-center ${examples.length > 0 ? "pt-10" : "py-16"}`}>
            <p className="font-medium">No community projects are listed yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Homestays, tours and local experiences will show here once our team has checked them.
            </p>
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

        {!loading && !filtering && examples.length > 0 && (
          <section aria-labelledby="examples-title" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="mb-5">
              <h2 id="examples-title" className="font-display text-2xl font-semibold">Example listings</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground font-body">
                These hosts and projects are made up to show what you'll find here as communities join. They can't be booked.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {examples.map((l) => (
                <ListingCard key={l.id} listing={l} company={exampleHostLink(l.ownerId)} />
              ))}
            </div>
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
                Any member, from travellers to agents and tourism companies, adds their projects from the
                dashboard. Our team checks each one before it goes live. Listing is free. Our team picks the Top picks and Featured listings shown first.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/dashboard?section=listings">List your project</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/dashboard?section=support">Ask to be featured</Link>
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
  companies,
  gold,
}: {
  title: string;
  icon: React.ReactNode;
  items: CBTListing[];
  companies: Record<string, CompanyLink>;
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
          <ListingCard key={l.id} listing={l} gold={gold} company={l.ownerId ? companies[l.ownerId] : null} />
        ))}
      </div>
    </section>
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

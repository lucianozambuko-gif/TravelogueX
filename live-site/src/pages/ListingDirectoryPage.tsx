import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import ListingCard from "@/components/community/ListingCard";
import { useCbtListings, tierRank } from "@/hooks/useCbtListings";
import { useCompanyPageLinks, type CompanyLink } from "@/hooks/useCompanyPages";
import { useAuth } from "@/contexts/AuthContext";
import { categoryLabel, type ListingCategory } from "@/lib/companyListings";
import { countryName } from "@/lib/listingCountry";

const NO_COMPANIES: Record<string, CompanyLink> = {};

export interface ListingDirectoryProps {
  /** Which listing types this page shows. */
  categories: ListingCategory[];
  image: string;
  kicker: string;
  title: string;
  subtitle: string;
  /** What a business lists here, for the empty state and the call to list. */
  listWhat: string;
  searchPlaceholder: string;
}

/**
 * A directory of member listings of a few types, e.g. /transport or /things-to-do.
 * Same listings, cards, approval and enquiries as the community tourism directory.
 */
const ListingDirectoryPage = ({ categories, image, kicker, title, subtitle, listWhat, searchPlaceholder }: ListingDirectoryProps) => {
  const { user } = useAuth();
  const { listings: all, loading } = useCbtListings();
  const { data: companyLinks } = useCompanyPageLinks();
  const companies = companyLinks ?? NO_COMPANIES;
  const listings = useMemo(() => all.filter((l) => categories.includes(l.category as ListingCategory)), [all, categories]);

  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [country, setCountry] = useState("all");

  // Only offer types and countries that have listings, so every choice returns results.
  const kinds = useMemo(() => categories.filter((c) => listings.some((l) => l.category === c)), [categories, listings]);
  const countries = useMemo(
    () => [...new Set(listings.map((l) => countryName(l.country)).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [listings],
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return listings
      .filter((l) => {
        if (kind !== "all" && l.category !== kind) return false;
        if (country !== "all" && countryName(l.country) !== country) return false;
        if (query) {
          const owner = l.ownerId ? companies[l.ownerId]?.name ?? "" : "";
          const hay = `${l.name} ${l.description} ${l.city} ${countryName(l.country)} ${owner} ${categoryLabel(l.category)}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt);
  }, [listings, companies, q, kind, country]);

  const listHref = user ? "/dashboard?section=listings" : "/register?portal=tourism_company";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <PageBanner image={image} kicker={kicker} title={title} subtitle={subtitle}>
        <Button asChild variant="outline" className="mt-4 border-white/60 bg-white/10 text-white hover:bg-white/20">
          <Link to={listHref}>List {listWhat}</Link>
        </Button>
      </PageBanner>

      <main className="container flex-1 py-8 font-body">
        <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[1fr_auto_auto]">
          <label className="relative block">
            <span className="sr-only">Search</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="pl-9" />
          </label>
          <select
            aria-label="Type"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Every type</option>
            {kinds.map((c) => (
              <option key={c} value={c}>{categoryLabel(c)}</option>
            ))}
          </select>
          <select
            aria-label="Country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Every country</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          {loading ? "Loading…" : `${filtered.length} ${filtered.length === 1 ? "listing" : "listings"}`}
        </p>

        {loading ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-72 w-full rounded-2xl" />)}
          </div>
        ) : filtered.length > 0 ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((l) => (
              <ListingCard key={l.id} listing={l} gold={l.tier === "premium"} company={l.ownerId ? companies[l.ownerId] : null} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold text-foreground">
              {listings.length === 0 ? `No ${listWhat} listed yet.` : "Nothing matches your search."}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {listings.length === 0
                ? "Businesses list for free, and each listing is checked by our team before it shows here."
                : "Try another type or country."}
            </p>
            {listings.length === 0 && (
              <Button asChild className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark">
                <Link to={listHref}>List {listWhat}</Link>
              </Button>
            )}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

export const TransportPage = () => (
  <ListingDirectoryPage
    categories={["car_rental", "transfer", "bus_coach", "rail", "boat_ferry", "flight"]}
    image="/images/airport.jpg"
    kicker="Transport"
    title="Getting there and getting around"
    subtitle="Car hire, transfers, buses, trains, ferries and small airlines, listed by the businesses that run them."
    listWhat="your transport"
    searchPlaceholder="Search by place, route or company"
  />
);

export const ThingsToDoPage = () => (
  <ListingDirectoryPage
    categories={["attraction", "museum_heritage", "entertainment", "excursion", "travel_package"]}
    image="/images/castle.jpg"
    kicker="Things to do"
    title="Attractions, excursions and trips"
    subtitle="Parks, museums, heritage sites, shows, day trips and travel packages, listed by the people who run them."
    listWhat="your attraction or trip"
    searchPlaceholder="Search by place, attraction or company"
  />
);

export default ListingDirectoryPage;

import { Link } from "react-router-dom";
import { Home } from "lucide-react";
import ListingCard from "@/components/community/ListingCard";
import { useCbtListings, tierRank } from "@/hooks/useCbtListings";
import { useCompanyPageLinks } from "@/hooks/useCompanyPages";
import { isStayCategory } from "@/lib/companyListings";
import { countryName } from "@/lib/listingCountry";

/** Matches a typed destination against a stay's name, town and country. */
export function matchesDestination(
  l: { name: string; city: string; country: string },
  destination: string,
): boolean {
  const q = destination.trim().toLowerCase();
  if (!q) return true;
  return `${l.name} ${l.city} ${l.country} ${countryName(l.country)}`.toLowerCase().includes(q);
}

/** Approved stays from tourism companies on TravelogueX, shown on Accommodation & More under the stays search. */
const HostStaysSection = ({ destination }: { destination: string }) => {
  const { listings, loading } = useCbtListings();
  const { data: companies = {} } = useCompanyPageLinks();
  const stays = listings.filter((l) => isStayCategory(l.category));
  if (loading || stays.length === 0) return null;

  const shown = stays
    .filter((l) => matchesDestination(l, destination))
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt);

  return (
    <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Home className="h-5 w-5 text-accent" /> Stays from local hosts
          </h2>
          <p className="mt-1 text-sm text-muted-foreground font-body">
            Homestays, guesthouses and lodges run by tourism companies on TravelogueX. Send your dates and the host replies in
            your Messages.
          </p>
        </div>
        <Link to="/community-tourism" className="text-sm font-semibold text-accent hover:underline">
          Tours and experiences
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground font-body">
          No host stays{destination.trim() ? ` in "${destination.trim()}"` : ""} yet. Search stays above to see our
          partners' hotels.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, 12).map((l) => (
            <ListingCard key={l.id} listing={l} company={l.ownerId ? companies[l.ownerId] : null} />
          ))}
        </div>
      )}
    </section>
  );
};

export default HostStaysSection;

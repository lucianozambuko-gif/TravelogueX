import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import SiteHeader from "@/components/SiteHeader";
import { PostcardSlot, StampSlot } from "@/components/ads/AdSlots";
import PageBanner from "@/components/PageBanner";
import SiteFooter from "@/components/SiteFooter";
import SearchFilters from "@/components/SearchFilters";
import TripCard from "@/components/TripCard";
import { usePublicTrips } from "@/hooks/useTrips";
import { useMyAiTrips } from "@/hooks/useAiTrips";
import type { DisplayTrip } from "@/components/TripCard";
import { dbTripToDisplay } from "@/lib/dataConverters";
import { isTripPriority, usePrioritySlots } from "@/lib/priorityData";
import { Skeleton } from "@/components/ui/skeleton";

const SearchPage = () => {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const { data: dbTrips, isLoading } = usePublicTrips();
  const { data: prioritySlots } = usePrioritySlots();
  const { data: myAiTrips } = useMyAiTrips();

  const myAiDisplayTrips = useMemo<DisplayTrip[]>(
    () =>
      (myAiTrips ?? []).map((t) => ({
        id: t.id,
        title: t.title,
        memberId: "",
        memberName: "You (AI-built)",
        countries: t.trip_data?.countries ?? [],
        locations: t.trip_data?.locations ?? [],
        totalDays: t.trip_data?.itinerary?.length ?? 0,
        totalCost: Number(t.trip_data?.totalCost ?? 0),
        costCurrency: t.form_inputs?.currency || t.trip_data?.currency || "USD",
        classifications: [],
        source: "ai" as const,
      })),
    [myAiTrips]
  );

  const sortedTrips = useMemo(() => {
    const trips = [...myAiDisplayTrips, ...(dbTrips ?? []).map(dbTripToDisplay)];
    const filtered = trips.filter((trip) => {
      if (query) {
        const q = query.toLowerCase();
        const match =
          trip.title.toLowerCase().includes(q) ||
          trip.memberName.toLowerCase().includes(q) ||
          trip.countries.some((c) => c.toLowerCase().includes(q)) ||
          trip.locations.some((l) => l.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (filters.country && filters.country !== "all") {
        if (!trip.countries.includes(filters.country)) return false;
      }
      if (filters.city && filters.city !== "all") {
        if (!trip.locations.some((l) => l.toLowerCase() === filters.city.toLowerCase())) return false;
      }
      if (filters.classification && filters.classification !== "all") {
        if (trip.source === "ai") return false;
        if (!trip.classifications.includes(filters.classification)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      // Own AI-built trips first so members can always find their own plans
      if (a.source === "ai" && b.source !== "ai") return -1;
      if (b.source === "ai" && a.source !== "ai") return 1;
      const aPriority = isTripPriority(prioritySlots, a.memberId, a.countries, a.classifications, filters.country, filters.classification);
      const bPriority = isTripPriority(prioritySlots, b.memberId, b.countries, b.classifications, filters.country, filters.classification);
      if (aPriority && !bPriority) return -1;
      if (!aPriority && bPriority) return 1;
      return 0;
    });
  }, [dbTrips, myAiDisplayTrips, query, filters, prioritySlots]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <PageBanner image="/images/halong.jpg" title="Find your next journey" subtitle="Real trips documented by travellers, with routes, costs and tips you can follow." />

      <StampSlot section="search" country={filters.country || undefined} />

      <div className="container py-8 flex-1">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-foreground">Search Trips</h2>
          <p className="text-sm text-muted-foreground font-body mt-1">
            {isLoading ? "Loading..." : (
              <>
                {sortedTrips.length} result{sortedTrips.length !== 1 ? "s" : ""} found
                {query && <> for "<span className="font-medium text-foreground">{query}</span>"</>}
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <aside className="lg:col-span-1">
            <SearchFilters
              initialQuery={query}
              onSearch={setQuery}
              onFilterChange={(f) => setFilters((prev) => ({ ...prev, ...f }))}
            />
          </aside>

          <main className="lg:col-span-3">
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-48 w-full rounded-lg" />)}
              </div>
            ) : sortedTrips.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {sortedTrips.map((trip, i) => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    index={i}
                    isPriority={isTripPriority(prioritySlots, trip.memberId, trip.countries, trip.classifications, filters.country, filters.classification)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-muted-foreground font-body">No trips match your search criteria.</p>
              </div>
            )}
            {!isLoading && <PostcardSlot section="search" country={filters.country || undefined} />}
          </main>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default SearchPage;

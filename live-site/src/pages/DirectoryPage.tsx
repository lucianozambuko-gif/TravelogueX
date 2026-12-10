import { useState, useMemo } from "react";
import SiteHeader from "@/components/SiteHeader";
import PageBanner from "@/components/PageBanner";
import SiteFooter from "@/components/SiteFooter";
import MemberSearchFilters from "@/components/MemberSearchFilters";
import MemberCard from "@/components/MemberCard";
import { usePublicMembers } from "@/hooks/useMembers";
import { useSocialAccountsFor } from "@/hooks/useCreator";
import { dbMemberToDisplay } from "@/lib/dataConverters";
import { Skeleton } from "@/components/ui/skeleton";

const DirectoryPage = () => {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const { data: dbMembers, isLoading } = usePublicMembers();
  const { data: socialsByMember = {} } = useSocialAccountsFor((dbMembers ?? []).map((m) => m.id));

  const filteredMembers = useMemo(() => {
    const members = (dbMembers ?? []).map(dbMemberToDisplay);
    return members.filter((member) => {
      if (query) {
        const q = query.toLowerCase();
        if (!member.fullName.toLowerCase().includes(q) && !member.description.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filters.residence && filters.residence !== "all") {
        if ((member.currentCountry ?? "").toLowerCase() !== filters.residence.toLowerCase()) return false;
      }
      if (filters.country && filters.country !== "all") {
        if (!member.countriesVisited.includes(filters.country)) return false;
      }
      if (filters.city && filters.city !== "all") {
        if (!member.citiesVisited.some((c) => c.toLowerCase() === filters.city.toLowerCase())) return false;
      }
      if (filters.classification && filters.classification !== "all") {
        if (!member.classifications.includes(filters.classification)) return false;
      }
      return true;
    });
  }, [dbMembers, query, filters]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <PageBanner image="/images/castle.jpg" title="Meet the travel community" subtitle="Find travellers by where they have been and where they live, then connect." />

      <div className="container py-8 flex-1">
        <div className="mb-6">
          <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
            Member Directory
          </p>
          <h2 className="font-display text-2xl font-bold text-foreground">Search Members</h2>
          <p className="text-sm text-muted-foreground font-body mt-1">
            {isLoading ? "Loading..." : (
              <>
                {filteredMembers.length} member{filteredMembers.length !== 1 ? "s" : ""} found
                {query && <> matching "<span className="font-medium text-foreground">{query}</span>"</>}
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <aside className="lg:col-span-1">
            <MemberSearchFilters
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
            ) : filteredMembers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {filteredMembers.map((member, i) => (
                  <MemberCard key={member.id} member={member} index={i} socials={socialsByMember[member.id]} />
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-muted-foreground font-body">No members match your search criteria.</p>
              </div>
            )}
          </main>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default DirectoryPage;

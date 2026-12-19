import { useState, useMemo } from "react";
import SiteHeader from "@/components/SiteHeader";
import PageBanner from "@/components/PageBanner";
import SiteFooter from "@/components/SiteFooter";
import { TRIP_CLASSIFICATIONS } from "@/lib/mockData";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, MapPin, Tag, Users, FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import LeaderboardList from "@/components/LeaderboardList";
import AuthorLeaderboardList from "@/components/AuthorLeaderboardList";
import { usePublicTrips } from "@/hooks/useTrips";
import { usePublicMembers } from "@/hooks/useMembers";
import { dbTripToDisplay, dbMemberToDisplay } from "@/lib/dataConverters";
import { useLeaderboardRatings } from "@/hooks/useLeaderboardRatings";
import { rankAuthors, rankTrips } from "@/lib/leaderboard";

const LeaderboardPage = () => {
  const [mainTab, setMainTab] = useState("trips");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [selectedClassification, setSelectedClassification] = useState("all");
  const [authorCountry, setAuthorCountry] = useState("all");
  const [authorClassification, setAuthorClassification] = useState("all");

  const { data: dbTrips, isLoading: tripsLoading } = usePublicTrips();
  const { data: dbMembers, isLoading: membersLoading } = usePublicMembers();

  const { data: ratings } = useLeaderboardRatings();

  const allTrips = useMemo(
    () => (dbTrips ?? []).map((t) => ({ ...dbTripToDisplay(t), createdAt: t.created_at })),
    [dbTrips],
  );
  const allMembers = useMemo(() => (dbMembers ?? []).map(dbMemberToDisplay), [dbMembers]);
  // Public trips per author, counted from the trips themselves.
  const publicTripCounts = useMemo(() => {
    const m = new Map<string, number>();
    allTrips.forEach((t) => t.memberId && m.set(t.memberId, (m.get(t.memberId) ?? 0) + 1));
    return m;
  }, [allTrips]);

  const allTripCountries = useMemo(() => {
    const set = new Set<string>();
    allTrips.forEach((t) => t.countries.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [allTrips]);

  const allAuthorCountries = useMemo(() => {
    const set = new Set<string>();
    allMembers.forEach((m) => m.countriesVisited.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [allMembers]);

  const usedClassifications = useMemo(() => {
    const set = new Set<string>();
    allTrips.forEach((t) => t.classifications.forEach((c) => set.add(c)));
    return TRIP_CLASSIFICATIONS.filter((c) => set.has(c.value));
  }, [allTrips]);

  const authorClassifications2 = useMemo(() => {
    const set = new Set<string>();
    allMembers.forEach((m) => m.classifications.forEach((c) => set.add(c)));
    return TRIP_CLASSIFICATIONS.filter((c) => set.has(c.value));
  }, [allMembers]);

  const filteredTrips = useMemo(() => {
    let filtered = allTrips;
    if (selectedCountry !== "all") {
      filtered = filtered.filter((t) => t.countries.includes(selectedCountry));
    }
    if (selectedClassification !== "all") {
      filtered = filtered.filter((t) => t.classifications.includes(selectedClassification));
    }
    return rankTrips(filtered, ratings?.trips ?? new Map());
  }, [allTrips, selectedCountry, selectedClassification, ratings]);

  const filteredAuthors = useMemo(() => {
    let filtered = allMembers;
    if (authorCountry !== "all") {
      filtered = filtered.filter((m) => m.countriesVisited.includes(authorCountry));
    }
    if (authorClassification !== "all") {
      filtered = filtered.filter((m) => m.classifications.includes(authorClassification));
    }
    return rankAuthors(filtered, publicTripCounts, ratings?.members ?? new Map());
  }, [allMembers, authorCountry, authorClassification, publicTripCounts, ratings]);

  const isLoading = tripsLoading || membersLoading;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <PageBanner image="/images/burj.jpg" title="Top travel storytellers" subtitle="The trips members rate highest, and the authors who share the most." />

      <div className="container py-8 flex-1">
        <div className="mb-8 pb-6 border-b border-border">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-accent/10">
              <Trophy className="h-5 w-5 text-accent" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Leaderboard</h2>
              <p className="text-sm text-muted-foreground font-body">
                Trips are ranked by members' star ratings. Authors are ranked by the trips they share, then their rating.
              </p>
            </div>
          </div>
        </div>

        <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
          <TabsList className="mb-6 w-full sm:w-auto">
            <TabsTrigger value="trips" className="gap-1.5 flex-1 sm:flex-initial min-w-0 text-xs sm:text-sm px-2 sm:px-3">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Trip Leaderboard</span>
            </TabsTrigger>
            <TabsTrigger value="authors" className="gap-1.5 flex-1 sm:flex-initial min-w-0 text-xs sm:text-sm px-2 sm:px-3">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Author Leaderboard</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="trips">
            <div className="flex gap-3 mb-5 flex-wrap">
              <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                <SelectTrigger className="w-56">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue placeholder="All Countries" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {allTripCountries.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedClassification} onValueChange={setSelectedClassification}>
                <SelectTrigger className="w-56">
                  <div className="flex items-center gap-2">
                    <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue placeholder="All Classifications" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classifications</SelectItem>
                  {usedClassifications.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground font-body mb-3">
                  {filteredTrips.length} trip{filteredTrips.length !== 1 ? "s" : ""}
                </p>
                <LeaderboardList trips={filteredTrips} />
              </>
            )}
          </TabsContent>

          <TabsContent value="authors">
            <div className="flex gap-3 mb-5 flex-wrap">
              <Select value={authorCountry} onValueChange={setAuthorCountry}>
                <SelectTrigger className="w-56">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue placeholder="All Countries" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {allAuthorCountries.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={authorClassification} onValueChange={setAuthorClassification}>
                <SelectTrigger className="w-56">
                  <div className="flex items-center gap-2">
                    <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue placeholder="All Classifications" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classifications</SelectItem>
                  {authorClassifications2.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground font-body mb-3">
                  {filteredAuthors.length} author{filteredAuthors.length !== 1 ? "s" : ""}
                </p>
                <AuthorLeaderboardList members={filteredAuthors} />
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <SiteFooter />
    </div>
  );
};

export default LeaderboardPage;

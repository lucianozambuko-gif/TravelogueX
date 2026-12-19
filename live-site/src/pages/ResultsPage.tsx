import { useMemo } from "react";
import { useSearchParams, Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Users, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MemberShieldRating from "@/components/MemberShieldRating";
import MemberAvatar from "@/components/MemberAvatar";
import TripInquiryDialog from "@/components/TripInquiryDialog";
import { getClassificationLabel } from "@/lib/mockData";
import { formatTripCost } from "@/lib/tripCost";
import { useCurrency } from "@/contexts/CurrencyContext";
import { usePublicTrips } from "@/hooks/useTrips";
import { usePublicMembers } from "@/hooks/useMembers";
import { dbTripToDisplay, dbMemberToDisplay } from "@/lib/dataConverters";
import type { DisplayTrip } from "@/components/TripCard";
import OrganisedByBadge from "@/components/OrganisedByBadge";
import type { DisplayMember } from "@/components/MemberCard";

const SmallTripCard = ({ trip }: { trip: DisplayTrip }) => {
  const { convert, format } = useCurrency();
  const navigate = useNavigate();
  // The card is a link, so the country names inside are buttons: a link inside a link is invalid HTML.
  return (
    <Link to={`/trip/${trip.id}`} className="block group">
      <div className="bg-card border border-border rounded-md p-3 hover:border-accent/40 transition-colors">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display text-sm font-semibold text-foreground group-hover:text-accent transition-colors mb-1 leading-snug">
              {trip.title}
            </h4>
            {trip.isOrganised && (
              <OrganisedByBadge memberId={trip.memberId} name={trip.memberName} className="mb-1.5" />
            )}
            <p className="text-[11px] text-muted-foreground font-body mb-1.5">
              by {trip.memberName} ·{" "}
              {trip.countries.map((country, i) => (
                <span key={country}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      navigate(`/results?type=country&value=${encodeURIComponent(country)}`);
                    }}
                    className="hover:text-accent hover:underline transition-colors"
                  >
                    {country}
                  </button>
                  {i < trip.countries.length - 1 && ", "}
                </span>
              ))}
            </p>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-body">
              <span>{trip.totalDays} days</span>
              {formatTripCost(trip.totalCost, trip.costCurrency, convert, format) && (
                <span>{formatTripCost(trip.totalCost, trip.costCurrency, convert, format)}</span>
              )}
            </div>
          </div>
          <div onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} className="shrink-0">
            <TripInquiryDialog
              tripId={trip.id}
              tripTitle={trip.title}
              tripAuthorMemberId={trip.memberId}
              tripAuthorName={trip.memberName}
            >
              <Button variant="outline" size="sm" className="text-[10px] h-7 gap-1">
                <MessageSquare className="h-3 w-3" /> Ask
              </Button>
            </TripInquiryDialog>
          </div>
        </div>
      </div>
    </Link>
  );
};

const SmallMemberCard = ({ member }: { member: DisplayMember }) => {
  const navigate = useNavigate();
  return (
  <Link to={`/member/${member.id}`} className="block group">
    <div className="bg-card border border-border rounded-md p-3 hover:border-accent/40 transition-colors flex items-start gap-3">
      <MemberAvatar
        currentUrl={member.avatarUrl}
        fallbackInitials={member.fullName.split(" ").map(n => n[0]).join("").slice(0, 2)}
        size="sm"
      />
      <div className="min-w-0">
        <h4 className="font-display text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
          {member.fullName}
        </h4>
        <p className="text-[11px] text-muted-foreground font-body flex flex-wrap items-center gap-0.5">
          {member.countriesVisited.slice(0, 3).map((country, i) => (
            <span key={country}>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigate(`/results?type=country&value=${encodeURIComponent(country)}`);
                }}
                className="hover:text-accent hover:underline transition-colors"
              >
                {country}
              </button>
              {i < Math.min(member.countriesVisited.length, 3) - 1 && ", "}
            </span>
          ))}
          {member.countriesVisited.length > 3 && (
            <span>+{member.countriesVisited.length - 3}</span>
          )}
          <span>· {member.tripCount} trips</span>
        </p>
        <div className="flex items-center justify-between gap-2 mt-1.5">
          {member.consultancyAvailable ? (
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 gap-1">
              <MessageSquare className="h-2.5 w-2.5 text-accent" />
              Paid
              {(member.consultancyType === "paid" || member.consultancyType === "both") && member.consultancyRate && (
                <span className="ml-0.5">{member.consultancyCurrency} {member.consultancyRate}/s</span>
              )}
            </Badge>
          ) : (
            <span className="text-[9px] text-muted-foreground">No consultancy</span>
          )}
          <MemberShieldRating memberId={member.id} compact />
        </div>
      </div>
    </div>
  </Link>
  );
};

const ResultsPage = () => {
  const [searchParams] = useSearchParams();
  const type = searchParams.get("type");
  const value = searchParams.get("value") || "";
  const { data: dbTrips, isLoading: tripsLoading } = usePublicTrips();
  const { data: dbMembers, isLoading: membersLoading } = usePublicMembers();

  const { pageTitle, matchedTrips, matchedMembers } = useMemo(() => {
    const allTrips = (dbTrips ?? []).map(dbTripToDisplay);
    const allMembers = (dbMembers ?? []).map(dbMemberToDisplay);
    let title = "";
    let trips: DisplayTrip[] = [];
    let members: DisplayMember[] = [];

    if (type === "classification") {
      title = getClassificationLabel(value);
      trips = allTrips.filter((t) => t.classifications.includes(value));
      members = allMembers.filter((m) => m.classifications.includes(value));
    } else if (type === "country") {
      title = value;
      trips = allTrips.filter((t) => t.countries.includes(value));
      members = allMembers.filter((m) => m.countriesVisited.includes(value));
    } else if (type === "location") {
      title = value;
      trips = allTrips.filter((t) => t.locations.includes(value));
      members = [];
    }

    return { pageTitle: title, matchedTrips: trips, matchedMembers: members };
  }, [dbTrips, dbMembers, type, value]);

  const isLoading = tripsLoading || membersLoading;

  // Opened without a country, trip type or place (old links did this): the page would have no title.
  const validType = type === "classification" || type === "country" || type === "location";
  if (!validType || !value) return <Navigate to="/search" replace />;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1">
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body"
        >
          <ArrowLeft className="h-3 w-3" /> Back
        </button>

        <div className="mb-8">
          <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
            {type === "classification" ? "Trip Classification" : type === "location" ? "Location" : "Country"}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">
            {pageTitle}
          </h1>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-md" />)}</div>
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-md" />)}</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section>
              <div className="flex items-center gap-2 mb-4">
                <FileText className="h-4 w-4 text-accent" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Trips ({matchedTrips.length})
                </h2>
              </div>
              {matchedTrips.length > 0 ? (
                <div className="space-y-2">
                  {matchedTrips.map((trip) => (
                    <SmallTripCard key={trip.id} trip={trip} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground font-body bg-card border border-border rounded-md p-4">
                  No trips found for this {type === "classification" ? "classification" : type === "location" ? "location" : "country"}.
                </p>
              )}
            </section>

            <section>
              <div className="flex items-center gap-2 mb-4">
                <Users className="h-4 w-4 text-accent" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Specialist Members ({matchedMembers.length})
                </h2>
              </div>
              {matchedMembers.length > 0 ? (
                <div className="space-y-2">
                  {matchedMembers.map((member) => (
                    <SmallMemberCard key={member.id} member={member} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground font-body bg-card border border-border rounded-md p-4">
                  No members specialize in this {type === "classification" ? "classification" : type === "location" ? "location" : "country"}.
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      <SiteFooter />
    </div>
  );
};

export default ResultsPage;

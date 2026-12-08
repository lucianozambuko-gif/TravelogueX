import { Link } from "react-router-dom";
import { MapPin, Calendar, DollarSign, Lock, Crown, Eye, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePublicTrips, DbTrip } from "@/hooks/useTrips";
import { getClassificationLabel } from "@/lib/mockData";
import TripInquiryDialog from "@/components/TripInquiryDialog";
import { useCurrency } from "@/contexts/CurrencyContext";

const getCostLabel = (cost: number) => {
  if (cost <= 0) return "—";
  if (cost < 500) return "$";
  if (cost < 2000) return "$$";
  if (cost < 5000) return "$$$";
  return "$$$$";
};

const BlurredTripCard = ({ trip, isPaid, isOwn }: { trip: DbTrip; isPaid: boolean; isOwn: boolean }) => {
  const memberName = trip.member?.full_name || "Member";
  const { convert, format } = useCurrency();
  const upgradePrice = format(convert(5, "EUR"));

  return (
    <div className="relative bg-card border border-border rounded-lg p-5 overflow-hidden">
      {/* Always visible: title, countries, author */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="font-display text-base font-semibold text-card-foreground leading-snug">
          {trip.title}
        </h3>
        <Badge variant="outline" className="text-[10px] shrink-0">Member</Badge>
      </div>

      <p className="text-sm text-muted-foreground font-body mb-2">
        by <span className="font-medium text-foreground">{memberName}</span>
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground mb-3">
        <span className="flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          {trip.countries.slice(0, 3).join(", ")}
          {trip.countries.length > 3 && ` +${trip.countries.length - 3}`}
        </span>
        <span className="flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {trip.total_days} days
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {trip.classifications.slice(0, 3).map((cls) => (
          <Badge key={cls} variant="secondary" className="text-[10px] uppercase tracking-wider px-2 py-0.5">
            {getClassificationLabel(cls)}
          </Badge>
        ))}
      </div>

      {/* Blurred section for non-subscribers */}
      {!isPaid && (
        <>
          <div className="relative mt-3">
            <div className="blur-sm select-none pointer-events-none space-y-2">
              <p className="text-xs text-muted-foreground font-body">
                Day 1: Arrival at the main hub. Check in at accommodation and orientation walk through the old quarter...
              </p>
              <p className="text-xs text-muted-foreground font-body">
                Day 2: Full-day excursion to the surrounding highlands with local guide...
              </p>
              <div className="flex gap-2">
                <Badge variant="outline" className="text-[10px]">
                  <DollarSign className="h-2.5 w-2.5" /> {getCostLabel(trip.total_cost)}
                </Badge>
                <Badge variant="outline" className="text-[10px]">Difficulty: {trip.difficulty}/5</Badge>
              </div>
            </div>

            {/* Upgrade overlay */}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-[2px] rounded-md">
              <Lock className="h-5 w-5 text-accent mb-2" />
              <p className="text-xs font-semibold text-foreground font-body mb-1">Full Details Locked</p>
              <Link to="/subscription">
                <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
                  <Crown className="h-3 w-3" /> Upgrade to View — {upgradePrice}/yr
                </Button>
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Full details for subscribers */}
      {isPaid && (
        <div className="mt-3 space-y-2">
          {trip.description && (
            <p className="text-xs text-muted-foreground font-body line-clamp-3">{trip.description}</p>
          )}
          <div className="flex gap-2">
            <Badge variant="outline" className="text-[10px]">
              <DollarSign className="h-2.5 w-2.5 mr-0.5" /> {getCostLabel(trip.total_cost)}
            </Badge>
            <Badge variant="outline" className="text-[10px]">Difficulty: {trip.difficulty}/5</Badge>
          </div>
          <div className="flex gap-2 mt-1">
            <Link to={`/trip/${trip.id}`}>
              <Button variant="outline" size="sm" className="text-xs font-body gap-1.5">
                <Eye className="h-3 w-3" /> View Full Trip
              </Button>
            </Link>
            {!isOwn && trip.member_id && (
              <TripInquiryDialog
                tripId={trip.id}
                tripTitle={trip.title}
                tripAuthorMemberId={trip.member_id}
                tripAuthorName={memberName}
              />
            )}
          </div>
        </div>
      )}

      {/* Inquiry button for non-subscribers (visible below blurred area) */}
      {!isPaid && !isOwn && trip.member_id && (
        <div className="mt-3">
          <TripInquiryDialog
            tripId={trip.id}
            tripTitle={trip.title}
            tripAuthorMemberId={trip.member_id}
            tripAuthorName={memberName}
          >
            <Button variant="outline" size="sm" className="text-xs font-body gap-1.5 w-full">
              <MessageSquare className="h-3 w-3" /> Ask About This Trip
            </Button>
          </TripInquiryDialog>
        </div>
      )}
    </div>
  );
};

const CommunityTripsTab = ({ isPaidUser, currentUserId }: { isPaidUser: boolean; currentUserId?: string }) => {
  const { data: trips, isLoading } = usePublicTrips();

  // Filter out user's own trips
  const otherTrips = trips?.filter((t) => t.user_id !== currentUserId) || [];

  if (isLoading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading community trips…</p>;
  }

  if (otherTrips.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <MapPin className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground font-body">No community trips posted yet.</p>
        <p className="text-xs text-muted-foreground font-body mt-1">Be the first to share your travel experience!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground font-body">
        {otherTrips.length} trip{otherTrips.length !== 1 ? "s" : ""} shared by the community
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {otherTrips.map((trip) => (
          <BlurredTripCard key={trip.id} trip={trip} isPaid={isPaidUser} isOwn={trip.user_id === currentUserId} />
        ))}
      </div>
    </div>
  );
};

export default CommunityTripsTab;

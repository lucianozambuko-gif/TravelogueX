import { useParams, Link } from "react-router-dom";
import TripPhotoGallery from "@/components/trips/TripPhotoGallery";
import { MapPin, Calendar, DollarSign, Clock, ExternalLink, ArrowLeft, Car, Bed, Activity, FileText, Lock, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { TripRouteMap } from "@/components/TravelMap";
import MapErrorBoundary from "@/components/MapErrorBoundary";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TripSocialActions from "@/components/TripSocialActions";
import TripSwitchesCard from "@/components/share/TripSwitchesCard";
import { SpotlightSlot } from "@/components/ads/AdSlots";
import TripStarRating from "@/components/TripStarRating";
import TripInquiryDialog from "@/components/TripInquiryDialog";
import { useTripById } from "@/hooks/useTrips";
import { useTripItinerary, useMemberOffers } from "@/hooks/usePlan";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { getClassificationLabel } from "@/lib/mockData";
import { formatTripCost } from "@/lib/tripCost";
import { format } from "date-fns";
import TripBookingsPanel from "@/components/trips/TripBookingsPanel";

const difficultyLabel = (d: number) =>
  ["Very Easy", "Easy", "Moderate", "Challenging", "Extreme"][Math.min(d, 5) - 1] || "—";

const TripDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { data: trip, isLoading, error } = useTripById(id);
  // IMPORTANT: All hooks must run on every render. Calling useAuth /
  // useIsViewerPaid after the early returns below causes a "rendered more
  // hooks than during previous render" crash whenever the trip is still
  // loading or fails to load (e.g. a user clicking through to their own
  // trip while the request is in flight).
  const { isPaid, loading: subLoading } = useIsViewerPaid();
  const { user } = useAuth();
  // The full itinerary only comes back for paying members (or the free week), the owner and admins.
  const { data: itineraryData, isLoading: itineraryLoading } = useTripItinerary(trip?.id);
  const { data: authorOffers } = useMemberOffers(trip?.is_organised ? trip.member_id : null);
  const { convert, format: fmtCurrency } = useCurrency();
  const tripCostLabel = trip
    ? formatTripCost(trip.total_cost, trip.cost_currency, convert, fmtCurrency)
    : "";

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="container py-8 flex-1 space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-64 w-full" />
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground font-body">Trip not found.</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const member = trip.member;
  const itinerary = Array.isArray(itineraryData) ? (itineraryData as any[]) : [];
  const isOwnTrip = user?.id === trip.user_id;
  const itineraryLocked = !isOwnTrip && !isPaid && !subLoading;
  const showOrganised = !!trip.is_organised && authorOffers?.organised_trips === true;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1">
        <Link to="/search" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body">
          <ArrowLeft className="h-3 w-3" /> Back to search
        </Link>

        {/* Header */}
        <div className="mb-8">
          {showOrganised && (
            <Badge className="mb-2 bg-[#10B981] text-white hover:bg-[#10B981] font-body text-[10px] uppercase tracking-wider">
              Organised trip · bookable
            </Badge>
          )}
          <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">{trip.title}</h1>

          {member && (
            <p className="text-sm text-muted-foreground font-body mb-4">
              Documented by{" "}
              <Link to={`/member/${member.id}`} className="font-medium text-foreground hover:text-accent transition-colors">
                {member.full_name}
              </Link>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground mb-4">
            {trip.countries.length > 0 && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {trip.countries.join(", ")}
              </span>
            )}
            {trip.start_date && trip.end_date && (
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {format(new Date(trip.start_date), "dd MMM yyyy")} – {format(new Date(trip.end_date), "dd MMM yyyy")}
              </span>
            )}
            {trip.total_days > 0 && (
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {trip.total_days} days
              </span>
            )}
            {trip.total_cost > 0 && (
              <span className="flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5" />
                {tripCostLabel}
              </span>
            )}
            {trip.difficulty && (
              <Badge variant="outline" className="text-[10px]">{difficultyLabel(trip.difficulty)}</Badge>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {trip.classifications.map((cls) => (
              <Badge key={cls} variant="secondary" className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5">
                {getClassificationLabel(cls)}
              </Badge>
            ))}
          </div>

          {trip.transport.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground font-body flex items-center gap-1 mr-1">
                <Car className="h-3 w-3" /> Transport:
              </span>
              {trip.transport.map((t) => (
                <Badge key={t} variant="outline" className="text-[10px] font-medium px-2 py-0.5">{t}</Badge>
              ))}
            </div>
          )}

          <div className="mt-5">
            {trip.is_public ? (
              <TripSocialActions tripId={trip.id} tripTitle={trip.title} size="page" />
            ) : (
              <p className="text-sm text-muted-foreground font-body">This trip is private, so only you can see it. Make it public to share it.</p>
            )}
          </div>
        </div>

        <SpotlightSlot section="trip" country={trip.countries[0]} />

        {/* The owner's own bookings for this trip (private: only the owner sees them) */}
        {isOwnTrip && (
          <div className="my-6">
            <TripBookingsPanel tripId={trip.id} />
          </div>
        )}

        {/* Gated content for guests only (signed-in users get full access; own trip always full) */}
        {!subLoading && !user && !isOwnTrip ? (
          <div className="relative mt-4">
            {/* Blurred stand-in text; no made-up price or difficulty that could contradict the badges above */}
            <div className="blur-sm select-none pointer-events-none space-y-4">
              <div className="bg-card border border-border rounded-lg p-4 space-y-2">
                <p className="text-xs text-muted-foreground font-body">
                  Day 1: Arrival at the main hub. Check in at accommodation and orientation walk through the old quarter...
                </p>
                <p className="text-xs text-muted-foreground font-body">
                  Day 2: Full-day excursion to the surrounding highlands with local guide...
                </p>
                <p className="text-xs text-muted-foreground font-body">
                  Day 3: Free morning to explore local markets. Afternoon transfer to coastal region...
                </p>
              </div>
              <div className="bg-card border border-border rounded-lg p-4 space-y-2">
                <p className="text-xs text-muted-foreground font-body">
                  Accommodation details, route maps, costs breakdown, and more...
                </p>
              </div>
            </div>

            {/* Sign-in overlay for guests */}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-[2px] rounded-md">
              <Lock className="h-5 w-5 text-accent mb-2" />
              <p className="text-xs font-semibold text-foreground font-body mb-1">Sign in to see more of this trip</p>
              <p className="text-[11px] text-muted-foreground font-body mb-2 max-w-xs text-center px-3">
                Signing in is free. The full day-by-day plan comes with the Traveller plan, and you get 7 days free to try it.
              </p>
              <Link to="/login" state={{ from: `/trip/${trip.id}` }}>
                <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
                  <Crown className="h-3 w-3" /> Sign in — it's free
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          /* Full content for subscribers or own trips */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Locations */}
              {trip.locations.length > 0 && (
                <section>
                  <h2 className="font-display text-lg font-semibold text-foreground mb-3">Locations Visited</h2>
                  <div className="flex flex-wrap gap-2">
                    {trip.locations.map((loc) => (
                      <span key={loc} className="bg-secondary text-secondary-foreground text-xs font-medium px-3 py-1.5 rounded-md">
                        {loc}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {trip.description && (
                <>
                  <Separator />
                  <section>
                    <h2 className="font-display text-lg font-semibold text-foreground mb-3">Trip Description</h2>
                    <p className="text-sm text-muted-foreground leading-relaxed font-body whitespace-pre-line">{trip.description}</p>
                  </section>
                </>
              )}

              <TripPhotoGallery tripId={trip.id} />

              <Separator />

              {/* Day-by-day Itinerary */}
              <section>
                <h2 className="font-display text-lg font-semibold text-foreground mb-3">Day-by-Day Itinerary</h2>
                {itineraryLocked ? (
                  <div className="bg-card border border-accent/40 rounded-lg p-5 text-center">
                    <Lock className="h-5 w-5 text-accent mx-auto mb-2" />
                    <p className="text-sm font-semibold text-foreground font-body">The full day-by-day plan is for members on a plan</p>
                    <p className="text-xs text-muted-foreground font-body mt-1 mb-3">
                      Every plan includes complete day-by-day itineraries from experienced travellers. New members get 7 days free.
                    </p>
                    <Link to="/subscription">
                      <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
                        <Crown className="h-3 w-3" /> See the plans
                      </Button>
                    </Link>
                  </div>
                ) : itineraryLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : itinerary.length > 0 ? (
                  <div className="space-y-4">
                    {itinerary.map((day: any, idx: number) => (
                      <div key={idx} className="bg-card border border-border rounded-lg p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-semibold text-foreground">
                            Day {day.dayNumber || idx + 1}
                            {day.title && ` — ${day.title}`}
                          </h3>
                          {day.date && (
                            <span className="text-xs text-muted-foreground font-body">
                              {format(new Date(day.date), "dd MMM yyyy")}
                            </span>
                          )}
                        </div>

                        {/* Locations */}
                        {day.locations && day.locations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            <MapPin className="h-3 w-3 text-muted-foreground mt-0.5" />
                            <span className="text-xs text-muted-foreground">{Array.isArray(day.locations) ? day.locations.join(", ") : day.locations}</span>
                          </div>
                        )}

                        {/* Activities */}
                        {day.activities && day.activities.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-foreground mb-1 flex items-center gap-1">
                              <Activity className="h-3 w-3" /> Activities
                            </p>
                            <ul className="space-y-1 ml-4">
                              {(Array.isArray(day.activities) ? day.activities : [day.activities]).map((act: any, ai: number) => {
                                if (act == null) return null;
                                if (typeof act === "string") {
                                  const t = act.trim();
                                  if (!t) return null;
                                  return <li key={ai} className="text-xs text-muted-foreground list-disc">{t}</li>;
                                }
                                const label = (act.name || act.description || act.title || "").toString().trim();
                                const url = (act.url || "").toString().trim();
                                if (!label && !url) return null;
                                return (
                                  <li key={ai} className="text-xs text-muted-foreground list-disc">
                                    {label ? <span>{label}</span> : url && <span>{url}</span>}
                                    {url && label && (
                                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline ml-1 inline-flex items-center gap-0.5">
                                        Link <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {/* Accommodation */}
                        {day.accommodation && (
                          <div className="bg-muted/40 border border-border rounded-md p-3">
                            <p className="text-xs font-medium text-foreground mb-1 flex items-center gap-1">
                              <Bed className="h-3 w-3" /> Accommodation
                            </p>
                            {typeof day.accommodation === "string" ? (
                              <p className="text-xs text-muted-foreground">{day.accommodation}</p>
                            ) : (
                              <div className="text-xs text-muted-foreground space-y-0.5">
                                {day.accommodation.name && <p className="font-medium text-foreground">{day.accommodation.name}</p>}
                                {day.accommodation.country && <p>Country: {day.accommodation.country}</p>}
                                {day.accommodation.location && <p>Location: {day.accommodation.location}</p>}
                                {day.accommodation.nights && <p>{day.accommodation.nights} night{day.accommodation.nights !== 1 ? "s" : ""}</p>}
                                {day.accommodation.url && (
                                  <a href={day.accommodation.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline inline-flex items-center gap-0.5">
                                    View <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Notes */}
                        {day.notes && (
                          <div>
                            <p className="text-xs font-medium text-foreground mb-1 flex items-center gap-1">
                              <FileText className="h-3 w-3" /> Notes
                            </p>
                            <p className="text-xs text-muted-foreground whitespace-pre-line">{day.notes}</p>
                            {day.notesUrl && (
                              <a href={day.notesUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline inline-flex items-center gap-0.5 mt-1">
                                Reference <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Reference links */}
                        {day.references && day.references.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-foreground mb-1">References</p>
                            <ul className="space-y-1">
                              {day.references.map((ref: any, ri: number) => (
                                <li key={ri} className="text-xs">
                                  <a href={ref.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline inline-flex items-center gap-0.5">
                                    {ref.label || ref.description || ref.url} <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground font-body">No itinerary details available.</p>
                )}
              </section>
            </div>

            {/* Sidebar */}
            <aside className="space-y-6">
              {/* Inquiry */}
              {member && (
                <div className="bg-card border border-border rounded-lg p-5">
                  <h3 className="font-display text-sm font-semibold text-foreground mb-3">
                    {showOrganised ? "Ask about this organised trip" : "Interested?"}
                  </h3>
                  {showOrganised && trip.organised_info && (
                    <p className="text-xs text-muted-foreground font-body whitespace-pre-line mb-3">{trip.organised_info}</p>
                  )}
                  {showOrganised && !isOwnTrip && (
                    <p className="text-[11px] text-muted-foreground font-body mb-3">
                      Tell {member.full_name.split(" ")[0]} your dates and group size. They can send you a quote to accept or decline here; you book and pay with them directly.
                    </p>
                  )}
                  <TripInquiryDialog
                    tripId={trip.id}
                    tripTitle={trip.title}
                    tripAuthorMemberId={member.id}
                    tripAuthorName={member.full_name}
                  >
                    <button className="w-full text-center text-xs font-medium bg-accent text-accent-foreground rounded-md py-2 hover:bg-accent/90 transition-colors">
                      {showOrganised ? "Enquire to book" : "Ask About This Trip"}
                    </button>
                  </TripInquiryDialog>
                </div>
              )}

              {/* What visitors can do with this trip: the author decides */}
              {isOwnTrip && trip.is_public && (
                <div className="bg-card border border-border rounded-lg p-5">
                  <h3 className="font-display text-sm font-semibold text-foreground mb-4">What visitors can do</h3>
                  <TripSwitchesCard tripId={trip.id} />
                </div>
              )}

              {/* Rating */}
              <TripStarRating tripId={trip.id} />

              {/* Map */}
              {trip.locations.length > 0 && (
                <div className="bg-card border border-border rounded-lg p-5">
                  <h3 className="font-display text-sm font-semibold text-foreground mb-1">Route Map</h3>
                  <p className="text-xs text-muted-foreground mb-3">Stops and locations along this trip route.</p>
                  <MapErrorBoundary fallbackHeight="280px">
                    <TripRouteMap locations={trip.locations} />
                  </MapErrorBoundary>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      <SiteFooter />
    </div>
  );
};

export default TripDetail;

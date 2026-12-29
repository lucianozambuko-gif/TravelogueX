import { useParams, Link } from "react-router-dom";
import { MapPin, FileText, Calendar, ArrowLeft, MessageSquare, Heart, Languages, Compass } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArticleGrid } from "@/components/articles/ArticleCard";
import { useArticleSearch } from "@/hooks/useArticles";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TripCard from "@/components/TripCard";
import SubscriberGate from "@/components/SubscriberGate";
import MemberShieldRating from "@/components/MemberShieldRating";
import CreatorSocialBadges from "@/components/CreatorSocialBadges";
import MemberAvatar from "@/components/MemberAvatar";
import ConnectionButton from "@/components/ConnectionButton";
import BusinessBadge from "@/components/BusinessBadge";
import { useMemberContact, useMemberOffers } from "@/hooks/usePlan";
import ConsultancyBookingDialog from "@/components/ConsultancyBookingDialog";
import AgentBookingLinks from "@/components/AgentBookingLinks";
import AgentContactCard from "@/components/AgentContactCard";
import { MemberTravelMap } from "@/components/TravelMap";
import { getCountryFlag } from "@/lib/countryCoords";
import { getClassificationLabel } from "@/lib/mockData";
import { getProfileCategoryLabel } from "@/lib/profileCategories";
import { companyTypeLabel, portalLabelFor } from "@/lib/companyTypes";
import { useMemberById } from "@/hooks/useMembers";
import { usePublicTrips } from "@/hooks/useTrips";
import { useMyFavoriteTrips } from "@/hooks/useFavoriteTrips";
import { dbTripToDisplay } from "@/lib/dataConverters";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { useAuth } from "@/contexts/AuthContext";
import { formatMoney, validateRate } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import { format } from "date-fns";
import { useMemo, useState } from "react";

const MemberProfile = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [bookingOpen, setBookingOpen] = useState(false);
  const { data: member, isLoading: memberLoading, error } = useMemberById(id);
  const { data: dbTrips } = usePublicTrips();
  const { isPaid: isSubscriber } = useIsViewerPaid();
  const isOwnProfile = !!user && !!member && user.id === member.user_id;
  const { data: favoriteTrips } = useMyFavoriteTrips();
  const { currency: displayCurrency, convert, format: formatCcy } = useCurrency();
  // Contact details come from the server only for paying members (or the free week) and the owner.
  const { data: contact } = useMemberContact(member?.id, isSubscriber || isOwnProfile);
  // Consultancy is only bookable while the consultant's plan (or free week) is active.
  const { data: offers } = useMemberOffers(member?.id);
  const canBook = offers?.consultancy !== false;

  const memberTrips = useMemo(() => {
    if (!dbTrips || !member) return [];
    return dbTrips
      .filter((t) => t.member_id === member.id)
      .map(dbTripToDisplay);
  }, [dbTrips, member]);

  if (memberLoading) {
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

  if (error || !member) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground font-body">Member not found.</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1">
        <Link to="/directory" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body">
          <ArrowLeft className="h-3 w-3" /> Back to directory
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile info */}
          <aside className="lg:col-span-1">
            <div className="bg-card border border-border rounded-lg p-6">
              <MemberAvatar
                currentUrl={member.avatar_url}
                fallbackInitials={member.full_name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                size="lg"
              />

              <div className="flex items-center justify-between mb-2">
                <h1 className="font-display text-xl font-bold text-foreground">{member.full_name}</h1>
                <ConnectionButton targetMemberId={member.id} />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <Badge className="text-[10px] bg-accent/10 text-accent border-accent/20 gap-1">
                  <Compass className="h-2.5 w-2.5" />{" "}
                  {portalLabelFor(member.profile_category, member.company_type) ?? getProfileCategoryLabel(member.profile_category)}
                </Badge>
                {member.company_type && member.company_type !== "community_based" && companyTypeLabel(member.company_type, member.company_type_other) && (
                  <Badge variant="secondary" className="text-[10px]">{companyTypeLabel(member.company_type, member.company_type_other)}</Badge>
                )}
                <BusinessBadge memberId={member.id} />
                {(member as any).current_country && (
                  <Badge variant="outline" className="text-[10px] gap-1">
                    <MapPin className="h-2.5 w-2.5" /> Currently in {(member as any).current_country}
                  </Badge>
                )}
              </div>

              <CreatorSocialBadges memberId={member.id} />

              {((member as any).languages ?? []).length > 0 && (
                <div className="mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
                    <Languages className="h-3 w-3" /> Languages
                  </h3>
                  <div className="flex flex-wrap gap-1">
                    {((member as any).languages ?? []).map((l: string) => (
                      <Badge key={l} variant="secondary" className="text-[10px]">{l}</Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {(member.countries_visited ?? []).length} countries visited
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="h-3 w-3" />
                  {member.trip_count ?? 0} trips
                </span>
              </div>

              {member.description && (
                <p className="text-sm text-muted-foreground leading-relaxed font-body mb-4">
                  {isSubscriber || member.description.length <= 120
                    ? member.description
                    : member.description.slice(0, 120) + "..."}
                </p>
              )}

              <div className="flex items-center gap-1 text-xs text-muted-foreground mb-4">
                <Calendar className="h-3 w-3" />
                Member since {format(new Date(member.created_at), "MMM d, yyyy")}
              </div>

              {/* Classifications */}
              {(member.classifications ?? []).length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Specializations</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(member.classifications ?? []).map((cls) => (
                    <Link key={cls} to={`/results?type=classification&value=${encodeURIComponent(cls)}`}>
                      <Badge variant="secondary" className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 cursor-pointer hover:bg-accent/20 hover:text-accent transition-colors">
                        {getClassificationLabel(cls)}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
              )}

              {/* Countries */}
              <CountriesSection countries={member.countries_visited ?? []} />

              {/* Advice (consultancy): arranged and paid directly between members */}
              {canBook && member.consultancy_available && member.consultancy_rate && !validateRate(Number(member.consultancy_rate), member.consultancy_currency || "USD") && (() => {
                const rate = Number(member.consultancy_rate);
                const ccy = member.consultancy_currency || "USD";
                const showConverted = displayCurrency.toUpperCase() !== ccy.toUpperCase();
                const convertedRate = showConverted ? formatCcy(convert(rate, ccy)) : null;
                return (
                <div className="mb-4 p-3 border border-accent/30 rounded-md">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1">
                    <MessageSquare className="h-3 w-3 text-accent" />
                    Advice & assistance
                  </h3>
                  <div className="space-y-1 text-xs text-muted-foreground font-body">
                    <div className="flex items-center justify-between">
                      <span>Their rate</span>
                      <span className="font-medium text-foreground text-right">
                        {formatMoney(rate, ccy)}/session
                        {convertedRate && (
                          <span className="block text-[10px] font-normal text-muted-foreground">about {convertedRate}</span>
                        )}
                      </span>
                    </div>
                    {member.consultancy_description && (
                      <p className="pt-1 border-t border-border mt-1 leading-relaxed">{member.consultancy_description}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground pt-1.5 leading-relaxed">
                      Send a request and agree the time and payment with them directly. TravelogueX takes no payment and no fee.
                    </p>
                  </div>
                  {!isOwnProfile && (
                    user ? (
                      <Button
                        size="sm"
                        onClick={() => setBookingOpen(true)}
                        className="w-full mt-3 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs"
                      >
                        Ask for advice
                      </Button>
                    ) : (
                      <Button asChild size="sm" className="w-full mt-3 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">
                        <Link to="/login">Sign in to ask for advice</Link>
                      </Button>
                    )
                  )}
                </div>
                );
              })()}

              {canBook && member.consultancy_available && member.consultancy_rate && (
                <ConsultancyBookingDialog
                  open={bookingOpen}
                  onOpenChange={setBookingOpen}
                  memberId={member.id}
                  memberName={member.full_name}
                  rate={Number(member.consultancy_rate)}
                  currency={member.consultancy_currency || "USD"}
                />
              )}

              {/* A travel agent's own booking links */}
              {(member as any).profile_category === "travel_agent" && (
                <>
                  <AgentContactCard
                    agentId={member.id}
                    firstName={member.full_name?.split(" ")[0] || "this agent"}
                    signedIn={!!user}
                    isOwn={isOwnProfile}
                  />
                  <AgentBookingLinks memberId={member.id} firstName={member.full_name?.split(" ")[0] || "this agent"} />
                </>
              )}

              {/* Author Shield Rating */}
              <div className="mb-4">
                <MemberShieldRating memberId={member.id} />
              </div>

              {/* Contact */}
              {isSubscriber || isOwnProfile ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Contact</h3>
                  {contact?.contact_email && (
                    <p className="text-xs text-foreground">{contact.contact_email}</p>
                  )}
                  {contact?.contact_phone && (
                    <p className="text-xs text-foreground mt-1">{contact.contact_phone}</p>
                  )}
                  {member.website && (
                    <a href={member.website} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline mt-1 block">
                      {member.website}
                    </a>
                  )}
                </div>
              ) : (
                <SubscriberGate feature="Contact information" />
              )}
            </div>
          </aside>

          {/* Trips */}
          <main className="lg:col-span-2">
            <h2 className="font-display text-lg font-semibold text-foreground mb-4">
              Documented Trips ({memberTrips.length})
            </h2>

            {memberTrips.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {memberTrips.map((trip, i) => (
                  <TripCard key={trip.id} trip={trip} index={i} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground font-body">No trips documented yet.</p>
            )}

            <MemberArticles memberId={member.id} />

            {/* Favorite Trips (only visible to the profile owner) */}
            {isOwnProfile && (
              <div className="mt-8">
                <h2 className="font-display text-lg font-semibold text-foreground mb-1 flex items-center gap-2">
                  <Heart className="h-4 w-4 text-accent fill-accent" />
                  Your Favorite Trips ({favoriteTrips?.length ?? 0})
                </h2>
                <p className="text-xs text-muted-foreground mb-4">
                  Only you can see this list. Tap the star icon on any trip to favorite it.
                </p>
                {favoriteTrips && favoriteTrips.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {favoriteTrips.map((trip, i) => (
                      <TripCard key={trip.id} trip={dbTripToDisplay(trip)} index={i} />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground font-body">
                    No favorites yet. Star trips you love to keep them here.
                  </p>
                )}
              </div>
            )}

            {/* Map */}
            <div className="mt-8">
              <h2 className="font-display text-lg font-semibold text-foreground mb-1">Travel Map</h2>
              <p className="text-xs text-muted-foreground mb-4">
                {(member.countries_visited ?? []).length > 0
                  ? `Countries visited by ${member.full_name}. Click a flag to zoom in.`
                  : `${member.full_name} hasn't added any countries yet.`}
              </p>
              <MemberTravelMap countries={member.countries_visited ?? []} />
            </div>
          </main>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

/** Published articles by this member. Nothing shows until they have one. */
function MemberArticles({ memberId }: { memberId: string }) {
  const { data: articles = [] } = useArticleSearch({ author: memberId, limit: 3 });
  if (articles.length === 0) return null;
  const total = Number(articles[0].total);
  return (
    <div className="mt-8">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-foreground">Travel articles ({total})</h2>
        {total > articles.length && (
          <Link to={`/travel-articles?author=${memberId}`} className="text-sm text-accent hover:underline">See all</Link>
        )}
      </div>
      <ArticleGrid articles={articles} />
    </div>
  );
}

const INITIAL_SHOW = 5;

function CountriesSection({ countries }: { countries: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? countries : countries.slice(0, INITIAL_SHOW);
  const remaining = countries.length - INITIAL_SHOW;
  if (countries.length === 0) return null;

  return (
    <div className="mb-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Countries Visited</h3>
      <div className="flex flex-wrap gap-1.5">
        {visible.map((c) => (
          <Link key={c} to={`/results?type=country&value=${encodeURIComponent(c)}`}>
            <span className="bg-secondary text-secondary-foreground text-[10px] font-medium px-2 py-1 rounded cursor-pointer hover:bg-accent/20 hover:text-accent transition-colors">
              {getCountryFlag(c)} {c}
            </span>
          </Link>
        ))}
        {!expanded && remaining > 0 && (
          <button
            onClick={() => setExpanded(true)}
            className="text-[10px] text-accent hover:text-accent/80 font-medium px-2 py-1 cursor-pointer transition-colors"
          >
            +{remaining} more
          </button>
        )}
        {expanded && countries.length > INITIAL_SHOW && (
          <button
            onClick={() => setExpanded(false)}
            className="text-[10px] text-accent hover:text-accent/80 font-medium px-2 py-1 cursor-pointer transition-colors"
          >
            Show less
          </button>
        )}
      </div>
    </div>
  );
}

export default MemberProfile;

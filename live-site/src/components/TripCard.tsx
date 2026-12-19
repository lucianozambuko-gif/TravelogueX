import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Calendar, DollarSign, Star, Sparkles, User, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClassificationLabel } from "@/lib/mockData";
import { formatTripCost } from "@/lib/tripCost";
import { useCurrency } from "@/contexts/CurrencyContext";
import TripInquiryDialog from "@/components/TripInquiryDialog";
import TripSocialActions from "@/components/TripSocialActions";
import OrganisedByBadge from "@/components/OrganisedByBadge";

export interface DisplayTrip {
  id: string;
  title: string;
  memberId: string;
  memberName: string;
  countries: string[];
  locations: string[];
  totalDays: number;
  totalCost: number;
  /** Currency totalCost is in (ISO 4217). Defaults to USD. */
  costCurrency?: string;
  classifications: string[];
  source?: "user" | "ai";
  /** Shared by a travel agent as an organised trip they sell. */
  isOrganised?: boolean;
}

interface TripCardProps {
  trip: DisplayTrip;
  index?: number;
  isPriority?: boolean;
}

const TripCard = ({ trip, index = 0, isPriority = false }: TripCardProps) => {
  const navigate = useNavigate();
  const { convert, format } = useCurrency();

  const handleClassificationClick = (e: React.MouseEvent, cls: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/results?type=classification&value=${encodeURIComponent(cls)}`);
  };

  const handleCountryClick = (e: React.MouseEvent, country: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/results?type=country&value=${encodeURIComponent(country)}`);
  };

  const isAi = trip.source === "ai";

  return (
    <Link
      to={isAi ? `/ai-trip/${trip.id}` : `/trip/${trip.id}`}
      className="block group h-full"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <motion.article
        whileHover={{ y: -4, scale: 1.015 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className={`bg-card border rounded-lg p-5 transition-colors duration-200 hover:border-accent/40 hover:shadow-md animate-fade-in flex flex-col h-full ${isPriority ? "border-accent/30 ring-1 ring-accent/10" : "border-border"}`}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          {/* Title: fixed 2-line height keeps cards visually consistent on every device */}
          <h3 className="font-display text-[15px] sm:text-base md:text-lg font-semibold text-card-foreground group-hover:text-accent transition-colors leading-snug line-clamp-2 min-w-0 flex-1 min-h-[2.6rem] sm:min-h-[2.75rem] md:min-h-[3rem]">
            {trip.title}
          </h3>
          <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end max-w-[40%]">
            {trip.source === "ai" ? (
              <Badge className="bg-primary/10 text-primary border-primary/20 text-[9px] sm:text-[10px] font-medium gap-1 px-1.5">
                <Sparkles className="h-2.5 w-2.5" /> AI-Built
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[9px] sm:text-[10px] font-medium gap-1 px-1.5">
                <User className="h-2.5 w-2.5" /> Member
              </Badge>
            )}
            {isPriority && (
              <Badge className="bg-accent/10 text-accent border-accent/20 text-[9px] sm:text-[10px] font-medium gap-1 px-1.5">
                <Star className="h-2.5 w-2.5" /> Priority
              </Badge>
            )}
          </div>
        </div>

        {(() => {
          const byLine = (
            <p className="text-xs sm:text-sm text-muted-foreground mb-3 truncate">
              by <span className="font-medium text-foreground">{trip.memberName}</span>
            </p>
          );
          if (!trip.isOrganised || isAi) return byLine;
          return (
            <OrganisedByBadge
              memberId={trip.memberId}
              name={trip.memberName}
              className="mb-3 max-w-full truncate"
              fallback={byLine}
            />
          );
        })()}

        <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-muted-foreground mb-3">
          <span className="flex items-center gap-1 min-w-0 max-w-full">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {trip.countries.map((country, i) => (
                <span key={country}>
                  <button
                    onClick={(e) => handleCountryClick(e, country)}
                    className="hover:text-accent hover:underline transition-colors"
                  >
                    {country}
                  </button>
                  {i < trip.countries.length - 1 && ", "}
                </span>
              ))}
            </span>
          </span>
          <span className="flex items-center gap-1 shrink-0">
            <Calendar className="h-3 w-3" />
            {trip.totalDays} days
          </span>
          <span className="flex items-center gap-1 shrink-0">
            <DollarSign className="h-3 w-3" />
            {formatTripCost(trip.totalCost, trip.costCurrency, convert, format) || "Cost not given"}
          </span>
        </div>

        {/* Push footer to bottom for equal heights */}
        <div className="mt-auto">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex flex-wrap gap-1.5 min-w-0">
              {trip.classifications.slice(0, 3).map((cls) => (
                <Badge
                  key={cls}
                  variant="secondary"
                  className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 cursor-pointer hover:bg-accent/20 hover:text-accent transition-colors"
                  onClick={(e) => handleClassificationClick(e, cls)}
                >
                  {getClassificationLabel(cls)}
                </Badge>
              ))}
            </div>

            {!isAi && (
            <div onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
              <TripInquiryDialog
                tripId={trip.id}
                tripTitle={trip.title}
                tripAuthorMemberId={trip.memberId}
                tripAuthorName={trip.memberName}
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="text-[10px] h-7 gap-1 shrink-0"
                >
                  <MessageSquare className="h-3 w-3" /> Ask
                </Button>
              </TripInquiryDialog>
            </div>
            )}
          </div>

          {/* Social Actions */}
          {!isAi && (
            <div className="mt-3 pt-3 border-t border-border" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
              <TripSocialActions tripId={trip.id} tripTitle={trip.title} />
            </div>
          )}
        </div>
      </motion.article>
    </Link>
  );
};

export default TripCard;

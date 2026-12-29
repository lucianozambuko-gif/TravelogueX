import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, FileText, MessageSquare, Languages } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClassificationLabel } from "@/lib/mockData";
import MemberShieldRating from "@/components/MemberShieldRating";
import MemberAvatar from "@/components/MemberAvatar";
import ConsultancyBookingDialog from "@/components/ConsultancyBookingDialog";
import { useAuth } from "@/contexts/AuthContext";
import { formatMoney, validateRate } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import { getProfileCategoryLabel } from "@/lib/profileCategories";
import { companyTypeLabel, portalLabelFor } from "@/lib/companyTypes";
import BusinessBadge from "@/components/BusinessBadge";

export interface DisplayMember {
  id: string;
  fullName: string;
  description: string;
  countriesVisited: string[];
  citiesVisited: string[];
  classifications: string[];
  tripCount: number;
  consultancyAvailable: boolean;
  consultancyType: string;
  consultancyRate?: number | null;
  consultancyCurrency: string;
  avatarUrl?: string | null;
  profileCategory?: string | null;
  currentCountry?: string | null;
  languages?: string[];
  /** Tourism companies only: what kind of business (members.company_type). */
  companyType?: string | null;
  companyTypeOther?: string | null;
}

interface MemberCardProps {
  member: DisplayMember;
  index?: number;
}

const MemberCard = ({ member, index = 0 }: MemberCardProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { convert, format: fmtCurrency } = useCurrency();
  const [bookingOpen, setBookingOpen] = useState(false);

  const handleClassificationClick = (e: React.MouseEvent, cls: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/results?type=classification&value=${encodeURIComponent(cls)}`);
  };

  // A consultant is bookable when they're available, have a numeric rate
  // that meets the minimum for their currency, and offer paid sessions.
  const rate = member.consultancyRate ? Number(member.consultancyRate) : NaN;
  const currency = member.consultancyCurrency || "USD";
  const isBookable =
    member.consultancyAvailable &&
    Number.isFinite(rate) &&
    !validateRate(rate, currency) &&
    (member.consultancyType === "paid" || member.consultancyType === "both");

  const handleBookClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate(`/register?redirect=${encodeURIComponent(`/member/${member.id}`)}`);
      return;
    }
    setBookingOpen(true);
  };

  return (
    <>
    <Link
      to={`/member/${member.id}`}
      className="block group h-full"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <motion.article
        whileHover={{ y: -4, scale: 1.015 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="bg-card border border-border rounded-lg p-5 transition-colors duration-200 hover:border-accent/40 hover:shadow-md animate-fade-in flex flex-col h-full"
      >
        <div className="flex items-start gap-3 mb-3">
          <MemberAvatar
            currentUrl={member.avatarUrl}
            fallbackInitials={member.fullName.split(" ").map(n => n[0]).join("").slice(0, 2)}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-[15px] sm:text-base md:text-lg font-semibold text-card-foreground group-hover:text-accent transition-colors truncate leading-tight">
              {member.fullName}
            </h3>
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex-wrap">
              <span className="flex items-center gap-1 flex-wrap min-w-0">
                <MapPin className="h-3 w-3 shrink-0" />
                {member.countriesVisited.slice(0, 3).map((country, i) => (
                  <span key={country}>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/results?type=country&value=${encodeURIComponent(country)}`); }}
                      className="hover:text-accent hover:underline transition-colors"
                    >
                      {country}
                    </button>
                    {i < Math.min(member.countriesVisited.length, 3) - 1 && ", "}
                  </span>
                ))}
                {member.countriesVisited.length > 3 && (
                  <span className="text-muted-foreground">+{member.countriesVisited.length - 3}</span>
                )}
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <FileText className="h-3 w-3" />
                {member.tripCount} trips
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <Badge className="text-[10px] px-1.5 py-0 bg-accent/10 text-accent border-accent/20">
                {portalLabelFor(member.profileCategory, member.companyType) ?? getProfileCategoryLabel(member.profileCategory)}
              </Badge>
              {member.companyType && member.companyType !== "community_based" && companyTypeLabel(member.companyType, member.companyTypeOther) && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {companyTypeLabel(member.companyType, member.companyTypeOther)}
                </Badge>
              )}
              <BusinessBadge memberId={member.id} />
              {member.currentCountry && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1">
                  <MapPin className="h-2.5 w-2.5" /> In {member.currentCountry}
                </Badge>
              )}
              {(member.languages ?? []).length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1" title={(member.languages ?? []).join(", ")}>
                  <Languages className="h-2.5 w-2.5" />
                  {(member.languages ?? []).slice(0, 2).join(", ")}
                  {(member.languages ?? []).length > 2 ? ` +${(member.languages ?? []).length - 2}` : ""}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Description: fixed 2-line height for visual consistency across devices */}
        <p className="text-[13px] sm:text-sm text-muted-foreground line-clamp-2 mb-3 leading-relaxed min-h-[2.6rem] sm:min-h-[2.75rem]">
          {member.description}
        </p>

        {/* Push footer to bottom for equal heights */}
        <div className="mt-auto">
          {/* Consultancy & Shields */}
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-1.5 min-w-0">
              {member.consultancyAvailable ? (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1">
                  <MessageSquare className="h-2.5 w-2.5 text-accent" />
                  Paid
                  {(member.consultancyType === "paid" || member.consultancyType === "both") && member.consultancyRate && (
                    <span className="ml-0.5">{fmtCurrency(convert(Number(member.consultancyRate), currency))}/s</span>
                  )}
                </Badge>
              ) : (
                <span className="text-[10px] text-muted-foreground">No consultancy</span>
              )}
            </div>
            <MemberShieldRating memberId={member.id} compact />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {member.classifications.slice(0, 4).map((cls) => (
              <Badge
                key={cls}
                variant="secondary"
                className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 cursor-pointer hover:bg-accent/20 hover:text-accent transition-colors"
                onClick={(e) => handleClassificationClick(e, cls)}
              >
                {getClassificationLabel(cls)}
              </Badge>
            ))}
            {member.classifications.length > 4 && (
              <span className="text-[10px] text-muted-foreground self-center">+{member.classifications.length - 4} more</span>
            )}
          </div>

          {isBookable && (
            <Button
              size="sm"
              onClick={handleBookClick}
              className="w-full mt-3 h-8 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-[11px] gap-1.5"
            >
              <MessageSquare className="h-3 w-3" />
              {user
                ? `Ask for advice · ${fmtCurrency(convert(rate, currency))} a session`
                : "Sign up to ask for advice"}
            </Button>
          )}
        </div>
      </motion.article>
    </Link>

    {isBookable && user && (
      <ConsultancyBookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        memberId={member.id}
        memberName={member.fullName}
        rate={rate}
        currency={currency}
      />
    )}
    </>
  );
};

export default MemberCard;

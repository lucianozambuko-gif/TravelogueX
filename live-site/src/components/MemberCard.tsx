import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, FileText, MessageSquare, CreditCard, Languages, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClassificationLabel } from "@/lib/mockData";
import MemberShieldRating from "@/components/MemberShieldRating";
import ConsultancyBookingDialog from "@/components/ConsultancyBookingDialog";
import { useAuth } from "@/contexts/AuthContext";
import { formatMoney, validateRate } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import { getPortal } from "@/lib/portals";
import { formatFollowers } from "@/lib/creatorProgram";
import SocialLinks from "@/components/SocialLinks";
import type { SocialAccount } from "@/hooks/useCreator";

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
}

interface MemberCardProps {
  member: DisplayMember;
  index?: number;
  /** The member's social pages, shown as clickable brand icons. */
  socials?: SocialAccount[];
}

/**
 * Each portal gets its own card look so visitors can tell members apart at a glance:
 * a creator card for Travel Bloggers, a business card for Tourism Companies.
 */
const CARD_LOOKS: Record<string, {
  band: React.CSSProperties;
  kicker: string;
  /** Rounded avatar for people, square "logo" avatar for businesses. */
  avatarShape: string;
  avatarRing: React.CSSProperties;
  placesLabel: string;
  cta: string;
}> = {
  traveler: {
    band: { background: "linear-gradient(135deg, #5FB0E9 0%, #2E7FC0 100%)" },
    kicker: "Traveler",
    avatarShape: "rounded-full",
    avatarRing: { boxShadow: "0 0 0 3px hsl(var(--card)), 0 0 0 5px #5FB0E9" },
    placesLabel: "Been to",
    cta: "View traveler profile",
  },
  travel_blogger: {
    band: { background: "linear-gradient(100deg, #FFB501 0%, #F7517A 55%, #8B3DFF 100%)" },
    kicker: "Travel Blogger · Creator",
    avatarShape: "rounded-full",
    // Story-style gradient ring, like on the platforms bloggers post on.
    avatarRing: { padding: 3, background: "linear-gradient(45deg, #FFB501, #F7517A, #8B3DFF)" },
    placesLabel: "Creates content in",
    cta: "View creator profile",
  },
  travel_agent: {
    band: { background: "linear-gradient(135deg, #10B981 0%, #047857 100%)" },
    kicker: "Travel Agent",
    avatarShape: "rounded-xl",
    avatarRing: { boxShadow: "0 0 0 3px hsl(var(--card)), 0 0 0 5px #10B981" },
    placesLabel: "Books trips to",
    cta: "View agent profile",
  },
  tourism_company: {
    band: { background: "linear-gradient(135deg, #171F4E 0%, #232D6B 100%)", borderBottom: "3px solid #FFB501" },
    kicker: "Tourism Company",
    avatarShape: "rounded-md",
    avatarRing: { boxShadow: "0 0 0 3px hsl(var(--card)), 0 0 0 5px #FFB501" },
    placesLabel: "Operates in",
    cta: "View company profile",
  },
};

const MemberCard = ({ member, index = 0, socials = [] }: MemberCardProps) => {
  const portal = getPortal(member.profileCategory);
  const look = CARD_LOOKS[portal.id] ?? CARD_LOOKS.traveler;
  const PortalIcon = portal.icon;
  const isBlogger = portal.id === "travel_blogger";
  const isCompany = portal.id === "tourism_company";
  const totalFollowers = socials.reduce((sum, a) => sum + (a.followers || 0), 0);
  const initials = member.fullName.split(" ").map((n) => n[0]).join("").slice(0, 2);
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
        className="bg-card border border-border rounded-xl overflow-hidden transition-colors duration-200 hover:border-accent/40 hover:shadow-md animate-fade-in flex flex-col h-full"
        data-portal={portal.id}
      >
        {/* Portal band: colour, icon and label are unique to each portal */}
        <div className="h-14 px-4 flex items-start justify-between gap-2 pt-2.5 text-white" style={look.band}>
          <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-body font-bold uppercase tracking-[0.14em] drop-shadow-sm">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
              <PortalIcon className="h-3 w-3" aria-hidden />
            </span>
            {look.kicker}
          </span>
          {isBlogger && totalFollowers > 0 && (
            <span className="text-[11px] font-body font-semibold drop-shadow-sm whitespace-nowrap">
              {formatFollowers(totalFollowers)} followers
            </span>
          )}
          {isCompany && (
            <span className="text-[10px] font-body font-semibold uppercase tracking-wider text-[#FFB501] whitespace-nowrap">Business</span>
          )}
        </div>

        <div className="px-5 pb-5 flex flex-col flex-1">
        <div className="flex items-start gap-3 mb-3">
          <div className={`relative -mt-6 shrink-0 ${look.avatarShape}`} style={look.avatarRing}>
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt=""
                loading="lazy"
                className={`h-14 w-14 object-cover bg-card ${look.avatarShape} ${isBlogger ? "border-2 border-card" : ""}`}
              />
            ) : (
              <div
                className={`h-14 w-14 flex items-center justify-center font-display font-bold text-lg text-white ${look.avatarShape} ${isBlogger ? "border-2 border-card" : ""}`}
                style={{ backgroundColor: isCompany ? "#171F4E" : portal.ink }}
              >
                {initials}
              </div>
            )}
            <span
              className="absolute -bottom-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-card text-white"
              style={{ backgroundColor: portal.color }}
              title={portal.name}
            >
              <PortalIcon className="h-2.5 w-2.5" aria-hidden />
            </span>
          </div>
          <div className="min-w-0 flex-1 pt-1.5">
            <h3 className="font-display text-[15px] sm:text-base md:text-lg font-semibold text-card-foreground group-hover:text-accent transition-colors truncate leading-tight">
              {member.fullName}
            </h3>
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex-wrap">
              <span className="flex items-center gap-1 flex-wrap min-w-0" title={look.placesLabel}>
                <MapPin className="h-3 w-3 shrink-0" />
                {member.countriesVisited.length > 0 && <span className="sr-only">{look.placesLabel}: </span>}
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

        {/* Social pages as brand icons: tap one to open that page */}
        {socials.length > 0 && (
          <div className={`mb-3 ${isBlogger ? "rounded-lg border border-[#F7517A]/25 bg-gradient-to-r from-[#FFB501]/10 via-[#F7517A]/10 to-[#8B3DFF]/10 p-2.5" : ""}`}>
            <p className="mb-1.5 text-[10px] font-body font-semibold uppercase tracking-wider text-muted-foreground">
              {isBlogger ? "Follow my travels" : isCompany ? "Find us on" : "Social pages"}
            </p>
            <SocialLinks accounts={socials} insideLink showFollowers={isBlogger} max={isBlogger ? 6 : 5} />
          </div>
        )}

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
              <CreditCard className="h-3 w-3" />
              {user
                ? `Book a session — ${fmtCurrency(convert(rate, currency))}`
                : "Sign up to book a session"}
            </Button>
          )}
          {!isBookable && (
            <span
              className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-[11px] font-body font-semibold transition-colors"
              style={
                isCompany
                  ? { backgroundColor: "#171F4E", color: "#FFFFFF" }
                  : isBlogger
                    ? { background: "linear-gradient(100deg, #FFB501, #F7517A, #8B3DFF)", color: "#FFFFFF" }
                    : { border: `1px solid ${portal.color}66`, color: portal.ink }
              }
            >
              {look.cta} <ArrowRight className="h-3 w-3" />
            </span>
          )}
        </div>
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

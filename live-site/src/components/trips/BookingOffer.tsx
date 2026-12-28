import { ExternalLink } from "lucide-react";
import { AFFILIATE_REL, BOOK_ORANGE, type AffiliatePartner } from "@/lib/affiliates";
import { usePartnerHref } from "@/components/trips/BookingTripContext";

/** Small coloured tag naming the partner a booking goes through. */
export const PartnerTag = ({ partner }: { partner: AffiliatePartner }) => (
  <span
    className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap"
    style={{ color: partner.color, backgroundColor: `${partner.color}1F`, border: `1px solid ${partner.color}55` }}
  >
    via {partner.name}
  </span>
);

const BOOK_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-1 rounded-md px-3 min-h-[36px] text-xs font-semibold text-white shadow-sm hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 shrink-0";

/**
 * Orange booking button, the same on every bookable item. It opens the partner's link, or runs
 * `onBook` when the booking opens a search or fare instead.
 */
export const BookButton = ({ partner, label = "Book", onBook }: { partner: AffiliatePartner; label?: string; onBook?: () => void }) => {
  const hrefFor = usePartnerHref();
  if (onBook) {
    return (
      <button
        type="button"
        onClick={onBook}
        className={BOOK_BUTTON_CLASS}
        style={{ backgroundColor: BOOK_ORANGE, outlineColor: BOOK_ORANGE }}
      >
        {label} <ExternalLink className="h-3 w-3" />
      </button>
    );
  }
  return (
  <a
    href={hrefFor(partner)}
    target="_blank"
    rel={AFFILIATE_REL}
    className={BOOK_BUTTON_CLASS}
    style={{ backgroundColor: BOOK_ORANGE, outlineColor: BOOK_ORANGE }}
  >
    {label} <ExternalLink className="h-3 w-3" />
  </a>
  );
};

interface BookingOfferProps {
  title: string;
  subtitle?: string;
  /** Already formatted in the visitor's currency, e.g. "R 450". */
  price?: string;
  priceSuffix?: string;
  partner: AffiliatePartner;
  buttonLabel?: string;
  /** Opens the booking itself, for offers that aren't the partner's standard link. */
  onBook?: () => void;
}

/**
 * One bookable item: what it is, the estimated price, which partner the
 * booking goes through, and an orange button to book it.
 */
const BookingOffer = ({ title, subtitle, price, priceSuffix, partner, buttonLabel, onBook }: BookingOfferProps) => (
  <div className="rounded-md border p-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3" style={{ borderColor: `${BOOK_ORANGE}40`, backgroundColor: `${BOOK_ORANGE}0A` }}>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-foreground leading-snug">{title}</p>
      {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      <div className="mt-1.5">
        <PartnerTag partner={partner} />
      </div>
    </div>
    <div className="flex items-center justify-between sm:justify-end gap-3">
      <div className="text-left sm:text-right">
        {price ? (
          <>
            <p className="font-display text-base font-bold text-foreground leading-none">{price}{priceSuffix && <span className="text-[10px] font-normal text-muted-foreground">{priceSuffix}</span>}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">estimated</p>
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground">See prices</p>
        )}
      </div>
      <BookButton partner={partner} label={buttonLabel} onBook={onBook} />
    </div>
  </div>
);

export default BookingOffer;

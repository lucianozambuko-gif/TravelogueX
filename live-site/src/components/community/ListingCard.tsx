import { Link } from "react-router-dom";
import { useCurrency } from "@/contexts/CurrencyContext";
import { ArrowUpRight, Building2, MapPin, Sparkles, Star, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CBTListing } from "@/hooks/useCbtListings";
import type { CompanyLink } from "@/hooks/useCompanyPages";
import { categoryLabel, dietaryLabel, isFoodCategory, formatListingPriceForVisitor, listingPath, offerIsLive } from "@/lib/companyListings";
import { companyPagePath } from "@/lib/companyPages";
import { countryName } from "@/lib/listingCountry";

/** One community tourism listing, as shown in the directory and on company pages. */
const ListingCard = ({
  listing,
  gold,
  company,
}: {
  listing: CBTListing;
  gold?: boolean;
  /** The company's public page, when it has one. Leave out on the company's own page. */
  company?: CompanyLink | null;
}) => {
  const country = countryName(listing.country);
  const isPremium = listing.tier === "premium";
  const isFeatured = listing.tier === "featured";
  const { currency: visitorCurrency, convert, format: formatMoneyInVisitorCcy } = useCurrency();
  const price = formatListingPriceForVisitor(listing.priceFrom, listing.priceCurrency, listing.priceUnit, visitorCurrency, convert, formatMoneyInVisitorCcy);
  const offer = offerIsLive(listing.offerText, listing.offerEnds);
  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-shadow hover:shadow-lg ${
        isPremium || gold
          ? "border-gold/60 ring-1 ring-gold/40"
          : isFeatured
          ? "border-accent/40"
          : "border-border"
      }`}
    >
      <Link to={listingPath(listing.id)} className="relative block aspect-[4/3] overflow-hidden bg-muted">
        <img
          src={listing.image ?? undefined}
          alt={`${listing.name}, ${isFoodCategory(listing.category) ? categoryLabel(listing.category).toLowerCase() : "community tourism project"} in ${listing.city ? `${listing.city}, ` : ""}${country}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex gap-1">
          {listing.isExample && (
            <Badge className="border-0 bg-primary px-3 py-1 text-sm text-primary-foreground shadow">Example</Badge>
          )}
          {isPremium && (
            <Badge className="border-0 bg-gold/90 text-accent-foreground">
              <Sparkles className="mr-1 h-3 w-3" /> Top pick
            </Badge>
          )}
          {isFeatured && (
            <Badge className="border-0 bg-accent/90 text-accent-foreground">
              <Star className="mr-1 h-3 w-3" /> Featured
            </Badge>
          )}
          {offer && (
            <Badge className="border-0 bg-[#10B981] text-white">
              <Tag className="mr-1 h-3 w-3" /> Offer
            </Badge>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">{categoryLabel(listing.category)}</p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-tight">
          <Link to={listingPath(listing.id)} className="hover:text-accent hover:underline">
            {listing.name}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" /> {listing.city ? `${listing.city}, ${country}` : country}
        </p>
        {company && (
          <Link
            to={companyPagePath(company.slug)}
            className="mt-1 inline-flex items-center gap-1 self-start text-xs font-medium text-foreground hover:text-accent hover:underline"
          >
            <Building2 className="h-3 w-3" /> By {company.name}
          </Link>
        )}
        {isFoodCategory(listing.category) && (listing.cuisine || listing.dietary.length > 0) && (
          <p className="mt-2 text-xs text-muted-foreground">
            {[listing.cuisine, ...listing.dietary.map(dietaryLabel)].filter(Boolean).join(" · ")}
          </p>
        )}
        {price && <p className="mt-2 text-sm font-semibold text-foreground">{listing.isExample ? `Example price: ${price}` : price}</p>}
        {offer && <p className="mt-1 line-clamp-1 text-xs font-medium text-[#10B981]">{listing.offerText}</p>}
        <p className="mt-3 line-clamp-3 text-sm text-muted-foreground font-body">
          {listing.description}
        </p>
        <div className="mt-auto flex flex-wrap gap-3 pt-4 text-sm">
          <Link
            to={listingPath(listing.id)}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
          >
            {listing.isExample ? "See the example" : listing.ownerId && listing.acceptsEnquiries ? "Details and enquire" : "Details"}
          </Link>
          {listing.email && (
            <a
              href={`mailto:${listing.email}`}
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              {isFoodCategory(listing.category) ? "Email" : "Contact project"} <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
          {listing.website && (
            <a
              href={listing.website}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              Website <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
          {listing.phone && <span className="text-muted-foreground">{listing.phone}</span>}
        </div>
      </div>
    </article>
  );
};

export default ListingCard;

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarX2,
  Check,
  Clock,
  Eye,
  Mail,
  MapPin,
  Moon,
  Phone,
  Tag,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ExampleNotice from "@/components/community/ExampleNotice";
import EnquiryDialog from "@/components/community/EnquiryDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useCompanyPageLinks } from "@/hooks/useCompanyPages";
import { useListing, useListingBusyDates } from "@/hooks/useListing";
import { categoryLabel, dietaryLabel, directoryFor, formatListingPriceForVisitor, isFoodCategory, isStayCategory, offerIsLive } from "@/lib/companyListings";
import { exampleHostLink } from "@/lib/exampleListings";
import { companyPagePath } from "@/lib/companyPages";
import { formatBusyRange, formatIsoDay } from "@/lib/listingEnquiries";
import { countryName } from "@/lib/listingCountry";

/** Public page for one stay, tour or experience: photos, price, what's included, dates taken and Enquire. */
const ListingPage = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { currency: visitorCurrency, convert, format: formatMoneyInVisitorCcy } = useCurrency();
  const { data: listing, isLoading } = useListing(id);
  const { data: busy = [] } = useListingBusyDates(listing && !listing.isExample ? listing.id : null);
  const { data: companies = {} } = useCompanyPageLinks();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!listing) return;
    const before = document.title;
    document.title = `${listing.isExample ? "Example: " : ""}${listing.name} · TravelogueX`;
    return () => {
      document.title = before;
    };
  }, [listing]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8">
          <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center font-body">
          <MapPin className="h-8 w-8 text-accent" />
          <p className="mt-3 font-semibold text-foreground">This listing isn't available.</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            The address may be wrong, or the listing has been taken down.
          </p>
          <Button asChild variant="outline" className="mt-4 rounded-full">
            <Link to="/community-tourism">Browse community tourism</Link>
          </Button>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const stay = isStayCategory(listing.category);
  const food = isFoodCategory(listing.category);
  // Examples only show in the community tourism directory, stays included.
  const directory = listing.isExample ? { path: "/community-tourism", label: "Community tourism" } : directoryFor(listing.category);
  const isLive = listing.status === "published";
  const isOwner = !!user && listing.ownerId === user.id;
  const country = countryName(listing.country);
  const place = listing.city ? `${listing.city}, ${country}` : country;
  const gallery = [listing.image, ...listing.photos].filter(Boolean) as string[];
  const main = gallery[Math.min(shown, gallery.length - 1)] ?? null;
  const price = formatListingPriceForVisitor(listing.priceFrom, listing.priceCurrency, listing.priceUnit, visitorCurrency, convert, formatMoneyInVisitorCcy);
  const offer = offerIsLive(listing.offerText, listing.offerEnds);
  const example = !!listing.isExample;
  const company = example ? exampleHostLink(listing.ownerId) : listing.ownerId ? companies[listing.ownerId] : null;
  const canEnquire = isLive && listing.acceptsEnquiries && !!listing.ownerId && !isOwner;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 font-body sm:px-6">
        <Link
          to={directory.path}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {directory.label}
        </Link>

        {example && (
          <div className="mt-4">
            <ExampleNotice what="listing" />
          </div>
        )}

        {!isLive && isOwner && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm">
            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>
              Only you can see this page until our team approves the listing. Travellers can't send enquiries yet.{" "}
              <Link to="/dashboard?section=listings" className="font-semibold text-accent hover:underline">
                Back to My listings
              </Link>
            </p>
          </div>
        )}

        {main && (
          <div className="mt-4">
            <div className="relative overflow-hidden rounded-2xl bg-muted">
              <img src={main} alt={`${listing.name}, ${place}`} className="aspect-[16/9] w-full object-cover" />
              {example && (
                <Badge className="absolute left-3 top-3 border-0 bg-primary px-3 py-1 text-sm text-primary-foreground shadow">Example</Badge>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {gallery.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    onClick={() => setShown(i)}
                    aria-label={`Show photo ${i + 1} of ${gallery.length}`}
                    className={`shrink-0 overflow-hidden rounded-md ring-offset-2 ${i === shown ? "ring-2 ring-accent" : ""}`}
                  >
                    <img src={src} alt="" className="h-16 w-24 object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">{categoryLabel(listing.category)}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">{listing.name}</h1>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" /> {place}
            </p>
            {company && (
              <Link
                to={companyPagePath(company.slug)}
                className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-accent hover:underline"
              >
                <Building2 className="h-4 w-4" /> By {company.name}
              </Link>
            )}

            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {listing.maxGuests && (
                <Badge variant="outline" className="gap-1"><Users className="h-3 w-3" /> Up to {listing.maxGuests} guests</Badge>
              )}
              {stay && listing.minNights && listing.minNights > 1 && (
                <Badge variant="outline" className="gap-1"><Moon className="h-3 w-3" /> At least {listing.minNights} nights</Badge>
              )}
              {listing.durationLabel && (
                <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" /> {listing.durationLabel}</Badge>
              )}
              {food && listing.cuisine && (
                <Badge variant="outline" className="gap-1"><UtensilsCrossed className="h-3 w-3" /> {listing.cuisine}</Badge>
              )}
              {food && listing.dietary.map((d) => <Badge key={d} variant="secondary">{dietaryLabel(d)}</Badge>)}
            </div>

            <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-foreground/90">{listing.description}</p>

            {food && listing.dietary.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                The host told us which diets they cater for. If you have an allergy, check with them before you eat.
              </p>
            )}

            {listing.inclusions.length > 0 && (
              <section className="mt-6">
                <h2 className="font-semibold text-foreground">What's included</h2>
                <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                  {listing.inclusions.map((x) => (
                    <li key={x} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" /> {x}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {listing.cancellationPolicy && (
              <section className="mt-6">
                <h2 className="font-semibold text-foreground">Cancellation</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{listing.cancellationPolicy}</p>
              </section>
            )}

            {!example && <section className="mt-6">
              <h2 className="font-semibold text-foreground">{stay ? "Nights already taken" : "Days already taken"}</h2>
              {busy.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  No dates marked as taken. Send an enquiry to check your dates with the host.
                </p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                  {busy.map((r) => (
                    <li key={r.starts_on + r.ends_on} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-muted-foreground">
                      <CalendarX2 className="h-3 w-3" /> {formatBusyRange(r)}
                    </li>
                  ))}
                </ul>
              )}
            </section>}
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24">
            {price ? (
              <p className="font-display text-xl font-semibold text-foreground">{example ? `Example price: ${price}` : price}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Ask the host for a price.</p>
            )}
            {offer && (
              <div className="flex items-start gap-2 rounded-lg bg-accent/10 p-3 text-sm">
                <Tag className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p>
                  <span className="font-semibold text-foreground">{listing.offerText}</span>
                  {listing.offerEnds && (
                    <span className="block text-xs text-muted-foreground">Until {formatIsoDay(listing.offerEnds)}</span>
                  )}
                </p>
              </div>
            )}
            {example ? (
              <>
                <p className="text-sm text-muted-foreground">
                  This is an example, so there is no host to contact and nothing to book.
                </p>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/community-tourism">Back to community tourism</Link>
                </Button>
              </>
            ) : canEnquire ? (
              <EnquiryDialog
                listingId={listing.id}
                listingName={listing.name}
                category={listing.category}
                maxGuests={listing.maxGuests}
                minNights={listing.minNights}
                busy={busy}
              >
                <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark">Enquire</Button>
              </EnquiryDialog>
            ) : isOwner ? (
              <p className="text-xs text-muted-foreground">This is your listing. Travellers see an Enquire button here.</p>
            ) : isLive && !listing.acceptsEnquiries ? (
              <p className="text-xs text-muted-foreground">The host isn't taking enquiries through TravelogueX right now.</p>
            ) : null}
            {!example && (
              <p className="text-xs text-muted-foreground">
                Enquiries are free. You agree dates and payment with the host directly; nothing is paid on TravelogueX.
              </p>
            )}
            {!user && !example && (
              <p className="text-xs text-muted-foreground">
                <Link to="/login" className="font-semibold text-accent hover:underline">Sign in</Link> to see the host's
                email and phone.
              </p>
            )}
            {(listing.email || listing.phone || listing.website) && (
              <div className="space-y-2 border-t border-border pt-4 text-sm">
                {listing.email && (
                  <a href={`mailto:${listing.email}`} className="flex items-center gap-2 text-foreground hover:text-accent">
                    <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{listing.email}</span>
                  </a>
                )}
                {listing.phone && (
                  <p className="flex items-center gap-2 text-foreground">
                    <Phone className="h-4 w-4 shrink-0" /> {listing.phone}
                  </p>
                )}
                {listing.website && (
                  <a
                    href={listing.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-center gap-2 text-foreground hover:text-accent"
                  >
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                    <span className="truncate">{listing.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</span>
                  </a>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default ListingPage;

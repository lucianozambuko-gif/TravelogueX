import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Ticket, Train } from "lucide-react";
import PlaceInput from "@/components/accommodation/PlaceInput";
import BookingOffer, { BookButton, PartnerTag } from "@/components/trips/BookingOffer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { AFFILIATES, type AffiliatePartner } from "@/lib/affiliates";
import {
  AVIASALES_TAG,
  airlineName,
  describeFare,
  findAirport,
  homeAirport,
  mainAirports,
  openFlightFare,
  pickFares,
  shortPlace,
} from "@/lib/communityTravel";
import { isoToday } from "@/lib/companyListings";
import { countryName } from "@/lib/listingCountry";
import { fetchFlightPrices, openPartnerSearch, placeLabel, type PlaceOption, type SearchFields } from "@/lib/partnerSearch";
import { addDays } from "@/lib/stayDates";
import { cn } from "@/lib/utils";

/** Currencies partner-search can price fares in; others are converted from USD. */
const FARE_CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY"];
const HOUR = 60 * 60_000;

/** A place box's state: what is typed, and the airport once one is picked. Null until the visitor touches it. */
type Choice = { text: string; place: PlaceOption | null } | null;

type Props = {
  /** Country of the listing (code or name), or "" when none is chosen yet. */
  country: string;
  city?: string;
  id?: string;
  className?: string;
};

/**
 * Getting to a community tourism project: flights with recent fares, airport transfers and things to
 * book nearby, laid out like the booking cards on an AI trip plan.
 */
const CommunityTravel = ({ country, city = "", id, className }: Props) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { currency, country: visitorCountry, convert, format, hasRate } = useCurrency();
  const [from, setFrom] = useState<Choice>(null);
  const [to, setTo] = useState<Choice>(null);
  const [day, setDay] = useState(() => addDays(isoToday(), 30));

  const { data: home = null } = useQuery({
    queryKey: ["home-airport", visitorCountry],
    enabled: !!visitorCountry,
    staleTime: 24 * HOUR,
    queryFn: () => homeAirport(visitorCountry),
  });
  const { data: local, isLoading: localLoading } = useQuery({
    queryKey: ["listing-airport", city, country],
    enabled: !!country,
    staleTime: 24 * HOUR,
    queryFn: async () => {
      const own = city ? await findAirport(city, country) : null;
      return { own, others: own ? [] : await mainAirports(country) };
    },
  });

  const origin = from ? from.place : home;
  const target = to ? to.place : local?.own ?? null;
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= isoToday();
  const samePlace = !!origin && origin.code === target?.code;
  const routeReady = !!origin && !!target && validDay && !samePlace;

  const fareCurrency = FARE_CURRENCIES.includes(currency) ? currency : "USD";
  const route: SearchFields = {
    kind: "flights",
    origin: origin?.name ?? "",
    originCode: origin?.code,
    destination: target?.name ?? "",
    destinationCode: target?.code,
    checkin: day,
    adults: 1,
    currency: fareCurrency,
  };
  const { data: fares, isLoading: faresLoading } = useQuery({
    queryKey: ["community-fares", origin?.code, target?.code, day, fareCurrency],
    enabled: routeReady,
    staleTime: 10 * 60_000,
    queryFn: () => fetchFlightPrices(route),
  });
  const shownFares = pickFares(fares?.prices ?? [], day);
  const fmtFare = (amount: number, ccy: string) =>
    ccy === currency || !hasRate(currency) ? format(Math.round(amount), ccy) : format(Math.round(convert(amount, ccy)));

  // Where the visit is, for the wording and the tour search.
  const place = city || (target ? shortPlace(target.name) : countryName(country));
  const nearPlace = place ? ` near ${place}` : "";
  const highlights: { title: string; label: string; partner: AffiliatePartner; onBook?: () => void }[] = [
    {
      title: place ? `Tours and activities in ${place}` : "Tours and activities",
      label: "Tours",
      partner: AFFILIATES.klook,
      onBook: place
        ? () => void openPartnerSearch({ kind: "attractions", destination: place }, !!user, pathname)
        : undefined,
    },
    { title: "Museum and attraction tickets", label: "Tickets", partner: AFFILIATES.tiqets },
    { title: "Mobile data for your trip (eSIM)", label: "eSIM", partner: AFFILIATES.airalo },
  ];

  return (
    <section id={id} aria-label="Getting there" className={cn("scroll-mt-40 space-y-6 font-body", className)}>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Train className="h-4 w-4 text-accent" /> Main Transport to Destination
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {city ? `Flights and transfers for your visit to ${city}.` : "Flights and transfers for your community visit."}
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="travel-from" className="text-xs text-muted-foreground">Flying from</Label>
              <PlaceInput
                id="travel-from"
                size="sm"
                value={from ? from.text : home ? placeLabel(home) : ""}
                code={origin?.code}
                onChange={(text) => setFrom({ text, place: null })}
                onPick={(p) => setFrom({ text: placeLabel(p), place: p })}
                placeholder="Your city or airport"
              />
            </div>
            <div>
              <Label htmlFor="travel-to" className="text-xs text-muted-foreground">Flying to</Label>
              <PlaceInput
                id="travel-to"
                size="sm"
                value={to ? to.text : local?.own ? placeLabel(local.own) : ""}
                code={target?.code}
                onChange={(text) => setTo({ text, place: null })}
                onPick={(p) => setTo({ text: placeLabel(p), place: p })}
                placeholder="City or airport near your visit"
              />
            </div>
            <div>
              <Label htmlFor="travel-day" className="text-xs text-muted-foreground">Leaving on</Label>
              <Input id="travel-day" type="date" min={isoToday()} value={day} onChange={(e) => setDay(e.target.value)} className="h-10" />
            </div>
          </div>

          {!target && !!local?.others.length && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>
                {city
                  ? `We couldn't find an airport in ${city}. Ask the host which one is closest, or pick one:`
                  : `Airports in ${countryName(country)}:`}
              </span>
              {local.others.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setTo({ text: placeLabel(p), place: p })}
                  className="min-h-[32px] rounded-full border border-border px-3 text-foreground hover:border-accent"
                >
                  {shortPlace(p.name)}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
            {faresLoading || localLoading ? (
              <p className="flex min-h-[88px] items-center gap-2 rounded-md border border-border p-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Looking up flight prices…
              </p>
            ) : shownFares.length > 0 && origin && target ? (
              shownFares.map((p) => (
                <BookingOffer
                  key={p.url}
                  title={airlineName(p.airline)}
                  subtitle={describeFare(p, origin.name, target.name)}
                  price={fmtFare(p.price, p.currency)}
                  priceSuffix=" pp"
                  partner={AVIASALES_TAG}
                  onBook={() => void openFlightFare(p.url, !!user, pathname)}
                />
              ))
            ) : samePlace ? null : routeReady ? (
              <BookingOffer
                title={`Flights to ${shortPlace(target!.name)}`}
                subtitle={`From ${shortPlace(origin!.name)}. We have no recent fare for this month, so check the live prices.`}
                partner={AVIASALES_TAG}
                onBook={() => void openPartnerSearch(route, !!user, pathname)}
              />
            ) : (
              <BookingOffer
                title={target ? `Flights to ${shortPlace(target.name)}` : "Flights"}
                subtitle="Fill in the boxes above to see fares here, or search on our partner's site."
                partner={AFFILIATES.kiwi}
              />
            )}
            <BookingOffer
              title="Airport transfer"
              subtitle={`Private ride from the airport to where you're staying${nearPlace}.`}
              partner={AFFILIATES.gettransfer}
            />
          </div>
          {shownFares.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {fares?.nearDates ? "No fare was saved for your exact day, so these are from the same month. " : ""}
              Prices are recent one-way fares for one adult. The partner shows the live price before you pay.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Ticket className="h-4 w-4 text-accent" /> Book the highlights
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            More to do around your visit, with the partner each booking goes through.
          </p>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {highlights.map((h) => (
              <li key={h.label} className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm text-foreground">{h.title}</p>
                  <div className="mt-1"><PartnerTag partner={h.partner} /></div>
                </div>
                <BookButton partner={h.partner} label={h.label} onBook={h.onBook} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            These bookings are made on our partners' sites, separately from your visit with the host. TravelogueX may earn a
            commission, at no extra cost to you.
          </p>
        </CardContent>
      </Card>
    </section>
  );
};

export default CommunityTravel;

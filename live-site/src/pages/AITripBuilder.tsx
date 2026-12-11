import { useContext, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useFreeTrips, FREE_TRIPS_QUERY_KEY } from "@/hooks/useFreeTrips";
import { ArrowLeft, Gift, Lock, Sparkles, Loader2, MapPin, Utensils, Hotel, Lightbulb, DollarSign, Calendar, Plus, Trash2, X, ExternalLink, AlertTriangle, Train, Ticket, Smartphone, Plane } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import SiteHeader from "@/components/SiteHeader";
import PageBanner from "@/components/PageBanner";
import SiteFooter from "@/components/SiteFooter";
import { Alert, AlertDescription } from "@/components/ui/alert";
import ClassificationPicker from "@/components/ClassificationPicker";
import { supabase } from "@/integrations/supabase/client";
import { getEdgeFunctionErrorMessage } from "@/lib/edgeFunctionError";
import { getClassificationLabel } from "@/lib/mockData";
import { COUNTRIES_LIST } from "@/lib/countries";
import CountryPicker from "@/components/CountryPicker";
import { getCitiesForCountry } from "@/lib/cities";
import { COMMON_CURRENCIES } from "@/lib/countryCurrency";
import { useCurrency } from "@/contexts/CurrencyContext";
import PriceCurrencyBar from "@/components/trips/PriceCurrencyBar";
import { AFFILIATE_REL, BOOKING_PARTNERS, AFFILIATES, attractionPartner, transportPartner, cleanSourceTitle } from "@/lib/affiliates";
import BookingOffer, { PartnerTag, BookButton } from "@/components/trips/BookingOffer";
import { BookingTripContext, usePartnerHref } from "@/components/trips/BookingTripContext";
import { logPartnerClick } from "@/hooks/useBookings";
import { isBookingComUrl } from "@/lib/bookings";

const TRANSPORT_TYPES = [
  { value: "flight", label: "Flight" },
  { value: "train", label: "Train" },
  { value: "bus", label: "Bus" },
  { value: "ship", label: "Ship / Boat" },
  { value: "car", label: "Car" },
  { value: "motorbike", label: "Motorbike" },
  { value: "other", label: "Other" },
];

const CURRENCY_OPTIONS = COMMON_CURRENCIES.map((c) => c.code);

interface AttractionItem { name: string; tripAdvisorUrl?: string; notes?: string; estimatedPrice?: number }
interface AccommodationItem { name: string; location: string; pricePerNight: number; url: string; tripAdvisorUrl?: string }
interface FoodItem { name: string; cuisine: string; priceRange: string; notes: string; url: string; tripAdvisorUrl?: string }
interface ResearchSource { label: string; title: string; url: string }

export interface TripPlan {
  title: string;
  description: string;
  countries: string[];
  locations: string[];
  transport: string[];
  totalCost: number;
  researchSources?: ResearchSource[];
  mainTransportLinks: { service: string; url: string; notes: string; estimatedCost?: number }[];
  itinerary: {
    dayNumber: number;
    locations: string[];
    attractions: (string | AttractionItem)[];
    activities: string[];
    notes: string;
    transportBetweenLocations: { from: string; to: string; mode: string; service: string; url: string; duration: string; cost: number }[];
    accommodations: AccommodationItem[];
    foodRecommendations: FoodItem[];
  }[];
  budgetBreakdown: {
    transport: number;
    accommodation: number;
    food: number;
    activities: number;
    other: number;
    total: number;
  };
  tips: string[];
}

const AITripBuilder = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const { currency: detectedCurrency } = useCurrency();
  const queryClient = useQueryClient();
  const freeTrips = useFreeTrips();
  const outOfFreeTrips = !!user && !freeTrips.loading && !freeTrips.unlimited && freeTrips.remaining <= 0;

  // Form state
  const [departureCountry, setDepartureCountry] = useState("");
  const [departureCity, setDepartureCity] = useState("");
  const [departureCustomCity, setDepartureCustomCity] = useState("");
  const [destinations, setDestinations] = useState<{ country: string; cities: string; customCity: string }[]>([
    { country: "", cities: "", customCity: "" },
  ]);
  const [transportType, setTransportType] = useState("");
  const [customTransport, setCustomTransport] = useState("");
  const [totalDays, setTotalDays] = useState("");
  const [tourismTypes, setTourismTypes] = useState<string[]>([]);
  const [maxBudget, setMaxBudget] = useState("");
  const [currency, setCurrency] = useState(
    detectedCurrency && COMMON_CURRENCIES.some((c) => c.code === detectedCurrency) ? detectedCurrency : "EUR",
  );
  const [additionalNotes, setAdditionalNotes] = useState("");

  // Result state
  const [isGenerating, setIsGenerating] = useState(false);
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);

  const toggleTourismType = (value: string) => {
    setTourismTypes((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value);
      if (prev.length >= 3) return prev;
      return [...prev, value];
    });
  };

  const addDestination = () => {
    setDestinations((prev) => [...prev, { country: "", cities: "", customCity: "" }]);
  };

  const removeDestination = (index: number) => {
    if (destinations.length <= 1) return;
    setDestinations((prev) => prev.filter((_, i) => i !== index));
  };

  const updateDestination = (index: number, field: "country" | "cities" | "customCity", value: string) => {
    setDestinations((prev) => prev.map((d, i) => {
      if (i !== index) return d;
      if (field === "country") return { ...d, country: value, cities: "", customCity: "" };
      return { ...d, [field]: value };
    }));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Please sign in or register to use the AI Trip Builder.",
        variant: "destructive",
      });
      navigate("/login");
      return;
    }

    if (outOfFreeTrips) {
      navigate("/subscription?plan=subscription");
      return;
    }

    const validDestinations = destinations.filter((d) => d.country);
    const departureText = departureCity === "Other" ? departureCustomCity : departureCity;
    const departure = departureText ? `${departureText}, ${departureCountry}` : departureCountry;
    if (!departureCountry || validDestinations.length === 0 || !transportType || !totalDays || tourismTypes.length === 0 || !maxBudget) {
      toast({ title: "Missing fields", description: "Please fill in all required fields including at least one destination country.", variant: "destructive" });
      return;
    }

    setIsGenerating(true);
    setTripPlan(null);

    try {
      const transport = transportType === "other" ? customTransport || "Other" : TRANSPORT_TYPES.find(t => t.value === transportType)?.label || transportType;

      const destinationText = validDestinations
        .map((d) => {
          const cityText = d.cities === "Other" ? d.customCity : d.cities;
          return cityText ? `${cityText} (${d.country})` : d.country;
        })
        .join("; ");

      const { data, error } = await supabase.functions.invoke("ai-trip-builder", {
        body: {
          departure,
          destination: destinationText,
          destinations: validDestinations,
          transportType: transport,
          totalDays: parseInt(totalDays),
          tourismTypes: tourismTypes.map(getClassificationLabel),
          maxBudget: parseFloat(maxBudget),
          currency,
          additionalNotes,
        },
      });

      if (error) {
        // Non-2xx: read the message the function sent (e.g. free trips used up).
        let body: any = null;
        try {
          body = await (error as any).context?.json?.();
        } catch {
          // not JSON
        }
        if (body?.code === "FREE_LIMIT") {
          queryClient.invalidateQueries({ queryKey: [FREE_TRIPS_QUERY_KEY] });
          toast({ title: "Your 2 free trips are used", description: body.error });
          navigate("/subscription?plan=subscription");
          return;
        }
        throw new Error(body?.error || error.message);
      }
      if (data?.error) throw new Error(data.error);
      queryClient.invalidateQueries({ queryKey: [FREE_TRIPS_QUERY_KEY] });

      setTripPlan(data.tripPlan);

      // Auto-save to user's archive
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("ai_trips").insert({
          user_id: user.id,
          title: data.tripPlan.title || `Trip to ${validDestinations.map(d => d.country).join(", ")}`,
          trip_data: data.tripPlan,
          form_inputs: { departure, destinations: validDestinations, transportType: transport, totalDays: parseInt(totalDays), tourismTypes, maxBudget: parseFloat(maxBudget), currency, additionalNotes },
        } as any);
      }

      toast({ title: "Trip generated!", description: "Your AI-powered travel plan is ready and saved to your archive." });
    } catch (err: any) {
      console.error("Generation error:", err);
      toast({
        title: "Generation failed",
        description: await getEdgeFunctionErrorMessage(err, "Something went wrong. Please try again."),
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <PageBanner image="/images/airport.jpg" title="Plan smarter with AI" subtitle="Tell us where, when and how you like to travel. We draft a full plan you can refine." />

      <div className="container py-8 flex-1 max-w-4xl">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body">
          <ArrowLeft className="h-3 w-3" /> Back
        </button>

        <div className="flex items-center gap-3 mb-2">
          <Sparkles className="h-6 w-6 text-accent" />
          <h2 className="font-display text-2xl font-bold text-foreground">AI Trip Builder</h2>
        </div>
        <p className="text-sm text-muted-foreground font-body mb-4">
          Design your ideal trip and let AI generate a complete, research-based travel plan.
        </p>

        {!user && (
          <Alert className="mb-6 border-primary/30 bg-primary/5">
            <AlertTriangle className="h-4 w-4 text-primary" />
            <AlertDescription className="text-sm text-foreground">
              You must{" "}
              <a href="/login" className="text-accent font-medium hover:underline">sign in</a>{" "}
              or{" "}
              <a href="/register" className="text-accent font-medium hover:underline">register</a>{" "}
              to use the AI Trip Builder.
            </AlertDescription>
          </Alert>
        )}

        {user && !freeTrips.loading && !freeTrips.unlimited && (
          <div
            className={`mb-6 flex items-center gap-3 rounded-lg border p-3 ${
              outOfFreeTrips ? "border-destructive/40 bg-destructive/5" : "border-accent/40 bg-accent/10"
            }`}
          >
            <div className="h-9 w-9 shrink-0 rounded-full bg-accent/20 flex items-center justify-center">
              {outOfFreeTrips ? <Lock className="h-4 w-4 text-accent" /> : <Gift className="h-4 w-4 text-accent" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground font-body">
                {outOfFreeTrips
                  ? "Your 2 free trips are used"
                  : `${freeTrips.remaining} of ${freeTrips.limit} free trips left`}
              </p>
              <div className="mt-1.5 flex gap-1" aria-hidden>
                {Array.from({ length: freeTrips.limit }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${i < freeTrips.remaining ? "bg-accent" : "bg-muted-foreground/25"}`}
                  />
                ))}
              </div>
            </div>
            {outOfFreeTrips && (
              <Button asChild size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark shrink-0">
                <Link to="/subscription?plan=subscription">Upgrade</Link>
              </Button>
            )}
          </div>
        )}

        <Alert className="mb-8 border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Disclaimer:</strong> This trip proposal is generated entirely by artificial intelligence and is provided for informational and inspirational purposes only. All information — including prices, availability, URLs, transport schedules, accommodation details, and restaurant recommendations — must be independently verified by the user before making any booking or travel decision. TravelogueX and its owners cannot guarantee the accuracy, completeness, or reliability of any AI-generated content and accept no responsibility or liability for any loss, expense, or inconvenience arising from the use of this tool.
          </AlertDescription>
        </Alert>

        {!tripPlan ? (
          <form onSubmit={handleGenerate} className="space-y-6">
            {/* Travel logistics */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-accent" />
                  Travel & Destination
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Departure Country *</Label>
                    <Select value={departureCountry} onValueChange={(v) => { setDepartureCountry(v); setDepartureCity(""); setDepartureCustomCity(""); }}>
                      <SelectTrigger className="mt-1 font-body text-sm">
                        <SelectValue placeholder="Select country" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES_LIST.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Departure City</Label>
                    {(() => {
                      const depCities = departureCountry ? getCitiesForCountry(departureCountry) : [];
                      return (
                        <>
                          <Select value={departureCity} onValueChange={setDepartureCity} disabled={!departureCountry}>
                            <SelectTrigger className="mt-1 font-body text-sm">
                              <SelectValue placeholder={departureCountry ? "Select city" : "Select a country first"} />
                            </SelectTrigger>
                            <SelectContent>
                              {depCities.map((c) => (
                                <SelectItem key={c} value={c}>{c}</SelectItem>
                              ))}
                              <SelectItem value="Other">Other (type below)</SelectItem>
                            </SelectContent>
                          </Select>
                          {departureCity === "Other" && (
                            <Input value={departureCustomCity} onChange={(e) => setDepartureCustomCity(e.target.value)} placeholder="Type city name" className="mt-1 font-body text-sm" />
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <Label className="text-xs font-medium">Destinations *</Label>
                      <p className="text-[10px] text-muted-foreground">Add all countries and cities you want to visit</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addDestination} className="font-body text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Add Destination
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {destinations.map((dest, index) => (
                      <div key={index} className="flex items-start gap-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 flex-1">
                          <div>
                            <Label className="text-[10px] font-medium text-muted-foreground">Country</Label>
                            <Select value={dest.country} onValueChange={(v) => updateDestination(index, "country", v)}>
                              <SelectTrigger className="mt-1 font-body text-sm">
                                <SelectValue placeholder="Select country..." />
                              </SelectTrigger>
                              <SelectContent className="bg-popover z-50 max-h-60">
                                {COUNTRIES_LIST.map((c) => (
                                  <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[10px] font-medium text-muted-foreground">Cities / Regions (optional)</Label>
                            {dest.country ? (
                              <Select
                                value={dest.cities || "__none__"}
                                onValueChange={(v) => updateDestination(index, "cities", v === "__none__" ? "" : v)}
                              >
                                <SelectTrigger className="mt-1 font-body text-sm">
                                  <SelectValue placeholder="Select city..." />
                                </SelectTrigger>
                                <SelectContent className="bg-popover z-50 max-h-60">
                                  <SelectItem value="__none__" className="text-xs text-muted-foreground">— None —</SelectItem>
                                  {getCitiesForCountry(dest.country).map((city) => (
                                    <SelectItem key={city} value={city} className="text-xs">{city}</SelectItem>
                                  ))}
                                  <SelectItem value="Other" className="text-xs">Other (type below)</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input
                                disabled
                                placeholder="Select a country first"
                                className="mt-1 font-body text-sm"
                              />
                            )}
                            {dest.cities === "Other" && (
                              <Input
                                value={dest.customCity}
                                onChange={(e) => updateDestination(index, "customCity", e.target.value)}
                                placeholder="Type city/region..."
                                className="mt-1 font-body text-sm"
                              />
                            )}
                          </div>
                        </div>
                        {destinations.length > 1 && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => removeDestination(index)} className="text-destructive h-8 w-8 p-0 mt-5">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  {destinations.filter((d) => d.country).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {destinations.filter((d) => d.country).map((d, i) => (
                        <Badge key={i} variant="secondary" className="text-[10px]">
                          {d.country}{d.cities === "Other" ? (d.customCity ? `: ${d.customCity}` : "") : d.cities ? `: ${d.cities}` : ""}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-medium">Transport Type *</Label>
                    <Select value={transportType} onValueChange={setTransportType}>
                      <SelectTrigger className="mt-1 font-body">
                        <SelectValue placeholder="Select transport..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-50">
                        {TRANSPORT_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value} className="text-sm">{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {transportType === "other" && (
                      <Input value={customTransport} onChange={(e) => setCustomTransport(e.target.value)} placeholder="Specify transport..." className="mt-2 font-body text-sm" />
                    )}
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Total Days (incl. travel) *</Label>
                    <Input type="number" min={1} max={90} value={totalDays} onChange={(e) => setTotalDays(e.target.value)} placeholder="e.g. 10" className="mt-1 font-body" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tourism Type */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg">Tourism Classification *</CardTitle>
                <p className="text-xs text-muted-foreground">Select up to 3 · {tourismTypes.length}/3 selected</p>
              </CardHeader>
              <CardContent>
                <ClassificationPicker selected={tourismTypes} onToggle={toggleTourismType} max={3} placeholder="Select tourism type..." />
              </CardContent>
            </Card>

            {/* Budget */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-accent" />
                  Budget
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-medium">Max Budget Per Person *</Label>
                    <Input type="number" min={1} value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} placeholder="e.g. 2500" className="mt-1 font-body" />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Currency</Label>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger className="mt-1 font-body">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-50 max-h-[300px]">
                        {COMMON_CURRENCIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            <span className="tabular-nums font-semibold mr-2">{c.code}</span>
                            <span className="text-muted-foreground text-xs">{c.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Additional Notes */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg">Additional Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)} placeholder="Any preferences, dietary requirements, mobility considerations, must-see places..." rows={3} className="font-body" />
              </CardContent>
            </Card>

            <Button type="submit" disabled={isGenerating} className="w-full h-12 bg-accent text-accent-foreground hover:bg-accent/90 font-display text-base font-semibold">
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating Your Trip Plan...
                </>
              ) : (
                outOfFreeTrips ? (
                  <>
                    <Lock className="h-4 w-4 mr-2" />
                    Upgrade to build more trips
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Trip Proposal
                  </>
                )
              )}
            </Button>
          </form>
        ) : (
          <TripPlanResult plan={tripPlan} currency={currency} transportType={transportType === "other" ? customTransport || "Other" : TRANSPORT_TYPES.find(t => t.value === transportType)?.label || transportType} onReset={() => setTripPlan(null)} />
        )}
      </div>

      <SiteFooter />
    </div>
  );
};

/* ─── Result Display ─── */

export const TripPlanResult = ({ plan, currency, transportType, onReset }: { plan: TripPlan; currency: string; transportType: string; onReset: () => void }) => {
  const hrefFor = usePartnerHref();
  const bookingTripId = useContext(BookingTripContext);
  const { convert, format, currency: displayCcy } = useCurrency();
  const fmt = (n: number) => {
    if (!Number.isFinite(n)) return format(0, displayCcy);
    // AI returned prices in `currency` — convert to visitor's active currency.
    return format(convert(n, currency));
  };
  // Convert price strings like "10-20", "$10-20", "€15" by replacing numeric tokens
  // with the visitor-currency equivalent. Falls back to the original text.
  const fmtRange = (s: string | undefined | null): string => {
    if (!s) return "";
    const nums = s.match(/\d+(?:[.,]\d+)?/g);
    if (!nums || nums.length === 0) return s;
    const parts = nums.map((n) => fmt(Number(n.replace(",", "."))));
    if (nums.length === 1) return parts[0];
    return `${parts[0]} – ${parts[parts.length - 1]}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">{plan.title}</h2>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {plan.countries?.map((c) => (
              <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
            ))}
            {plan.transport?.map((t) => (
              <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
            ))}
            <Badge className="text-[10px] bg-accent/10 text-accent border-accent/20 gap-1">
              <Train className="h-2.5 w-2.5" /> Preferred: {transportType}
            </Badge>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onReset} className="font-body text-xs">
          Build Another Trip
        </Button>
      </div>

      <Alert className="border-amber-500/30 bg-amber-500/5">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertDescription className="text-xs text-muted-foreground">
          <strong className="text-foreground">Reminder:</strong> All details below are AI-generated. Please verify prices, availability, and links independently before booking.
        </AlertDescription>
      </Alert>

      <PriceCurrencyBar countries={plan.countries} />

      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground font-body leading-relaxed whitespace-pre-line">{plan.description}</p>
        </CardContent>
      </Card>

      {/* Main Transport Links */}
      {plan.mainTransportLinks && plan.mainTransportLinks.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Train className="h-4 w-4 text-accent" /> Main Transport to Destination
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              {plan.mainTransportLinks.map((link, i) => (
                <BookingOffer
                  key={i}
                  title={link.service}
                  subtitle={link.notes}
                  price={link.estimatedCost ? fmt(link.estimatedCost) : undefined}
                  priceSuffix=" pp"
                  partner={transportPartner(link.service, link.notes)}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Highlights the plan is built around, each linked to a booking partner. */}
      {plan.researchSources && plan.researchSources.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Ticket className="h-4 w-4 text-accent" /> Book the highlights
            </CardTitle>
            <p className="text-[11px] text-muted-foreground font-body">
              The places this plan is built around, with the partner each booking goes through.
            </p>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {plan.researchSources.slice(0, 16).map((src, i) => {
                const name = cleanSourceTitle(src.label, src.title);
                const p = attractionPartner(name);
                return (
                  <li key={i} className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-foreground truncate">{name}</p>
                      <div className="mt-1"><PartnerTag partner={p} /></div>
                    </div>
                    <BookButton partner={p} label={p === AFFILIATES.tiqets ? "Tickets" : "Tours"} />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Booking partners */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Plane className="h-4 w-4 text-accent" /> Book your trip
          </CardTitle>
          <p className="text-[11px] text-muted-foreground font-body">
            Flights, transfers, tours, tickets and mobile data from our travel partners.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {BOOKING_PARTNERS.map((p) => (
              <a
                key={p.id}
                href={hrefFor(p)}
                target="_blank"
                rel={AFFILIATE_REL}
                className="group rounded-md border bg-card p-3 min-h-[72px] transition-colors hover:brightness-110"
                style={{ borderColor: `${p.color}66`, borderTopWidth: 3, borderTopColor: p.color }}
              >
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  {p.category === "eSIM" ? <Smartphone className="h-3 w-3" /> : null}{p.category}
                </p>
                <p className="font-display font-semibold text-sm" style={{ color: p.color }}>{p.name}</p>
                <p className="text-[11px] text-muted-foreground leading-snug">{p.blurb}</p>
              </a>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">TravelogueX may earn a commission when you book through these links, at no extra cost to you.</p>
        </CardContent>
      </Card>

      {/* Budget Breakdown */}
      {plan.budgetBreakdown && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-accent" /> Budget Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: "Transport", val: plan.budgetBreakdown.transport },
                { label: "Accommodation", val: plan.budgetBreakdown.accommodation },
                { label: "Food", val: plan.budgetBreakdown.food },
                { label: "Activities", val: plan.budgetBreakdown.activities },
                { label: "Other", val: plan.budgetBreakdown.other },
              ].map((item) => (
                <div key={item.label} className="bg-secondary/50 rounded-md p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{item.label}</p>
                  <p className="font-display font-semibold text-foreground text-sm">{fmt(item.val || 0)}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 text-right">
              <span className="text-xs text-muted-foreground">Total: </span>
              <span className="font-display font-bold text-foreground">{fmt(plan.budgetBreakdown.total || plan.totalCost || 0)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Day-by-Day Itinerary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-accent" /> Day-by-Day Itinerary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="day-1">
            <TabsList className="flex flex-wrap h-auto gap-1 bg-transparent p-0 mb-4">
              {plan.itinerary?.map((day) => (
                <TabsTrigger key={day.dayNumber} value={`day-${day.dayNumber}`} className="text-xs data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
                  Day {day.dayNumber}
                </TabsTrigger>
              ))}
            </TabsList>

            {plan.itinerary?.map((day) => (
              <TabsContent key={day.dayNumber} value={`day-${day.dayNumber}`} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="font-medium text-foreground text-xs mb-1 flex items-center gap-1"><MapPin className="h-3 w-3" /> Locations</p>
                    <p className="text-muted-foreground text-xs">{day.locations?.join(", ") || "—"}</p>
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-xs mb-1">Activities</p>
                    <p className="text-muted-foreground text-xs">{day.activities?.join(", ") || "—"}</p>
                  </div>
                </div>

                {day.notes && (
                  <p className="text-xs text-muted-foreground bg-secondary/30 rounded p-2 italic">{day.notes}</p>
                )}

                {/* Attractions, each bookable through a partner */}
                {Array.isArray(day.attractions) && day.attractions.length > 0 && (
                  <div>
                    <p className="font-medium text-foreground text-xs mb-2 flex items-center gap-1">
                      <Ticket className="h-3 w-3 text-accent" /> Attractions & experiences
                    </p>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                      {day.attractions.map((a, idx) => {
                        const item: AttractionItem = typeof a === "string" ? { name: a } : a;
                        const p = attractionPartner(item.name);
                        return (
                          <BookingOffer
                            key={idx}
                            title={item.name}
                            subtitle={item.notes}
                            price={item.estimatedPrice ? fmt(item.estimatedPrice) : undefined}
                            priceSuffix=" pp"
                            partner={p}
                            buttonLabel={p === AFFILIATES.tiqets ? "Tickets" : "Book"}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Transport between locations */}
                {day.transportBetweenLocations && day.transportBetweenLocations.length > 0 ? (
                  <div>
                    <p className="font-medium text-foreground text-xs mb-2 flex items-center gap-1">
                      <Train className="h-3 w-3 text-accent" /> Transport Between Locations
                    </p>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                      {day.transportBetweenLocations.map((t, i) => (
                        <BookingOffer
                          key={i}
                          title={`${t.from} → ${t.to}`}
                          subtitle={[t.mode, t.service, t.duration ? `~${t.duration}` : ""].filter(Boolean).join(" · ")}
                          price={t.cost ? fmt(t.cost) : undefined}
                          priceSuffix=" pp"
                          partner={transportPartner(t.mode, t.service)}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="bg-secondary/30 rounded p-2 text-xs text-muted-foreground flex items-center gap-1">
                    <Train className="h-3 w-3" /> No inter-location transport on this day
                  </div>
                )}

                {/* Accommodations */}
                {day.accommodations && day.accommodations.length > 0 && (
                  <div>
                    <p className="font-medium text-foreground text-xs mb-2 flex items-center gap-1">
                      <Hotel className="h-3 w-3 text-accent" /> Accommodation Options
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {day.accommodations.map((acc, i) => {
                        const taUrl = acc.tripAdvisorUrl || `https://www.tripadvisor.co.za/Search?q=${encodeURIComponent((acc.name || "") + " " + (acc.location || ""))}`;
                        return (
                        <div key={i} className="bg-card border border-border rounded p-2 text-xs">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-medium text-foreground">{acc.name}</p>
                              <p className="text-muted-foreground">{acc.location} · {fmt(acc.pricePerNight)}/night</p>
                            </div>
                            {acc.url && (
                              <a
                                href={acc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-accent hover:text-accent/80 ml-2 shrink-0"
                                title="Booking link"
                                onClick={() => { if (isBookingComUrl(acc.url)) void logPartnerClick("booking", { aiTripId: bookingTripId }); }}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                          <a href={taUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:text-accent/80 mt-1 text-[10px] underline underline-offset-2">
                            <ExternalLink className="h-2.5 w-2.5" /> View on TripAdvisor
                          </a>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Food */}
                {day.foodRecommendations && day.foodRecommendations.length > 0 && (
                  <div>
                    <p className="font-medium text-foreground text-xs mb-2 flex items-center gap-1">
                      <Utensils className="h-3 w-3 text-accent" /> Food Recommendations
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {day.foodRecommendations.map((food, i) => {
                        const foodUrl = food.url || `https://maps.google.com/?q=${encodeURIComponent(food.name + " restaurant")}`;
                        const taUrl = food.tripAdvisorUrl || `https://www.tripadvisor.co.za/Search?q=${encodeURIComponent(food.name + " restaurant")}`;
                        return (
                        <div key={i} className="bg-card border border-border rounded p-2 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="font-medium text-foreground">{food.name}</p>
                            <Badge variant="outline" className="text-[9px]">{fmtRange(food.priceRange)}</Badge>
                          </div>
                          <p className="text-muted-foreground">{food.cuisine}{food.notes ? ` · ${food.notes}` : ""}</p>
                          <div className="flex items-center gap-3 mt-1">
                            <a href={foodUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:text-accent/80 text-[10px] underline underline-offset-2">
                              <ExternalLink className="h-2.5 w-2.5" /> {food.url ? "Website" : "Maps"}
                            </a>
                            <a href={taUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:text-accent/80 text-[10px] underline underline-offset-2">
                              <ExternalLink className="h-2.5 w-2.5" /> TripAdvisor
                            </a>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Tips */}
      {plan.tips && plan.tips.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-accent" /> Travel Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {plan.tips.map((tip, i) => (
                <li key={i} className="text-xs text-muted-foreground font-body flex items-start gap-2">
                  <span className="text-accent font-semibold mt-px">{i + 1}.</span>
                  {tip}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AITripBuilder;

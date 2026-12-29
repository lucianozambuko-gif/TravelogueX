import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import CountryPicker from "@/components/CountryPicker";
import ClassificationPicker from "@/components/ClassificationPicker";
import { TouchChips, TouchSelect } from "@/components/TouchPicker";
import TripPhotosStep from "@/components/trips/TripPhotosStep";
import { type DraftPhoto, uploadTripPhotos } from "@/lib/tripPhotos";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { COUNTRIES_LIST } from "@/lib/countries";
import { getCitiesForCountry } from "@/lib/cities";
import { useAuth } from "@/contexts/AuthContext";
import { useCreateTrip } from "@/hooks/useTrips";
import { useMyPlan } from "@/hooks/usePlan";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import { TRIP_COST_CURRENCIES } from "@/lib/tripCost";

interface DayLink {
  url: string;
  description: string;
}

interface ActivityEntry {
  description: string;
  url: string;
}

interface ItineraryDayForm {
  locations: string[];
  attractions: string;
  activities: ActivityEntry[];
  notes: string;
  notesUrl: string;
  links: DayLink[];
  accommodation: {
    name: string;
    country: string;
    location: string;
    nights: string;
    url: string;
  };
}

const TRANSPORT_OPTIONS = [
  "Car",
  "Bus/Coach",
  "Train",
  "Plane",
  "Helicopter",
  "Boat/Ship",
  "Bicycle",
  "Motorbike",
  "Walking",
  "Local Community Transport",
];

const COUNTRY_OPTIONS = COUNTRIES_LIST.map((c) => ({ value: c, label: c }));

const STEPS = [
  { title: "The basics", hint: "Name your trip and where you went" },
  { title: "Dates and travel", hint: "When, how much and how you got around" },
  { title: "About the trip", hint: "Travel type, your story and who can see it" },
  { title: "Photos", hint: "Optional: up to 10 photos and where you took them" },
  { title: "Day by day", hint: "Optional: add each day's places and stays" },
];

const createEmptyDay = (): ItineraryDayForm => ({
  locations: [""],
  attractions: "",
  activities: [{ description: "", url: "" }],
  notes: "",
  notesUrl: "",
  links: [],
  accommodation: { name: "", country: "", location: "", nights: "", url: "" },
});

/**
 * Signed-out visitors can fill in the form, so their answers are kept on this
 * device (photos excepted) while they sign in, and restored when they return.
 */
const DRAFT_KEY = "txl_trip_draft_v1";

interface TripDraft {
  title: string;
  description: string;
  locations: string;
  startDate: string;
  endDate: string;
  totalCost: string;
  costCurrency?: string;
  isPublic: boolean;
  selectedClassifications: string[];
  selectedCountries: string[];
  selectedTransport: string[];
  transportOther: string;
  itineraryDays: ItineraryDayForm[];
  difficulty: number;
}

const readDraft = (): TripDraft | null => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as TripDraft) : null;
  } catch {
    return null;
  }
};

const clearDraft = () => {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
};

const TripEditor = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const createTrip = useCreateTrip();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locations, setLocations] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [totalCost, setTotalCost] = useState("");
  // The cost is saved in the currency the author types it in, so every
  // visitor sees it converted from that currency. Starts on the site currency.
  const { currency: displayCurrency } = useCurrency();
  const [costCurrency, setCostCurrency] = useState<string>(
    (TRIP_COST_CURRENCIES as readonly string[]).includes(displayCurrency) ? displayCurrency : "USD",
  );
  const [isPublic, setIsPublic] = useState(true);
  // Organised trips (Plan 2 Creator, Plan 3 Business, Plan 4 Travel Agent): travellers can enquire.
  const { rank: planRank } = useMyPlan();
  const canOrganise = planRank >= 2;
  const [isOrganised, setIsOrganised] = useState(false);
  const [organisedInfo, setOrganisedInfo] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedClassifications, setSelectedClassifications] = useState<string[]>([]);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedTransport, setSelectedTransport] = useState<string[]>([]);
  const [transportOther, setTransportOther] = useState("");
  const [itineraryDays, setItineraryDays] = useState<ItineraryDayForm[]>([createEmptyDay()]);
  const [difficulty, setDifficulty] = useState<number>(1);
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const lastStep = STEPS.length - 1;

  // Restore a draft saved before the visitor went to sign in.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const d = readDraft();
    if (!d) return;
    setTitle(d.title ?? "");
    setDescription(d.description ?? "");
    setLocations(d.locations ?? "");
    setStartDate(d.startDate ?? "");
    setEndDate(d.endDate ?? "");
    setTotalCost(d.totalCost ?? "");
    if (d.costCurrency) setCostCurrency(d.costCurrency);
    setIsPublic(d.isPublic ?? true);
    setSelectedClassifications(d.selectedClassifications ?? []);
    setSelectedCountries(d.selectedCountries ?? []);
    setSelectedTransport(d.selectedTransport ?? []);
    setTransportOther(d.transportOther ?? "");
    if (Array.isArray(d.itineraryDays) && d.itineraryDays.length > 0) setItineraryDays(d.itineraryDays);
    setDifficulty(d.difficulty ?? 1);
    toast({ title: "Welcome back", description: "Your trip is as you left it. Photos need adding again." });
  }, []);

  const saveDraft = () => {
    const draft: TripDraft = {
      title, description, locations, startDate, endDate, totalCost, costCurrency, isPublic,
      selectedClassifications, selectedCountries, selectedTransport, transportOther,
      itineraryDays, difficulty,
    };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* ignore */ }
  };

  const goToStep = (next: number) => {
    if (next > 0 && !title.trim()) {
      setStep(0);
      toast({ title: "Give your trip a title first", variant: "destructive" });
      return;
    }
    setStep(Math.max(0, Math.min(lastStep, next)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleClassification = (value: string) => {
    setSelectedClassifications((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value);
      if (prev.length >= 5) return prev;
      return [...prev, value];
    });
  };

  const addDay = () => {
    setItineraryDays((prev) => [...prev, createEmptyDay()]);
  };

  const removeDay = (index: number) => {
    setItineraryDays((prev) => prev.filter((_, i) => i !== index));
  };

  const updateDay = (index: number, updater: (day: ItineraryDayForm) => ItineraryDayForm) => {
    setItineraryDays((prev) => prev.map((d, i) => (i === index ? updater({ ...d }) : d)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter in a field moves to the next step instead of publishing early.
    if (step < lastStep) {
      goToStep(step + 1);
      return;
    }
    if (!user) {
      // Keep everything they typed, then bring them back here after sign-in.
      saveDraft();
      toast({ title: "Sign in to share your trip", description: "Your answers are kept on this device. Photos need adding again." });
      navigate("/login", { state: { from: "/trip/new" } });
      return;
    }
    if (!title.trim()) {
      toast({ title: "Trip title is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // Get member id
      const { data: member } = await supabase
        .from("members")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!member) {
        toast({ title: "Please complete your member profile first", variant: "destructive" });
        setSaving(false);
        return;
      }

      const allLocations = locations.split(",").map((l) => l.trim()).filter(Boolean);
      const days = startDate && endDate
        ? Math.max(1, Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1)
        : itineraryDays.length;

      const allTransport = [...selectedTransport];
      if (transportOther.trim()) allTransport.push(transportOther.trim());

      const created = await createTrip.mutateAsync({
        user_id: user.id,
        member_id: member.id,
        title: title.trim(),
        description: description.trim() || undefined,
        countries: selectedCountries,
        locations: allLocations,
        classifications: selectedClassifications,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        total_days: days,
        total_cost: parseFloat(totalCost) || 0,
        cost_currency: costCurrency,
        difficulty,
        transport: allTransport,
        itinerary: itineraryDays,
        is_public: isPublic,
        is_organised: canOrganise && isOrganised,
        organised_info: canOrganise && isOrganised ? organisedInfo.trim() || null : null,
      });

      if (photos.length > 0 && created?.id) {
        const failed = await uploadTripPhotos(user.id, created.id, photos);
        if (failed > 0) {
          toast({ title: `${failed} photo${failed === 1 ? "" : "s"} didn't upload`, description: "You can add them later from your Photo gallery.", variant: "destructive" });
        }
      }

      clearDraft();
      navigate("/dashboard");
    } catch {
      // error handled in hook
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1 max-w-3xl">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body">
          <ArrowLeft className="h-3 w-3" /> Back
        </button>

        <h1 className="font-display text-2xl font-bold text-foreground mb-1">Share a trip</h1>
        <p className="text-sm text-muted-foreground font-body mb-5">Five short steps. Only the title is required.</p>
        {!user && (
          <p className="text-sm font-body mb-5 rounded-md border border-accent/30 bg-accent/10 px-3 py-2 text-foreground">
            You'll need to <Link to="/login" state={{ from: "/trip/new" }} onClick={saveDraft} className="text-accent underline">sign in</Link> or{" "}
            <Link to="/register" onClick={saveDraft} className="text-accent underline">register free</Link> to share a trip. Your answers are kept while you do.
          </p>
        )}

        {/* Step tracker: tap a step to jump to it */}
        <ol className="mb-6 grid grid-cols-5 gap-2" aria-label="Steps">
          {STEPS.map((st, i) => (
            <li key={st.title}>
              <button
                type="button"
                onClick={() => goToStep(i)}
                aria-current={i === step ? "step" : undefined}
                className="flex w-full flex-col items-start gap-1.5 text-left"
              >
                <span className={`h-1.5 w-full rounded-full ${i <= step ? "bg-accent" : "bg-muted"}`} />
                <span className={`font-body text-[11px] sm:text-xs leading-tight ${i === step ? "text-accent font-semibold" : "text-muted-foreground"}`}>
                  <span className="sm:hidden">{i + 1}. </span><span className="hidden sm:inline">{i + 1}. {st.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="mb-4">
          <h2 className="font-display text-xl font-bold text-foreground">{STEPS[step].title}</h2>
          <p className="text-sm text-muted-foreground font-body">{STEPS[step].hint}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 pb-28">
          {/* Basic Info */}
          <section className={step === 0 ? "bg-card border border-border rounded-lg p-4 sm:p-6 space-y-5" : "hidden"}>
            
            <div>
              <Label className="text-sm font-medium">Trip title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sustainable Communities of the Peruvian Highlands" className="mt-1 h-12 font-body text-base" />
            </div>

            <div className="grid grid-cols-1 gap-5">
              <div>
                <Label className="text-sm font-medium">Countries you visited</Label>
                <p className="text-xs text-muted-foreground mb-2">Tick all that apply, then press OK</p>
                <CountryPicker
                  selected={selectedCountries}
                  onToggle={(c) => setSelectedCountries((prev) => (prev.includes(c) ? prev.filter((v) => v !== c) : [...prev, c]))}
                />
              </div>
              <div>
                <Label className="text-sm font-medium">Places you visited</Label>
                <p className="text-xs text-muted-foreground mb-1">Separate with commas</p>
                <Input value={locations} onChange={(e) => setLocations(e.target.value)} placeholder="e.g. Cusco, Sacred Valley" className="h-12 font-body text-base" />
              </div>
            </div>

          </section>

          <section className={step === 1 ? "bg-card border border-border rounded-lg p-4 sm:p-6 space-y-5" : "hidden"}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <Label className="text-sm font-medium">Start Date</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-12 font-body text-base" />
              </div>
              <div>
                <Label className="text-sm font-medium">End Date</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-12 font-body text-base" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <Label htmlFor="trip-total-cost" className="text-sm font-medium">Total cost</Label>
                <div className="mt-1 flex gap-2">
                  <select
                    aria-label="Currency of the total cost"
                    value={costCurrency}
                    onChange={(e) => setCostCurrency(e.target.value)}
                    className="h-12 rounded-md border border-input bg-background px-2 font-body text-base"
                  >
                    {TRIP_COST_CURRENCIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <Input id="trip-total-cost" type="number" value={totalCost} onChange={(e) => setTotalCost(e.target.value)} placeholder="2800" inputMode="decimal" className="h-12 min-w-0 flex-1 font-body text-base" />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">What the whole trip cost you. Visitors see it in their own currency.</p>
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium">Difficulty (1 = easy, 5 = very hard)</Label>
              <div className="flex gap-2 mt-2">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`h-12 w-12 rounded-lg border text-base font-body font-medium transition-colors ${
                      difficulty === level
                        ? "bg-accent text-accent-foreground border-accent"
                        : "border-border text-muted-foreground hover:border-accent/30 hover:text-foreground"
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Means of Transport */}
            <div>
              <Label className="text-sm font-medium">How you got around</Label>
              <p className="text-xs text-muted-foreground mb-2">Tap all that apply</p>
              <TouchChips
                options={TRANSPORT_OPTIONS.map((t) => ({ value: t, label: t }))}
                selected={selectedTransport}
                onToggle={(t) => setSelectedTransport((prev) => (prev.includes(t) ? prev.filter((v) => v !== t) : [...prev, t]))}
              />

              <div className="mt-2">
                <Label className="text-xs font-medium">Something else?</Label>
                <Input
                  value={transportOther}
                  onChange={(e) => setTransportOther(e.target.value)}
                  placeholder="e.g. Camel, Tuk-tuk..."
                  className="mt-1 h-12 font-body text-base"
                />
              </div>
            </div>
          </section>

          <div className={step === 2 ? "space-y-6" : "hidden"}>
          {/* Classifications */}
          <section className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <h3 className="font-display text-base font-semibold text-foreground mb-1">Type of travel</h3>
            <p className="text-xs text-muted-foreground mb-3">Pick up to 5</p>

            <ClassificationPicker selected={selectedClassifications} onToggle={toggleClassification} max={5} />
          </section>

          {/* Description */}
          <section className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <h3 className="font-display text-base font-semibold text-foreground mb-1">Your story</h3>
            <p className="text-xs text-muted-foreground mb-3">Maximum 1,000 words</p>
            <Textarea rows={8} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Provide a narrative description of your trip..." className="font-body text-base" />
          </section>

          {/* Visibility */}
          <section className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-foreground">Who can see it</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Public trips are visible to all members. Private trips are only visible to you.</p>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">{isPublic ? "Public" : "Private"}</Label>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </div>
          </section>

          {/* Organised trip (Plan 2+) */}
          <section className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-foreground">Offer this as an organised trip</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Travellers see an "Organised trip" label and can send you an enquiry to book it.
                </p>
              </div>
              {canOrganise ? (
                <Switch checked={isOrganised} onCheckedChange={setIsOrganised} />
              ) : (
                <Link to="/subscription" className="text-xs text-accent hover:underline whitespace-nowrap">
                  See plans
                </Link>
              )}
            </div>
            {canOrganise && isOrganised && (
              <Textarea
                rows={3}
                value={organisedInfo}
                onChange={(e) => setOrganisedInfo(e.target.value)}
                maxLength={600}
                placeholder="Next dates, price per person, group size, what's included…"
                className="mt-3 font-body text-base"
              />
            )}
          </section>

          </div>

          {/* Itinerary */}
          <section className={step === 3 ? "bg-card border border-border rounded-lg p-4 sm:p-6" : "hidden"}>
            <TripPhotosStep photos={photos} onChange={setPhotos} />
          </section>

          <section className={step === 4 ? "bg-card border border-border rounded-lg p-4 sm:p-6 space-y-4" : "hidden"}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-foreground">Your days</h3>
              <Button type="button" variant="outline" onClick={addDay} className="h-11 font-body text-sm">
                <Plus className="h-4 w-4 mr-1" /> Add a day
              </Button>
            </div>

            {itineraryDays.map((day, index) => (
              <div key={index} className="border border-border rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-foreground">Day {index + 1}</h3>
                  {itineraryDays.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeDay(index)} aria-label="Remove this day" className="text-destructive h-10 w-10 p-0">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Country */}
                <div>
                  <Label className="text-xs font-medium">Country</Label>
                  <div className="mt-1">
                    <TouchSelect
                      options={COUNTRY_OPTIONS}
                      value={day.accommodation.country}
                      onChange={(v) =>
                        updateDay(index, (d) => {
                          d.accommodation.country = v;
                          d.locations = [""];
                          return d;
                        })
                      }
                      title="Which country?"
                      placeholder="Choose a country"
                      searchPlaceholder="Search countries…"
                    />
                  </div>
                </div>

                {/* Multiple Locations (City dropdown) */}
                <div>
                  <Label className="text-xs font-medium">Cities / Locations</Label>
                  <p className="text-xs text-muted-foreground mb-1">
                    {day.accommodation.country ? "Select cities or type a custom location" : "Select a country first to see available cities"}
                  </p>
                  <div className="space-y-1.5">
                    {day.locations.map((loc, locIdx) => {
                      const cities = getCitiesForCountry(day.accommodation.country || "");
                      return (
                        <div key={locIdx} className="flex gap-2 items-center">
                          {cities.length > 0 ? (
                            <div className="flex-1 flex flex-col sm:flex-row gap-1.5">
                              <div className="flex-1">
                                <TouchSelect
                                  options={cities.map((c) => ({ value: c, label: c }))}
                                  value={cities.includes(loc) ? loc : ""}
                                  onChange={(v) =>
                                    updateDay(index, (d) => {
                                      d.locations[locIdx] = v;
                                      return d;
                                    })
                                  }
                                  title="Which city?"
                                  placeholder="Choose a city"
                                  otherLabel="Not listed? Type it below"
                                  onOther={() =>
                                    updateDay(index, (d) => {
                                      d.locations[locIdx] = "";
                                      return d;
                                    })
                                  }
                                />
                              </div>
                              {(!cities.includes(loc)) && (
                                <Input
                                  placeholder="Custom location..."
                                  value={loc}
                                  onChange={(e) =>
                                    updateDay(index, (d) => {
                                      d.locations[locIdx] = e.target.value;
                                      return d;
                                    })
                                  }
                                  className="font-body text-base sm:text-xs flex-1"
                                />
                              )}
                            </div>
                          ) : (
                            <Input
                              placeholder={`Location ${locIdx + 1}, e.g. Cusco`}
                              value={loc}
                              onChange={(e) =>
                                updateDay(index, (d) => {
                                  d.locations[locIdx] = e.target.value;
                                  return d;
                                })
                              }
                              className="font-body text-base sm:text-xs flex-1"
                            />
                          )}
                          {day.locations.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive h-10 w-10 p-0"
                              onClick={() =>
                                updateDay(index, (d) => {
                                  d.locations = d.locations.filter((_, i) => i !== locIdx);
                                  return d;
                                })
                              }
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-1.5 text-xs font-body"
                    onClick={() =>
                      updateDay(index, (d) => {
                        d.locations = [...d.locations, ""];
                        return d;
                      })
                    }
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Location
                  </Button>
                </div>

                {/* Attractions */}
                <div>
                  <Label className="text-xs font-medium">Attractions</Label>
                  <Input placeholder="e.g. Plaza de Armas, Sacsayhuamán" className="mt-1 font-body text-base sm:text-xs" />
                </div>

                {/* Activities with URLs */}
                <div>
                  <Label className="text-xs font-medium">Activities</Label>
                  <p className="text-xs text-muted-foreground mb-1">Add activities with optional URLs</p>
                  <div className="space-y-2">
                    {day.activities.map((act, actIdx) => (
                      <div key={actIdx} className="flex gap-2 items-start">
                        <div className="flex-1 space-y-1">
                          <Input
                            placeholder="Activity description"
                            value={act.description}
                            onChange={(e) =>
                              updateDay(index, (d) => {
                                d.activities[actIdx].description = e.target.value;
                                return d;
                              })
                            }
                            className="font-body text-base sm:text-xs"
                          />
                          <Input
                            type="url"
                            placeholder="URL (optional) — https://..."
                            value={act.url}
                            onChange={(e) =>
                              updateDay(index, (d) => {
                                d.activities[actIdx].url = e.target.value;
                                return d;
                              })
                            }
                            className="font-body text-base sm:text-xs"
                          />
                        </div>
                        {day.activities.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive h-10 w-10 p-0 mt-0.5"
                            onClick={() =>
                              updateDay(index, (d) => {
                                d.activities = d.activities.filter((_, i) => i !== actIdx);
                                return d;
                              })
                            }
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-1.5 text-xs font-body"
                    onClick={() =>
                      updateDay(index, (d) => {
                        d.activities = [...d.activities, { description: "", url: "" }];
                        return d;
                      })
                    }
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Activity
                  </Button>
                </div>

                {/* Notes with URL */}
                <div>
                  <Label className="text-xs font-medium">Description & Notes of the Day</Label>
                  <Textarea
                    placeholder="Describe the day's highlights, observations, and practical notes…"
                    className="mt-1 font-body text-xs min-h-[80px]"
                    maxLength={1800}
                    value={day.notes}
                    onChange={(e) => {
                      const words = e.target.value.trim().split(/\s+/).filter(Boolean);
                      if (words.length <= 300) {
                        updateDay(index, (d) => {
                          d.notes = e.target.value;
                          return d;
                        });
                      }
                    }}
                  />
                  <p className="text-xs text-muted-foreground mt-0.5">Max 300 words</p>
                  <div className="mt-1.5">
                    <Label className="text-xs font-medium">Notes URL (optional)</Label>
                    <Input
                      type="url"
                      placeholder="https://... (link related to this day's notes)"
                      value={day.notesUrl}
                      onChange={(e) =>
                        updateDay(index, (d) => {
                          d.notesUrl = e.target.value;
                          return d;
                        })
                      }
                      className="mt-1 font-body text-base sm:text-xs"
                    />
                  </div>
                </div>

                {/* Day Links */}
                <div>
                  <Label className="text-xs font-medium">
                    Reference Links <span className="text-muted-foreground font-normal">({day.links.length}/10)</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mb-2">Add up to 10 links to further describe this day (e.g. photos, maps, booking pages).</p>
                  <div className="space-y-2">
                    {day.links.map((link, linkIndex) => (
                      <div key={linkIndex} className="flex gap-2 items-start">
                        <div className="flex-1 space-y-1">
                          <Input
                            type="url"
                            placeholder="https://..."
                            value={link.url}
                            onChange={(e) =>
                              updateDay(index, (d) => {
                                d.links[linkIndex].url = e.target.value;
                                return d;
                              })
                            }
                            className="font-body text-base sm:text-xs"
                          />
                          <Input
                            placeholder="Brief description of this link"
                            value={link.description}
                            onChange={(e) =>
                              updateDay(index, (d) => {
                                d.links[linkIndex].description = e.target.value;
                                return d;
                              })
                            }
                            className="font-body text-base sm:text-xs"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive/80 text-xs px-2 mt-0.5"
                          onClick={() =>
                            updateDay(index, (d) => {
                              d.links = d.links.filter((_, i) => i !== linkIndex);
                              return d;
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                  {day.links.length < 10 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2 text-xs font-body"
                      onClick={() =>
                        updateDay(index, (d) => {
                          d.links = [...d.links, { url: "", description: "" }];
                          return d;
                        })
                      }
                    >
                      + Add Link
                    </Button>
                  )}
                </div>

                {/* Accommodation for this day */}
                <Separator className="my-3" />
                <div>
                  <Label className="text-sm font-semibold text-foreground">Where you stayed</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    <div>
                      <Label className="text-xs font-medium">Name</Label>
                      <Input
                        placeholder="Hotel name"
                        value={day.accommodation.name}
                        onChange={(e) =>
                          updateDay(index, (d) => {
                            d.accommodation.name = e.target.value;
                            return d;
                          })
                        }
                        className="mt-1 font-body text-base sm:text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Country</Label>
                      <div className="mt-1">
                        <TouchSelect
                          options={COUNTRY_OPTIONS}
                          value={day.accommodation.country}
                          onChange={(v) =>
                            updateDay(index, (d) => {
                              d.accommodation.country = v;
                              return d;
                            })
                          }
                          title="Which country?"
                          placeholder="Choose a country"
                          searchPlaceholder="Search countries…"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    <div>
                      <Label className="text-xs font-medium">City / Location</Label>
                      {(() => {
                        const accCities = getCitiesForCountry(day.accommodation.country || "");
                        if (accCities.length > 0) {
                          return (
                            <div className="flex flex-col sm:flex-row gap-1.5 mt-1">
                              <div className="flex-1">
                                <TouchSelect
                                  options={accCities.map((c) => ({ value: c, label: c }))}
                                  value={accCities.includes(day.accommodation.location) ? day.accommodation.location : ""}
                                  onChange={(v) =>
                                    updateDay(index, (d) => {
                                      d.accommodation.location = v;
                                      return d;
                                    })
                                  }
                                  title="Which city?"
                                  placeholder="Choose a city"
                                  otherLabel="Not listed? Type it below"
                                  onOther={() =>
                                    updateDay(index, (d) => {
                                      d.accommodation.location = "";
                                      return d;
                                    })
                                  }
                                />
                              </div>
                              {!accCities.includes(day.accommodation.location) && (
                                <Input
                                  placeholder="Custom location..."
                                  value={day.accommodation.location}
                                  onChange={(e) =>
                                    updateDay(index, (d) => {
                                      d.accommodation.location = e.target.value;
                                      return d;
                                    })
                                  }
                                  className="font-body text-base sm:text-xs flex-1"
                                />
                              )}
                            </div>
                          );
                        }
                        return (
                          <Input
                            placeholder="City"
                            value={day.accommodation.location}
                            onChange={(e) =>
                              updateDay(index, (d) => {
                                d.accommodation.location = e.target.value;
                                return d;
                              })
                            }
                            className="mt-1 font-body text-base sm:text-xs"
                          />
                        );
                      })()}
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Nights</Label>
                      <Input
                        type="number"
                        placeholder="1"
                        value={day.accommodation.nights}
                        onChange={(e) =>
                          updateDay(index, (d) => {
                            d.accommodation.nights = e.target.value;
                            return d;
                          })
                        }
                        className="mt-1 font-body text-base sm:text-xs"
                      />
                    </div>
                  </div>
                  <div className="mt-2">
                    <Label className="text-xs font-medium">URL (optional)</Label>
                    <Input
                      type="url"
                      placeholder="https://..."
                      value={day.accommodation.url}
                      onChange={(e) =>
                        updateDay(index, (d) => {
                          d.accommodation.url = e.target.value;
                          return d;
                        })
                      }
                      className="mt-1 font-body text-base sm:text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Back / Next bar: sticks to the bottom on phones so it is always in thumb reach */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:backdrop-blur-none">
            <div className="container max-w-3xl flex items-center gap-3 py-3 sm:px-0">
              {step === 0 ? (
                <Button type="button" variant="outline" onClick={() => navigate(-1)} className="h-12 flex-1 sm:flex-none font-body">Cancel</Button>
              ) : (
                <Button type="button" variant="outline" onClick={() => goToStep(step - 1)} className="h-12 flex-1 sm:flex-none font-body">
                  <ArrowLeft className="h-4 w-4 mr-1" /> Back
                </Button>
              )}
              <span className="hidden sm:block flex-1 text-center text-xs text-muted-foreground font-body">Step {step + 1} of {STEPS.length}</span>
              {/* The keys keep these two separate buttons. Without them React turns Next into the
                  submit button during the click, and the trip is published before the last step. */}
              {step < lastStep ? (
                <Button key="next" type="button" onClick={() => goToStep(step + 1)} className="h-12 flex-[2] sm:flex-none bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                  Next <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button key="publish" type="submit" disabled={saving} className="h-12 flex-[2] sm:flex-none bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                  <Check className="h-4 w-4 mr-1" /> {saving ? "Saving…" : "Publish trip"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>

      <SiteFooter />
    </div>
  );
};

export default TripEditor;

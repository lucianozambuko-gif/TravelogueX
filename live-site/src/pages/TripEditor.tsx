import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, ArrowLeft, ChevronsUpDown, X, Check } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { TRIP_CLASSIFICATIONS, getClassificationLabel } from "@/lib/mockData";
import { COUNTRIES_LIST } from "@/lib/countries";
import { getCitiesForCountry } from "@/lib/cities";
import { useAuth } from "@/contexts/AuthContext";
import { useCreateTrip } from "@/hooks/useTrips";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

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

const createEmptyDay = (): ItineraryDayForm => ({
  locations: [""],
  attractions: "",
  activities: [{ description: "", url: "" }],
  notes: "",
  notesUrl: "",
  links: [],
  accommodation: { name: "", country: "", location: "", nights: "", url: "" },
});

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
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedClassifications, setSelectedClassifications] = useState<string[]>([]);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedTransport, setSelectedTransport] = useState<string[]>([]);
  const [transportOther, setTransportOther] = useState("");
  const [itineraryDays, setItineraryDays] = useState<ItineraryDayForm[]>([createEmptyDay()]);
  const [difficulty, setDifficulty] = useState<number>(1);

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
    if (!user) {
      toast({ title: "Please sign in first", variant: "destructive" });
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

      await createTrip.mutateAsync({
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
        difficulty,
        transport: allTransport,
        itinerary: itineraryDays,
        is_public: isPublic,
      });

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

        <h1 className="font-display text-2xl font-bold text-foreground mb-1">Create New Trip</h1>
        <p className="text-sm text-muted-foreground font-body mb-8">Document your travel experience with structured data.</p>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Info */}
          <section className="bg-card border border-border rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Basic Information</h2>
            
            <div>
              <Label className="text-xs font-medium">Trip Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sustainable Communities of the Peruvian Highlands" className="mt-1 font-body" required />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-medium">Countries</Label>
                <p className="text-[10px] text-muted-foreground mb-1">Select all that apply</p>

                {selectedCountries.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {selectedCountries.map((c) => (
                      <Badge key={c} variant="secondary" className="text-xs gap-1 pr-1">
                        {c}
                        <button type="button" onClick={() => setSelectedCountries((prev) => prev.filter((v) => v !== c))} className="ml-0.5 hover:text-destructive">
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                <Popover>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" className="w-full justify-between font-body text-sm text-muted-foreground">
                      {selectedCountries.length === 0 ? "Select countries..." : `${selectedCountries.length} selected`}
                      <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0 bg-popover z-50" align="start">
                    <Command>
                      <CommandInput placeholder="Search countries..." className="font-body" />
                      <CommandList>
                        <CommandEmpty>No country found.</CommandEmpty>
                        <CommandGroup className="max-h-60 overflow-y-auto">
                          {COUNTRIES_LIST.map((country) => {
                            const isSelected = selectedCountries.includes(country);
                            return (
                              <CommandItem
                                key={country}
                                value={country}
                                onSelect={() =>
                                  setSelectedCountries((prev) =>
                                    prev.includes(country) ? prev.filter((v) => v !== country) : [...prev, country]
                                  )
                                }
                                className="font-body text-xs cursor-pointer"
                              >
                                <Check className={`h-3.5 w-3.5 mr-2 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                                {country}
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label className="text-xs font-medium">Locations</Label>
                <Input value={locations} onChange={(e) => setLocations(e.target.value)} placeholder="e.g. Cusco, Sacred Valley" className="mt-1 font-body" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="text-xs font-medium">Start Date</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 font-body" />
              </div>
              <div>
                <Label className="text-xs font-medium">End Date</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 font-body" />
              </div>
              <div>
                <Label className="text-xs font-medium">Total Cost (USD)</Label>
                <Input type="number" value={totalCost} onChange={(e) => setTotalCost(e.target.value)} placeholder="2800" className="mt-1 font-body" />
              </div>
            </div>

            <div>
              <Label className="text-xs font-medium">Difficulty (1 = Easy, 5 = Most Difficult)</Label>
              <div className="flex gap-2 mt-2">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`h-9 w-9 rounded-md border text-sm font-body font-medium transition-colors ${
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
              <Label className="text-xs font-medium">Means of Transport</Label>
              <p className="text-[10px] text-muted-foreground mb-2">Select all that apply</p>

              {selectedTransport.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {selectedTransport.map((t) => (
                    <Badge key={t} variant="secondary" className="text-xs gap-1 pr-1">
                      {t}
                      <button type="button" onClick={() => setSelectedTransport((prev) => prev.filter((v) => v !== t))} className="ml-0.5 hover:text-destructive">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="w-full justify-between font-body text-sm text-muted-foreground">
                    {selectedTransport.length === 0 ? "Select transport..." : `${selectedTransport.length} selected`}
                    <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0 bg-popover z-50" align="start">
                  <Command>
                    <CommandInput placeholder="Search transport..." className="font-body" />
                    <CommandList>
                      <CommandEmpty>No option found.</CommandEmpty>
                      <CommandGroup className="max-h-60 overflow-y-auto">
                        {TRANSPORT_OPTIONS.map((opt) => {
                          const isSelected = selectedTransport.includes(opt);
                          return (
                            <CommandItem
                              key={opt}
                              value={opt}
                              onSelect={() =>
                                setSelectedTransport((prev) =>
                                  prev.includes(opt) ? prev.filter((v) => v !== opt) : [...prev, opt]
                                )
                              }
                              className="font-body text-xs cursor-pointer"
                            >
                              <Check className={`h-3.5 w-3.5 mr-2 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                              {opt}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <div className="mt-2">
                <Label className="text-[10px] font-medium">Other (specify)</Label>
                <Input
                  value={transportOther}
                  onChange={(e) => setTransportOther(e.target.value)}
                  placeholder="e.g. Camel, Tuk-tuk..."
                  className="mt-1 font-body text-xs"
                />
              </div>
            </div>
          </section>

          {/* Classifications */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-foreground mb-1">Classifications</h2>
            <p className="text-xs text-muted-foreground mb-3">Select up to 5 · {selectedClassifications.length}/5 selected</p>

            {selectedClassifications.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {selectedClassifications.map((val) => (
                  <Badge key={val} variant="secondary" className="text-xs gap-1 pr-1">
                    {getClassificationLabel(val)}
                    <button type="button" onClick={() => toggleClassification(val)} className="ml-0.5 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-between font-body text-sm text-muted-foreground">
                  {selectedClassifications.length === 0 ? "Select classifications..." : `${selectedClassifications.length} selected`}
                  <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0 bg-popover z-50" align="start">
                <Command>
                  <CommandInput placeholder="Search classifications..." className="font-body" />
                  <CommandList>
                    <CommandEmpty>No classification found.</CommandEmpty>
                    <CommandGroup className="max-h-60 overflow-y-auto">
                      {TRIP_CLASSIFICATIONS.map((cls) => {
                        const isSelected = selectedClassifications.includes(cls.value);
                        const isDisabled = !isSelected && selectedClassifications.length >= 5;
                        return (
                          <CommandItem
                            key={cls.value}
                            value={cls.label}
                            disabled={isDisabled}
                            onSelect={() => toggleClassification(cls.value)}
                            className="font-body text-xs cursor-pointer"
                          >
                            <Check className={`h-3.5 w-3.5 mr-2 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                            {cls.label}
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </section>

          {/* Description */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-foreground mb-1">Trip Description</h2>
            <p className="text-xs text-muted-foreground mb-3">Maximum 1,000 words</p>
            <Textarea rows={8} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Provide a narrative description of your trip..." className="font-body" />
          </section>

          {/* Visibility */}
          <section className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">Visibility</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Public trips are visible to all members. Private trips are only visible to you.</p>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">{isPublic ? "Public" : "Private"}</Label>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </div>
          </section>

          {/* Itinerary */}
          <section className="bg-card border border-border rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-foreground">Day-by-Day Itinerary</h2>
              <Button type="button" variant="outline" size="sm" onClick={addDay} className="font-body text-xs">
                <Plus className="h-3 w-3 mr-1" /> Add Day
              </Button>
            </div>

            {itineraryDays.map((day, index) => (
              <div key={index} className="border border-border rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-foreground">Day {index + 1}</h3>
                  {itineraryDays.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeDay(index)} className="text-destructive h-7 w-7 p-0">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>

                {/* Country */}
                <div>
                  <Label className="text-[10px] font-medium">Country</Label>
                  <Select
                    value={day.accommodation.country || undefined}
                    onValueChange={(v) =>
                      updateDay(index, (d) => {
                        d.accommodation.country = v;
                        // Reset locations when country changes
                        d.locations = [""];
                        return d;
                      })
                    }
                  >
                    <SelectTrigger className="mt-1 font-body text-xs">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover z-50">
                      {COUNTRIES_LIST.map((country) => (
                        <SelectItem key={country} value={country} className="text-xs">
                          {country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Multiple Locations (City dropdown) */}
                <div>
                  <Label className="text-[10px] font-medium">Cities / Locations</Label>
                  <p className="text-[9px] text-muted-foreground mb-1">
                    {day.accommodation.country ? "Select cities or type a custom location" : "Select a country first to see available cities"}
                  </p>
                  <div className="space-y-1.5">
                    {day.locations.map((loc, locIdx) => {
                      const cities = getCitiesForCountry(day.accommodation.country || "");
                      return (
                        <div key={locIdx} className="flex gap-2 items-center">
                          {cities.length > 0 ? (
                            <div className="flex-1 flex gap-1.5">
                              <Select
                                value={cities.includes(loc) ? loc : "custom"}
                                onValueChange={(v) =>
                                  updateDay(index, (d) => {
                                    d.locations[locIdx] = v === "custom" ? "" : v;
                                    return d;
                                  })
                                }
                              >
                                <SelectTrigger className="font-body text-xs flex-1">
                                  <SelectValue placeholder="Select city..." />
                                </SelectTrigger>
                                <SelectContent className="bg-popover z-50 max-h-60">
                                  {cities.map((city) => (
                                    <SelectItem key={city} value={city} className="text-xs">
                                      {city}
                                    </SelectItem>
                                  ))}
                                  <SelectItem value="custom" className="text-xs text-muted-foreground">
                                    Other (type below)
                                  </SelectItem>
                                </SelectContent>
                              </Select>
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
                                  className="font-body text-xs flex-1"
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
                              className="font-body text-xs flex-1"
                            />
                          )}
                          {day.locations.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive h-7 w-7 p-0"
                              onClick={() =>
                                updateDay(index, (d) => {
                                  d.locations = d.locations.filter((_, i) => i !== locIdx);
                                  return d;
                                })
                              }
                            >
                              <X className="h-3 w-3" />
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
                  <Label className="text-[10px] font-medium">Attractions</Label>
                  <Input placeholder="e.g. Plaza de Armas, Sacsayhuamán" className="mt-1 font-body text-xs" />
                </div>

                {/* Activities with URLs */}
                <div>
                  <Label className="text-[10px] font-medium">Activities</Label>
                  <p className="text-[9px] text-muted-foreground mb-1">Add activities with optional URLs</p>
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
                            className="font-body text-xs"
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
                            className="font-body text-xs"
                          />
                        </div>
                        {day.activities.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive h-7 w-7 p-0 mt-0.5"
                            onClick={() =>
                              updateDay(index, (d) => {
                                d.activities = d.activities.filter((_, i) => i !== actIdx);
                                return d;
                              })
                            }
                          >
                            <X className="h-3 w-3" />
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
                  <Label className="text-[10px] font-medium">Description & Notes of the Day</Label>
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
                  <p className="text-[9px] text-muted-foreground mt-0.5">Max 300 words</p>
                  <div className="mt-1.5">
                    <Label className="text-[9px] font-medium">Notes URL (optional)</Label>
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
                      className="mt-1 font-body text-xs"
                    />
                  </div>
                </div>

                {/* Day Links */}
                <div>
                  <Label className="text-[10px] font-medium">
                    Reference Links <span className="text-muted-foreground font-normal">({day.links.length}/10)</span>
                  </Label>
                  <p className="text-[9px] text-muted-foreground mb-2">Add up to 10 links to further describe this day (e.g. photos, maps, booking pages).</p>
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
                            className="font-body text-xs"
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
                            className="font-body text-xs"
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
                  <Label className="text-[10px] font-semibold text-foreground">Accommodation</Label>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    <div>
                      <Label className="text-[9px] font-medium">Name</Label>
                      <Input
                        placeholder="Hotel name"
                        value={day.accommodation.name}
                        onChange={(e) =>
                          updateDay(index, (d) => {
                            d.accommodation.name = e.target.value;
                            return d;
                          })
                        }
                        className="mt-1 font-body text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-[9px] font-medium">Country</Label>
                      <Select
                        value={day.accommodation.country}
                        onValueChange={(v) =>
                          updateDay(index, (d) => {
                            d.accommodation.country = v;
                            return d;
                          })
                        }
                      >
                        <SelectTrigger className="mt-1 font-body text-xs">
                          <SelectValue placeholder="Select country" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover z-50">
                          {COUNTRIES_LIST.map((country) => (
                            <SelectItem key={country} value={country} className="text-xs">
                              {country}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    <div>
                      <Label className="text-[9px] font-medium">City / Location</Label>
                      {(() => {
                        const accCities = getCitiesForCountry(day.accommodation.country || "");
                        if (accCities.length > 0) {
                          return (
                            <div className="flex gap-1.5 mt-1">
                              <Select
                                value={accCities.includes(day.accommodation.location) ? day.accommodation.location : "custom"}
                                onValueChange={(v) =>
                                  updateDay(index, (d) => {
                                    d.accommodation.location = v === "custom" ? "" : v;
                                    return d;
                                  })
                                }
                              >
                                <SelectTrigger className="font-body text-xs flex-1">
                                  <SelectValue placeholder="Select city..." />
                                </SelectTrigger>
                                <SelectContent className="bg-popover z-50 max-h-60">
                                  {accCities.map((city) => (
                                    <SelectItem key={city} value={city} className="text-xs">
                                      {city}
                                    </SelectItem>
                                  ))}
                                  <SelectItem value="custom" className="text-xs text-muted-foreground">
                                    Other (type below)
                                  </SelectItem>
                                </SelectContent>
                              </Select>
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
                                  className="font-body text-xs flex-1"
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
                            className="mt-1 font-body text-xs"
                          />
                        );
                      })()}
                    </div>
                    <div>
                      <Label className="text-[9px] font-medium">Nights</Label>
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
                        className="mt-1 font-body text-xs"
                      />
                    </div>
                  </div>
                  <div className="mt-2">
                    <Label className="text-[9px] font-medium">URL (optional)</Label>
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
                      className="mt-1 font-body text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          <Separator />

          <div className="flex gap-3 justify-end">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="font-body">Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-accent text-accent-foreground hover:bg-gold-dark font-body">
              {saving ? "Saving…" : "Publish Trip"}
            </Button>
          </div>
        </form>
      </div>

      <SiteFooter />
    </div>
  );
};

export default TripEditor;
